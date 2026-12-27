/**
 * الواجهة الرئيسية للدعم الفني لإدارة الحسابات والحلقات والمهلة والسجلات والإشعارات والنشاط.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import {
  CircleRecord,
  DailyWirdEntry,
  StudentProfile,
  SupportProfile,
  VerseSelection,
  WIRD_CATEGORIES,
  WirdCategoryKey,
} from '../../types';
import { useWird } from '../../context/WirdContext';
import { useSupportAdmin } from '../../hooks/useSupportAdmin';
import { useSupportSettingsAndNotifs } from '../../hooks/useSupportSettingsAndNotifs';
import { logSupportAudit } from '../../services/supportAudit';
import { formatPushDeliveryMessage } from '../../services/webPush';
import { AppFooter } from '../common/AppFooter';
import { DashboardHeader } from '../common/DashboardHeader';
import { FirestoreRulesBanner } from '../common/FirestoreRulesBanner';
import { ToastBanner } from '../common/ToastBanner';
import { WirdRecordModal } from '../student/WirdRecordModal';
import { AccountModalMode, SupportAccountModal } from './SupportAccountModal';
import { SupportAccountsTab } from './SupportAccountsTab';
import { SupportActivityBackupTab } from './SupportActivityBackupTab';
import { CircleEditDraft, SupportCircleModal } from './SupportCircleModal';
import { SupportCirclesTab } from './SupportCirclesTab';
import { SupportConfirmModal } from './SupportConfirmModal';
import { SupportDeadlineCard } from './SupportDeadlineCard';
import { SupportLateExceptionsCard } from './SupportLateExceptionsCard';
import { SupportMobileNav, SupportTab } from './SupportMobileNav';
import { SupportNotificationsTab } from './SupportNotificationsTab';
import { SupportRowMenu } from './SupportRowMenu';
import { SupportWirdPickerModal } from './SupportWirdPickerModal';
import { SupportWirdTab } from './SupportWirdTab';
import { shortenUid, toLatinDigits } from './supportUtils';

interface SupportDashboardProps {
  support: SupportProfile;
}

// العملية التي تنتظر تأكيد المستخدم في نافذة التأكيد
type ConfirmAction =
  | {
      kind: 'toggle-disable';
      role: 'student' | 'supervisor';
      uid: string;
      name: string;
      nextDisabled: boolean;
    }
  | {
      kind: 'delete-account';
      role: 'student' | 'supervisor';
      uid: string;
      name: string;
    }
  | { kind: 'delete-circle'; circle: CircleRecord }
  | { kind: 'delete-wird'; entry: DailyWirdEntry; studentName: string }
  | { kind: 'delete-notifications'; ids: string[]; label: string };

const TAB_TITLES: Record<SupportTab, string> = {
  accounts: 'الحسابات',
  circles: 'الحلقات',
  wird: 'الورد والمهلة',
  records: 'السجلات',
  notifications: 'الإشعارات',
  activity: 'النشاط',
};

// لوحة الدعم الفني (IT): تجمع كل التبويبات والنوافذ وتربطها بالهوكات
export function SupportDashboard({ support }: SupportDashboardProps) {
  const { logout } = useWird();
  const {
    students,
    supervisors,
    circles,
    entries,
    loadingEntries,
    hasMoreEntries,
    loading,
    rulesBlocked,
    retrySync,
    loadInitialEntries,
    loadMoreEntries,
    fetchEntriesForFilter,
    fetchAllEntriesForBackup,
    saveStudentAccount,
    saveSupervisorAccount,
    toggleAccountDisabled,
    deleteAccountPermanently,
    saveCircle,
    deleteCircle,
    transferStudentCircle,
    saveStudentWirdEntry,
    deleteWirdEntryPermanently,
  } = useSupportAdmin();

  const {
    deadlineSettings,
    autoNotificationSettings,
    allNotifications,
    loadingNotifs,
    hasMoreNotifs,
    loadInitialNotifications,
    loadMoreNotifications,
    saveWeeklyDeadline,
    saveAutoNotifications,
    sendCustomNotification,
    deleteNotificationPermanently,
    sendMissingWirdReminderNow,
  } = useSupportSettingsAndNotifs(students, support.name);

  const [activeTab, setActiveTab] = useState<SupportTab>('accounts');
  const [copiedSupportId, setCopiedSupportId] = useState(false);

  // تحميل سجلات الورد أو الإشعارات عند فتح التبويب الخاص بها فقط (لتقليل القراءات من Firestore)
  useEffect(() => {
    if (activeTab === 'records' || activeTab === 'activity') {
      void loadInitialEntries();
    } else if (activeTab === 'notifications') {
      void loadInitialNotifications();
    }
  }, [activeTab, loadInitialEntries, loadInitialNotifications]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [accountModal, setAccountModal] = useState<AccountModalMode | null>(null);
  const [circleModalOpen, setCircleModalOpen] = useState(false);
  const [circleEditDraft, setCircleEditDraft] = useState<CircleEditDraft | null>(null);
  const [wirdPickerState, setWirdPickerState] = useState<{
    open: boolean;
    date?: string;
    studentId?: string;
  }>({ open: false });
  const [wirdModalTarget, setWirdModalTarget] = useState<{
    student: StudentProfile;
    date: string;
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 4500);
  }, []);

  const allCircleNames = useMemo(() => {
    const set = new Set<string>();
    circles.forEach((c) => c.name.trim() && set.add(c.name.trim()));
    students.forEach((s) => s.circle.trim() && set.add(s.circle.trim()));
    supervisors.forEach((s) => s.circle && s.circle.trim() && set.add(s.circle.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [circles, students, supervisors]);

  const disabledCount = useMemo(
    () => students.filter((s) => s.disabled).length + supervisors.filter((s) => s.disabled).length,
    [students, supervisors],
  );

  const existingEntryForTarget = useCallback(
    (date: string) => {
      if (!wirdModalTarget) return undefined;
      return entries.find((e) => e.studentId === wirdModalTarget.student.id && e.date === date);
    },
    [entries, wirdModalTarget],
  );

  const lastRecordedForTarget = useMemo(() => {
    const map: Partial<Record<WirdCategoryKey, VerseSelection>> = {};
    if (!wirdModalTarget) return map;
    const targetEntries = entries
      .filter((e) => e.studentId === wirdModalTarget.student.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    for (const cat of WIRD_CATEGORIES) {
      for (const entry of targetEntries) {
        const item = entry[cat.key];
        if (!item?.completed) continue;
        const lastRange =
          item.ranges && item.ranges.length > 0 ? item.ranges[item.ranges.length - 1] : undefined;
        const verse = lastRange?.endVerse ?? item.endVerse ?? item.startVerse;
        if (verse) {
          map[cat.key] = verse;
          break;
        }
      }
    }
    return map;
  }, [entries, wirdModalTarget]);

  // تعطيل الحساب أو إعادة تفعيله
  const handleCopySupportId = async () => {
    try {
      await navigator.clipboard.writeText(support.id);
      setCopiedSupportId(true);
      showToast('تم نسخ معرّف الدعم إلى الحافظة.');
      window.setTimeout(() => setCopiedSupportId(false), 1800);
    } catch {
      // تجاهل رفض الوصول للحافظة
    }
  };

  // نقل طالب إلى حلقة أخرى
  const handleTransferStudent = async (
    studentId: string,
    studentName: string,
    newCircle: string,
  ) => {
    try {
      await transferStudentCircle(studentId, newCircle);
      showToast(
        newCircle
          ? `تم نقل «${studentName}» إلى حلقة «${newCircle}».`
          : `تمت إزالة «${studentName}» من الحلقة الحالية.`,
      );
    } catch {
      showToast('تعذر نقل الطالب. تحقق من قواعد Firestore.');
    }
  };

  // ينفّذ العملية بعد ضغط «تأكيد» في نافذة التأكيد (مثل حذف حساب نهائيًا)
  const handleConfirmAction = async (checkboxChecked: boolean) => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      if (confirmAction.kind === 'toggle-disable') {
        await toggleAccountDisabled(
          confirmAction.role,
          confirmAction.uid,
          confirmAction.nextDisabled,
        );
        void logSupportAudit({
          action: confirmAction.nextDisabled ? 'disable_account' : 'enable_account',
          actorId: support.id,
          actorName: support.name,
          targetId: confirmAction.uid,
          targetName: confirmAction.name,
          targetType: confirmAction.role,
          details: confirmAction.nextDisabled
            ? `تعطيل حساب ${confirmAction.name} مؤقتًا`
            : `إعادة تفعيل حساب ${confirmAction.name}`,
        });
        showToast(
          confirmAction.nextDisabled
            ? `تم تعطيل حساب «${confirmAction.name}» مؤقتًا.`
            : `تم إعادة تفعيل حساب «${confirmAction.name}» بنجاح.`,
        );
      } else if (confirmAction.kind === 'delete-account') {
        await deleteAccountPermanently(confirmAction.role, confirmAction.uid, checkboxChecked);
        void logSupportAudit({
          action: 'delete_account',
          actorId: support.id,
          actorName: support.name,
          targetId: confirmAction.uid,
          targetName: confirmAction.name,
          targetType: confirmAction.role,
          details: `حذف حساب ${confirmAction.name} نهائيًا${
            checkboxChecked && confirmAction.role === 'student' ? ' مع جميع سجلات الورد' : ''
          }`,
        });
        showToast(`تم حذف حساب «${confirmAction.name}» نهائيًا من قاعدة البيانات.`);
      } else if (confirmAction.kind === 'delete-circle') {
        await deleteCircle(confirmAction.circle);
        void logSupportAudit({
          action: 'delete_circle',
          actorId: support.id,
          actorName: support.name,
          targetId: confirmAction.circle.id,
          targetName: confirmAction.circle.name,
          targetType: 'circle',
          details: `حذف حلقة ${confirmAction.circle.name} وفك ارتباط أعضائها`,
        });
        showToast(`تم حذف حلقة «${confirmAction.circle.name}» وفك ارتباط أعضائها.`);
      } else if (confirmAction.kind === 'delete-wird') {
        await deleteWirdEntryPermanently(confirmAction.entry.id);
        void logSupportAudit({
          action: 'delete_wird_entry',
          actorId: support.id,
          actorName: support.name,
          targetId: confirmAction.entry.id,
          targetName: confirmAction.studentName,
          targetType: 'wird_entry',
          details: `حذف سجل ورد ${confirmAction.studentName} ليوم ${confirmAction.entry.date}`,
        });
        showToast(`تم حذف سجل ورد «${confirmAction.studentName}» نهائيًا.`);
      } else if (confirmAction.kind === 'delete-notifications') {
        for (const id of confirmAction.ids) {
          await deleteNotificationPermanently(id);
        }
        void logSupportAudit({
          action:
            confirmAction.ids.length > 1 ? 'delete_notification_batch' : 'delete_notification',
          actorId: support.id,
          actorName: support.name,
          targetId: confirmAction.ids[0] || '',
          targetName: confirmAction.label,
          targetType: 'notification',
          details: toLatinDigits(`حذف ${confirmAction.ids.length} إشعار: ${confirmAction.label}`),
        });
        showToast(
          confirmAction.ids.length > 1
            ? toLatinDigits(`تم حذف ${confirmAction.ids.length} إشعارًا من السجل.`)
            : 'تم حذف الإشعار من السجل.',
        );
      }
      setConfirmAction(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تنفيذ العملية. تحقق من الصلاحيات.');
    } finally {
      setBusy(false);
    }
  };

  const navItems = [
    {
      id: 'accounts',
      label: 'الحسابات',
      active: activeTab === 'accounts',
      onClick: () => setActiveTab('accounts'),
    },
    {
      id: 'circles',
      label: 'الحلقات',
      active: activeTab === 'circles',
      onClick: () => setActiveTab('circles'),
    },
    {
      id: 'wird',
      label: 'الورد والمهلة',
      active: activeTab === 'wird',
      onClick: () => setActiveTab('wird'),
    },
    {
      id: 'records',
      label: 'السجلات',
      active: activeTab === 'records',
      onClick: () => setActiveTab('records'),
    },
    {
      id: 'notifications',
      label: 'الإشعارات',
      active: activeTab === 'notifications',
      onClick: () => setActiveTab('notifications'),
    },
    {
      id: 'activity',
      label: 'النشاط',
      active: activeTab === 'activity',
      onClick: () => setActiveTab('activity'),
    },
  ];

  const isPermanentDelete = confirmAction !== null && confirmAction.kind !== 'toggle-disable';

  const confirmModalCopy = useMemo(() => {
    if (!confirmAction) {
      return {
        title: '',
        description: '',
        confirmLabel: '',
        checkboxLabel: undefined as string | undefined,
        note: undefined as string | undefined,
        variant: 'danger' as 'danger' | 'warning',
      };
    }
    if (confirmAction.kind === 'toggle-disable') {
      return {
        title: confirmAction.nextDisabled
          ? `تعطيل حساب «${confirmAction.name}»`
          : `إعادة تفعيل حساب «${confirmAction.name}»`,
        description: confirmAction.nextDisabled
          ? `سيتم منع «${confirmAction.name}» من الدخول مؤقتًا حتى إعادة تفعيل الحساب، وسيُوثَّق الإجراء في سجل العمليات.`
          : `سيتمكن «${confirmAction.name}» من تسجيل الدخول مجددًا فورًا، وسيُوثَّق الإجراء في سجل العمليات.`,
        confirmLabel: confirmAction.nextDisabled ? 'تأكيد التعطيل' : 'تأكيد التفعيل',
        checkboxLabel: undefined,
        note: undefined,
        variant: 'warning' as const,
      };
    }
    if (confirmAction.kind === 'delete-account') {
      return {
        title: `حذف حساب «${confirmAction.name}» نهائيًا`,
        description: `سيتم حذف ملف «${confirmAction.name}» (${shortenUid(confirmAction.uid)}) نهائيًا من قاعدة البيانات وتوثيق العملية.`,
        confirmLabel: 'تأكيد الحذف النهائي',
        checkboxLabel:
          confirmAction.role === 'student'
            ? 'حذف جميع سجلات الورد القرآني المسجلة لهذا الطالب أيضًا'
            : undefined,
        note: 'ملاحظة: يحذف هذا الإجراء بيانات الحساب من Firestore فورًا. لحذف البريد وكلمة المرور من Firebase Authentication نهائيًا، يُرجى إزالته أيضًا من Firebase Console.',
        variant: 'danger' as const,
      };
    }
    if (confirmAction.kind === 'delete-circle') {
      return {
        title: `حذف حلقة «${confirmAction.circle.name}»`,
        description: `سيتم حذف حلقة «${confirmAction.circle.name}» وفك ارتباط المشرف والطلاب المنتسبين إليها نهائيًا.`,
        confirmLabel: 'تأكيد الحذف النهائي',
        checkboxLabel: undefined,
        note: undefined,
        variant: 'danger' as const,
      };
    }
    if (confirmAction.kind === 'delete-wird') {
      return {
        title: 'حذف سجل الورد نهائيًا',
        description: toLatinDigits(
          `هل أنت متأكد من حذف سجل ورد «${confirmAction.studentName}» بتاريخ ${confirmAction.entry.date} نهائيًا؟`,
        ),
        confirmLabel: 'تأكيد الحذف النهائي',
        checkboxLabel: undefined,
        note: undefined,
        variant: 'danger' as const,
      };
    }
    return {
      title: 'حذف الإشعار نهائيًا',
      description: `سيتم حذف ${confirmAction.label} نهائيًا من سجل الإشعارات وتوثيق العملية.`,
      confirmLabel: 'تأكيد الحذف النهائي',
      checkboxLabel: undefined,
      note: undefined,
      variant: 'danger' as const,
    };
  }, [confirmAction]);

  const kpiItems = [
    { label: 'الطلاب', value: students.length, isAlert: false },
    { label: 'المشرفون', value: supervisors.length, isAlert: false },
    { label: 'الحلقات', value: allCircleNames.length, isAlert: false },
    { label: 'معطّلة', value: disabledCount, isAlert: true },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0D1117] pb-24 md:pb-12">
      <DashboardHeader
        navAriaLabel="تنقل لوحة الدعم الفني"
        navItems={navItems}
        onLogout={logout}
        notificationRecipients={students}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-5">
        <section className="flex items-center justify-between gap-4">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0D1117]">
            {TAB_TITLES[activeTab]}
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={retrySync}
              className="min-h-[40px] px-3.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw size={14} />
              <span>تحديث البيانات</span>
            </button>

            <SupportRowMenu
              ariaLabel="خيارات معرّف الدعم"
              buttonClassName="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 hover:text-[#0D1117] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              headerContent={
                <div className="space-y-0.5">
                  <div className="text-[10px] font-semibold text-neutral-400">معرّف الدعم</div>
                  <div
                    dir="ltr"
                    className="font-mono text-xs font-semibold text-[#0D1117] text-right"
                  >
                    {shortenUid(support.id)}
                  </div>
                </div>
              }
              items={[
                {
                  id: 'copy-support-id',
                  label: copiedSupportId ? 'تم النسخ' : 'نسخ معرّف الدعم الكامل',
                  icon: copiedSupportId ? (
                    <Check size={14} className="text-emerald-700" />
                  ) : (
                    <Copy size={14} />
                  ),
                  onClick: () => void handleCopySupportId(),
                },
              ]}
            />
          </div>
        </section>

        {activeTab === 'accounts' && (
          <section
            aria-label="ملخص الحسابات"
            className="bg-white rounded-2xl border border-neutral-200/90 px-4 sm:px-5 py-3 flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            {kpiItems.map((item, idx) => {
              const isZero = !loading && item.value === 0;
              const valueClass = loading
                ? 'text-neutral-400'
                : isZero
                  ? 'text-neutral-400'
                  : item.isAlert
                    ? 'text-red-700'
                    : 'text-[#0D1117]';
              return (
                <div key={item.label} className="inline-flex items-baseline gap-2">
                  {idx > 0 && (
                    <span
                      className="text-neutral-200 select-none pl-3 hidden sm:inline"
                      aria-hidden="true"
                    >
                      |
                    </span>
                  )}
                  <span className="text-xs font-medium text-neutral-500">{item.label}</span>
                  <span
                    className={`font-display text-base sm:text-lg font-bold tabular-nums ${valueClass}`}
                  >
                    {loading ? '—' : toLatinDigits(item.value)}
                  </span>
                </div>
              );
            })}
          </section>
        )}

        <FirestoreRulesBanner forceVisible={rulesBlocked} onRetry={retrySync} />

        <ToastBanner message={toastMessage} onClose={() => setToastMessage(null)} />

        {activeTab === 'accounts' && (
          <SupportAccountsTab
            students={students}
            supervisors={supervisors}
            onAddStudent={() => setAccountModal({ kind: 'create-student' })}
            onAddSupervisor={() => setAccountModal({ kind: 'create-supervisor' })}
            onEditStudent={(student) => setAccountModal({ kind: 'edit-student', student })}
            onEditSupervisor={(supervisor) =>
              setAccountModal({ kind: 'edit-supervisor', supervisor })
            }
            onToggleDisable={(role, uid, name, nextDisabled) =>
              setConfirmAction({
                kind: 'toggle-disable',
                role,
                uid,
                name,
                nextDisabled,
              })
            }
            onDeleteAccount={(role, uid, name) =>
              setConfirmAction({ kind: 'delete-account', role, uid, name })
            }
          />
        )}

        {activeTab === 'circles' && (
          <SupportCirclesTab
            circles={circles}
            students={students}
            supervisors={supervisors}
            onCreateCircle={() => {
              setCircleEditDraft(null);
              setCircleModalOpen(true);
            }}
            onEditCircle={(draft) => {
              setCircleEditDraft(draft);
              setCircleModalOpen(true);
            }}
            onDeleteCircle={(circle) => setConfirmAction({ kind: 'delete-circle', circle })}
            onTransferStudent={handleTransferStudent}
          />
        )}

        {activeTab === 'wird' && (
          <div className="space-y-5">
            <SupportDeadlineCard
              settings={deadlineSettings}
              onSave={async (nextSettings) => {
                try {
                  await saveWeeklyDeadline(nextSettings);
                  showToast(
                    nextSettings.enabled
                      ? 'تم حفظ وتفعيل مهلة تسجيل الورد الأسبوعية بنجاح.'
                      : 'تم إيقاف الإغلاق الأسبوعي التلقائي لتسجيل الورد.',
                  );
                } catch {
                  showToast('تعذر حفظ المهلة الأسبوعية. تأكد من نشر قواعد Firestore المحدّثة.');
                }
              }}
            />
            <SupportLateExceptionsCard
              support={support}
              students={students}
              deadlineSettings={deadlineSettings}
              onNotify={showToast}
            />
          </div>
        )}

        {activeTab === 'records' && (
          <SupportWirdTab
            students={students}
            entries={entries}
            loadingEntries={loadingEntries}
            hasMoreEntries={hasMoreEntries}
            onLoadMore={loadMoreEntries}
            onFilterFetch={fetchEntriesForFilter}
            onOpenRecordPicker={(presetDate, presetStudentId) =>
              setWirdPickerState({
                open: true,
                date: presetDate,
                studentId: presetStudentId,
              })
            }
            onEditWird={(student, date) => setWirdModalTarget({ student, date })}
            onDeleteWird={(entry, studentName) =>
              setConfirmAction({ kind: 'delete-wird', entry, studentName })
            }
          />
        )}

        {activeTab === 'notifications' && (
          <SupportNotificationsTab
            students={students}
            supervisors={supervisors}
            circleOptions={allCircleNames}
            notifications={allNotifications}
            loadingNotifs={loadingNotifs}
            hasMoreNotifs={hasMoreNotifs}
            onLoadMoreNotifs={loadMoreNotifications}
            autoSettings={autoNotificationSettings}
            onSendCustom={async (input) => {
              try {
                const pushRes = await sendCustomNotification(input);
                showToast(formatPushDeliveryMessage(pushRes));
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'تعذر إرسال الإشعار.');
              }
            }}
            onRequestDeleteNotifications={(ids, label) =>
              setConfirmAction({ kind: 'delete-notifications', ids, label })
            }
            onSaveAutoSettings={async (nextSettings) => {
              try {
                await saveAutoNotifications(nextSettings);
                showToast('تم حفظ إعدادات الإشعارات التلقائية بنجاح.');
              } catch {
                showToast('تعذر حفظ إعدادات الإشعارات التلقائية. تأكد من نشر قواعد Firestore.');
              }
            }}
            onTriggerMissingReminderNow={async (config) => {
              try {
                const res = await sendMissingWirdReminderNow(config);
                if (res.count === 0) {
                  showToast('جميع الطلاب النشطين سجلوا ورد اليوم بالفعل.');
                } else if (res.pushSent > 0) {
                  showToast(
                    toLatinDigits(
                      `تم إرسال التذكير إلى ${res.count} طالب (وصل إشعار الهاتف إلى ${res.pushSent} جهاز).`,
                    ),
                  );
                } else if (res.pushError === 'WORKER_URL_MISSING') {
                  showToast(
                    toLatinDigits(
                      `تم حفظ التذكير داخل المنصة لـ ${res.count} طالب، لكن إشعارات الهاتف متوقفة لعدم ضبط رابط Worker (VITE_PUSH_WORKER_URL).`,
                    ),
                  );
                } else if (res.pushError) {
                  showToast(
                    toLatinDigits(
                      `تم حفظ التذكير داخل المنصة لـ ${res.count} طالب، لكن تعذر إرسال إشعار الهاتف (${res.pushError}).`,
                    ),
                  );
                } else {
                  showToast(
                    toLatinDigits(
                      `تم حفظ التذكير داخل المنصة لـ ${res.count} طالب، ولم يُعثر على أجهزة مفعّلة لإشعارات الهاتف.`,
                    ),
                  );
                }
                return res.count;
              } catch {
                showToast('تعذر إرسال التذكير الآن.');
                return 0;
              }
            }}
          />
        )}

        {activeTab === 'activity' && (
          <SupportActivityBackupTab
            students={students}
            supervisors={supervisors}
            circles={circles}
            entries={entries}
            onFetchAllEntriesForBackup={fetchAllEntriesForBackup}
            onExported={(label) => showToast(`تم تصدير البيانات بنجاح (${label}).`)}
          />
        )}
      </main>

      <AppFooter className="mt-4" />

      <SupportAccountModal
        mode={accountModal}
        circleOptions={allCircleNames}
        busy={busy}
        onClose={() => setAccountModal(null)}
        onSaveStudent={async (input) => {
          setBusy(true);
          try {
            await saveStudentAccount(input);
            showToast(`تم حفظ حساب الطالب «${input.name}» ومزامنته مع Firestore.`);
          } finally {
            setBusy(false);
          }
        }}
        onSaveSupervisor={async (input) => {
          setBusy(true);
          try {
            await saveSupervisorAccount(input);
            showToast(`تم حفظ حساب المشرف «${input.name}» ومزامنته مع Firestore.`);
          } finally {
            setBusy(false);
          }
        }}
      />

      <SupportCircleModal
        isOpen={circleModalOpen}
        initial={circleEditDraft}
        supervisors={supervisors}
        students={students}
        busy={busy}
        onClose={() => setCircleModalOpen(false)}
        onSave={async (input) => {
          setBusy(true);
          try {
            await saveCircle(input);
            showToast(`تم حفظ حلقة «${input.name}» وربط أعضائها بنجاح.`);
          } finally {
            setBusy(false);
          }
        }}
      />

      <SupportWirdPickerModal
        isOpen={wirdPickerState.open}
        students={students}
        initialDate={wirdPickerState.date}
        initialStudentId={wirdPickerState.studentId}
        onClose={() => setWirdPickerState({ open: false })}
        onProceed={(student, date) => {
          setWirdPickerState({ open: false });
          setWirdModalTarget({ student, date });
        }}
      />

      <WirdRecordModal
        isOpen={Boolean(wirdModalTarget)}
        onClose={() => setWirdModalTarget(null)}
        initialDate={wirdModalTarget?.date || ''}
        studentTarget={wirdModalTarget?.student.target}
        lastRecordedByCategory={lastRecordedForTarget}
        existingEntryForDate={existingEntryForTarget}
        onSubmit={async (date, payload) => {
          if (!wirdModalTarget) return;
          try {
            await saveStudentWirdEntry(wirdModalTarget.student.id, date, payload);
            showToast(
              toLatinDigits(
                `تم تحديث سجل ورد الطالب «${wirdModalTarget.student.name}» ليوم ${date}.`,
              ),
            );
          } catch {
            showToast('تعذر حفظ سجل الورد. تحقق من قواعد Firestore.');
          }
        }}
      />

      <SupportConfirmModal
        isOpen={Boolean(confirmAction)}
        busy={busy}
        variant={confirmModalCopy.variant}
        requireTypedText={isPermanentDelete ? 'حذف' : undefined}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
        title={confirmModalCopy.title}
        description={confirmModalCopy.description}
        checkboxLabel={confirmModalCopy.checkboxLabel}
        note={confirmModalCopy.note}
        confirmLabel={confirmModalCopy.confirmLabel}
      />

      <SupportMobileNav activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  );
}

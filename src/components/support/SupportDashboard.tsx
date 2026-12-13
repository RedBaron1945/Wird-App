/**
 * الواجهة الرئيسية للدعم الفني المرتبطة بمعرّف الدعم لإدارة الحسابات والحلقات والورد والنسخ الاحتياطي والنشاط.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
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
import { SupportWirdTab } from './SupportWirdTab';

interface SupportDashboardProps {
  support: SupportProfile;
}

// العملية التي تنتظر تأكيد المستخدم في نافذة التأكيد
type ConfirmAction =
  | {
      kind: 'delete-account';
      role: 'student' | 'supervisor';
      uid: string;
      name: string;
    }
  | { kind: 'delete-circle'; circle: CircleRecord }
  | { kind: 'delete-wird'; entry: DailyWirdEntry; studentName: string };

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

  // تحميل سجلات الورد أو الإشعارات فقط عند فتح التبويب الخاص بها لتوفير القراءات
  // تحميل البيانات عند فتح التبويب لأول مرة فقط (لتقليل القراءات من Firestore)
  useEffect(() => {
    if (activeTab === 'wird' || activeTab === 'activity') {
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
  const handleToggleDisable = async (
    role: 'student' | 'supervisor',
    uid: string,
    name: string,
    nextDisabled: boolean,
  ) => {
    try {
      await toggleAccountDisabled(role, uid, nextDisabled);
      showToast(
        nextDisabled ? `تم تعطيل حساب «${name}» مؤقتًا.` : `تم إعادة تفعيل حساب «${name}» بنجاح.`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحديث حالة الحساب.');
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
  const handleConfirmDelete = async (checkboxChecked: boolean) => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      if (confirmAction.kind === 'delete-account') {
        await deleteAccountPermanently(confirmAction.role, confirmAction.uid, checkboxChecked);
        showToast(`تم حذف حساب «${confirmAction.name}» نهائيًا من قاعدة البيانات.`);
      } else if (confirmAction.kind === 'delete-circle') {
        await deleteCircle(confirmAction.circle);
        showToast(`تم حذف حلقة «${confirmAction.circle.name}» وفك ارتباط أعضائها.`);
      } else if (confirmAction.kind === 'delete-wird') {
        await deleteWirdEntryPermanently(confirmAction.entry.id);
        showToast(`تم حذف سجل ورد «${confirmAction.studentName}» نهائيًا.`);
      }
      setConfirmAction(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تنفيذ الحذف. تحقق من الصلاحيات.');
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
      id: 'notifications',
      label: 'الإشعارات',
      active: activeTab === 'notifications',
      onClick: () => setActiveTab('notifications'),
    },
    {
      id: 'activity',
      label: 'النشاط والنسخ الاحتياطي',
      active: activeTab === 'activity',
      onClick: () => setActiveTab('activity'),
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0D1117] pb-24 md:pb-12">
      <DashboardHeader
        navAriaLabel="تنقل لوحة الدعم الفني"
        navItems={navItems}
        onLogout={logout}
        notificationRecipients={students}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E65300]">
              <ShieldCheck size={15} />
              <span>{support.title}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0D1117]">
              لوحة إدارة النظام والدعم الفني
            </h1>
            <p className="text-xs text-neutral-500">
              معرّف الدعم المرتبط:{' '}
              <span dir="ltr" className="font-mono text-neutral-700">
                {support.id}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={retrySync}
            className="min-h-[40px] px-3.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-1.5 self-start sm:self-end transition-colors cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>تحديث البيانات</span>
          </button>
        </section>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { label: 'إجمالي الطلاب', value: students.length, tone: 'text-[#0D1117]' },
            { label: 'إجمالي المشرفين', value: supervisors.length, tone: 'text-[#0D1117]' },
            { label: 'الحلقات النشطة', value: allCircleNames.length, tone: 'text-[#E65300]' },
            {
              label: 'حسابات معطّلة',
              value: disabledCount,
              tone: disabledCount > 0 ? 'text-red-700' : 'text-emerald-700',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white rounded-2xl border border-neutral-200/90 p-4 sm:p-5"
            >
              <p className="text-xs font-medium text-neutral-500">{kpi.label}</p>
              <p
                className={`font-display text-2xl sm:text-3xl font-bold mt-1 tabular-nums ${kpi.tone}`}
              >
                {loading ? '—' : kpi.value}
              </p>
            </div>
          ))}
        </section>

        <FirestoreRulesBanner forceVisible={rulesBlocked} onRetry={retrySync} />

        <ToastBanner message={toastMessage} onClose={() => setToastMessage(null)} />

        {activeTab === 'accounts' && (
          <SupportAccountsTab
            students={students}
            supervisors={supervisors}
            circleOptions={allCircleNames}
            onAddStudent={() => setAccountModal({ kind: 'create-student' })}
            onAddSupervisor={() => setAccountModal({ kind: 'create-supervisor' })}
            onEditStudent={(student) => setAccountModal({ kind: 'edit-student', student })}
            onEditSupervisor={(supervisor) =>
              setAccountModal({ kind: 'edit-supervisor', supervisor })
            }
            onToggleDisable={handleToggleDisable}
            onDeleteAccount={(role, uid, name) =>
              setConfirmAction({ kind: 'delete-account', role, uid, name })
            }
            onTransferStudent={handleTransferStudent}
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
            <SupportWirdTab
              students={students}
              entries={entries}
              loadingEntries={loadingEntries}
              hasMoreEntries={hasMoreEntries}
              onLoadMore={loadMoreEntries}
              onFilterFetch={fetchEntriesForFilter}
              onEditWird={(student, date) => setWirdModalTarget({ student, date })}
              onDeleteWird={(entry, studentName) =>
                setConfirmAction({ kind: 'delete-wird', entry, studentName })
              }
            />
          </div>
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
            onDeleteNotification={async (id) => {
              try {
                await deleteNotificationPermanently(id);
                showToast('تم حذف الإشعار من السجل.');
              } catch {
                showToast('تعذر حذف الإشعار.');
              }
            }}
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
                    `تم إرسال التذكير إلى ${res.count} طالب (وصل إشعار الهاتف إلى ${res.pushSent} جهاز).`,
                  );
                } else if (res.pushError === 'WORKER_URL_MISSING') {
                  showToast(
                    `تم حفظ التذكير داخل المنصة لـ ${res.count} طالب، لكن إشعارات الهاتف متوقفة لعدم ضبط رابط Worker (VITE_PUSH_WORKER_URL).`,
                  );
                } else if (res.pushError) {
                  showToast(
                    `تم حفظ التذكير داخل المنصة لـ ${res.count} طالب، لكن تعذر إرسال إشعار الهاتف (${res.pushError}).`,
                  );
                } else {
                  showToast(
                    `تم حفظ التذكير داخل المنصة لـ ${res.count} طالب، ولم يُعثر على أجهزة مفعّلة لإشعارات الهاتف.`,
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
            onExported={(label) => showToast(`تم تنزيل النسخة الاحتياطية بنجاح (${label}).`)}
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
            showToast(`تم تحديث سجل ورد الطالب «${wirdModalTarget.student.name}» ليوم ${date}.`);
          } catch {
            showToast('تعذر حفظ سجل الورد. تحقق من قواعد Firestore.');
          }
        }}
      />

      <SupportConfirmModal
        isOpen={Boolean(confirmAction)}
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmDelete}
        title={
          confirmAction?.kind === 'delete-account'
            ? `حذف حساب «${confirmAction.name}» نهائيًا`
            : confirmAction?.kind === 'delete-circle'
              ? `حذف حلقة «${confirmAction.circle.name}»`
              : 'حذف سجل الورد نهائيًا'
        }
        description={
          confirmAction?.kind === 'delete-account'
            ? `سيتم حذف ملف «${confirmAction.name}» (UID: ${confirmAction.uid}) نهائيًا من قاعدة البيانات.`
            : confirmAction?.kind === 'delete-circle'
              ? `سيتم حذف حلقة «${confirmAction.circle.name}» وفك ارتباط المشرف والطلاب المنتسبين إليها.`
              : confirmAction?.kind === 'delete-wird'
                ? `هل أنت متأكد من حذف سجل ورد «${confirmAction.studentName}» بتاريخ ${confirmAction.entry.date} نهائيًا؟`
                : ''
        }
        checkboxLabel={
          confirmAction?.kind === 'delete-account' && confirmAction.role === 'student'
            ? 'حذف جميع سجلات الورد القرآني المسجلة لهذا الطالب أيضًا'
            : undefined
        }
        note={
          confirmAction?.kind === 'delete-account'
            ? 'ملاحظة: يحذف هذا الإجراء بيانات الحساب من Firestore فورًا. لحذف البريد وكلمة المرور من Firebase Authentication نهائيًا، يُرجى إزالته أيضًا من تبويب Authentication في Firebase Console.'
            : undefined
        }
        confirmLabel="تأكيد الحذف النهائي"
      />

      <SupportMobileNav activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  );
}

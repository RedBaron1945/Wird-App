/**
 * تبويب الإشعارات المخصصة والتلقائية في لوحة الدعم الفني.
 * يتضمن عدّاد المستلمين وتأكيد الإرسال للجميع، عدّاد الأحرف والمعاينة، وتجميع الإشعارات المتطابقة في السجل.
 */
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Bell, BellRing, Bot, ChevronDown, Save, Send, Sparkles, Trash2 } from 'lucide-react';
import { PushActivationModal, PushRecipientCandidate } from '../common/PushActivationModal';
import { PushDiagnosticsCard } from './PushDiagnosticsCard';
import {
  AppNotification,
  AutoNotificationSettings,
  StudentProfile,
  SupervisorProfile,
} from '../../types';
import { SupportConfirmModal } from './SupportConfirmModal';
import { SupportRowMenu } from './SupportRowMenu';
import { formatDateTimeLatin, toLatinDigits } from './supportUtils';

interface SupportNotificationsTabProps {
  students: StudentProfile[];
  supervisors: SupervisorProfile[];
  circleOptions: string[];
  notifications: AppNotification[];
  loadingNotifs?: boolean;
  hasMoreNotifs?: boolean;
  onLoadMoreNotifs?: () => void;
  autoSettings: AutoNotificationSettings;
  onSendCustom: (input: { title: string; body: string; recipientId: string }) => Promise<void>;
  onRequestDeleteNotifications: (ids: string[], label: string) => void;
  onSaveAutoSettings: (settings: AutoNotificationSettings) => Promise<void>;
  onTriggerMissingReminderNow: (
    config: AutoNotificationSettings['dailyMissingReminder'],
  ) => Promise<number>;
}

// نصوص جاهزة يمكن اختيارها بسرعة عند كتابة إشعار
const QUICK_PRESETS = [
  {
    label: 'تذكير بورد اليوم',
    title: 'تذكير بالورد القرآني اليومي',
    body: 'حيّاكم الله، لا تنسوا تسجيل ورد اليوم في تطبيق ورد قبل نهاية اليوم.',
  },
  {
    label: 'قرب انتهاء المهلة',
    title: 'تنبيه: قرب إغلاق تسجيل ورد الأسبوع',
    body: 'تبقّى وقت قصير على انتهاء مهلة تسجيل الورد لهذا الأسبوع. بادروا بتسجيل جميع أيامكم.',
  },
  {
    label: 'تهنئة وتحفيز',
    title: 'بارك الله في همّتكم',
    body: 'نشكر لكم التزامكم المستمر بالورد القرآني، نسأل الله أن يجعله في موازين حسناتكم.',
  },
];
interface GroupedNotificationRow {
  key: string;
  items: AppNotification[];
  primary: AppNotification;
  isBatch: boolean;
  isBroadcast: boolean;
  totalRecipients: number;
  readCount: number;
}

function isBroadcastTarget(target: string): boolean {
  return (
    target === 'all' ||
    target === 'role:student' ||
    target === 'role:supervisor' ||
    target.startsWith('circle:')
  );
}

// تبويب الإشعارات للدعم الفني: إرسال إشعار، إعداد التذكيرات التلقائية، وسجل المرسَل
export function SupportNotificationsTab({
  students,
  supervisors,
  circleOptions,
  notifications,
  loadingNotifs = false,
  hasMoreNotifs = false,
  onLoadMoreNotifs,
  autoSettings,
  onSendCustom,
  onRequestDeleteNotifications,
  onSaveAutoSettings,
  onTriggerMissingReminderNow,
}: SupportNotificationsTabProps) {
  const [section, setSection] = useState<'custom' | 'auto'>('custom');
  const [activationModalOpen, setActivationModalOpen] = useState(false);

  // حالة الإشعار المخصص
  const [recipientId, setRecipientId] = useState('role:student');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmBroadcastOpen, setConfirmBroadcastOpen] = useState(false);

  // حالة توسعة المجموعات في السجل
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // حالة الإشعارات التلقائية
  const [dailyEnabled, setDailyEnabled] = useState(autoSettings.dailyMissingReminder.enabled);
  const [dailyTime, setDailyTime] = useState(autoSettings.dailyMissingReminder.time);
  const [dailyTitle, setDailyTitle] = useState(autoSettings.dailyMissingReminder.title);
  const [dailyBody, setDailyBody] = useState(autoSettings.dailyMissingReminder.bodyTemplate);

  const [preEnabled, setPreEnabled] = useState(autoSettings.preDeadlineReminder.enabled);
  const [preHours, setPreHours] = useState(autoSettings.preDeadlineReminder.hoursBefore);
  const [preTitle, setPreTitle] = useState(autoSettings.preDeadlineReminder.title);
  const [preBody, setPreBody] = useState(autoSettings.preDeadlineReminder.bodyTemplate);
  const [savingAuto, setSavingAuto] = useState(false);
  const [triggeringNow, setTriggeringNow] = useState(false);

  // تعبئة النموذج بالإعدادات المحفوظة كلما تغيّرت
  useEffect(() => {
    setDailyEnabled(autoSettings.dailyMissingReminder.enabled);
    setDailyTime(autoSettings.dailyMissingReminder.time);
    setDailyTitle(autoSettings.dailyMissingReminder.title);
    setDailyBody(autoSettings.dailyMissingReminder.bodyTemplate);
    setPreEnabled(autoSettings.preDeadlineReminder.enabled);
    setPreHours(autoSettings.preDeadlineReminder.hoursBefore);
    setPreTitle(autoSettings.preDeadlineReminder.title);
    setPreBody(autoSettings.preDeadlineReminder.bodyTemplate);
  }, [autoSettings]);

  const activeStudents = useMemo(() => students.filter((s) => !s.disabled), [students]);
  const activeSupervisors = useMemo(() => supervisors.filter((s) => !s.disabled), [supervisors]);

  const userNameMap = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((s) => map.set(s.id, s.name));
    supervisors.forEach((s) => map.set(s.id, s.name));
    return map;
  }, [students, supervisors]);

  const activationRecipients = useMemo<PushRecipientCandidate[]>(
    () => [
      ...supervisors.map((sup) => ({
        id: sup.id,
        name: sup.name,
        role: 'supervisor' as const,
        circle: sup.circle,
        disabled: sup.disabled,
      })),
      ...students.map((stu) => ({
        id: stu.id,
        name: stu.name,
        role: 'student' as const,
        circle: stu.circle,
        disabled: stu.disabled,
      })),
    ],
    [students, supervisors],
  );

  const describeRecipient = (target: string): string => {
    if (target === 'all') return 'الجميع (طلاب ومشرفون)';
    if (target === 'role:student') return 'جميع الطلاب';
    if (target === 'role:supervisor') return 'جميع المشرفين';
    if (target.startsWith('circle:')) return `حلقة: ${target.slice(7)}`;
    return userNameMap.get(target) || target;
  };

  // إرسال إشعار مكتوب يدويًا
  const countTargetRecipients = (target: string): number => {
    if (target === 'all') {
      return activeStudents.length + activeSupervisors.length;
    }
    if (target === 'role:student') return activeStudents.length;
    if (target === 'role:supervisor') return activeSupervisors.length;
    if (target.startsWith('circle:')) {
      const circleName = target.slice(7);
      return activeStudents.filter((s) => s.circle === circleName).length;
    }
    return 1;
  };

  const selectedReachText = useMemo(() => {
    if (recipientId === 'role:student') {
      return toLatinDigits(`سيصل إلى ${activeStudents.length} طالباً`);
    }
    if (recipientId === 'role:supervisor') {
      return toLatinDigits(`سيصل إلى ${activeSupervisors.length} مشرفاً`);
    }
    if (recipientId === 'all') {
      return toLatinDigits(
        `سيصل إلى ${activeStudents.length} طالباً و${activeSupervisors.length} مشرفاً`,
      );
    }
    if (recipientId.startsWith('circle:')) {
      const cName = recipientId.slice(7);
      const count = activeStudents.filter((s) => s.circle === cName).length;
      return toLatinDigits(`سيصل إلى ${count} طالباً في حلقة «${cName}»`);
    }
    const person = userNameMap.get(recipientId);
    return person ? `سيصل إلى: ${person}` : 'سيصل إلى مستلم واحد';
  }, [recipientId, activeStudents, activeSupervisors, userNameMap]);

  const requiresBroadcastConfirm = recipientId === 'all' || recipientId === 'role:student';

  const groupedLogs = useMemo<GroupedNotificationRow[]>(() => {
    const groups: GroupedNotificationRow[] = [];
    const batchMap = new Map<string, GroupedNotificationRow>();

    for (const item of notifications) {
      const broadcast = isBroadcastTarget(item.recipientId);
      if (broadcast) {
        groups.push({
          key: item.id,
          items: [item],
          primary: item,
          isBatch: false,
          isBroadcast: true,
          totalRecipients: countTargetRecipients(item.recipientId),
          readCount: item.readBy.length,
        });
        continue;
      }

      // تجميع الإشعارات الفردية المتطابقة (نفس العنوان والنص والمرسل وفي نفس الدقيقة)
      const minuteBucket = item.createdAt ? item.createdAt.slice(0, 16) : '';
      const batchKey = `${item.senderName}::${item.title.trim()}::${item.body.trim()}::${minuteBucket}`;
      const existing = batchMap.get(batchKey);
      if (existing) {
        existing.items.push(item);
        existing.isBatch = true;
        existing.totalRecipients = existing.items.length;
        existing.readCount += item.readBy.length > 0 ? 1 : 0;
      } else {
        const row: GroupedNotificationRow = {
          key: batchKey,
          items: [item],
          primary: item,
          isBatch: false,
          isBroadcast: false,
          totalRecipients: 1,
          readCount: item.readBy.length > 0 ? 1 : 0,
        };
        batchMap.set(batchKey, row);
        groups.push(row);
      }
    }

    return groups;
  }, [notifications, activeStudents, activeSupervisors]);

  const executeSendCustom = async () => {
    setSending(true);
    try {
      await onSendCustom({ title, body, recipientId });
      setTitle('');
      setBody('');
      setConfirmBroadcastOpen(false);
    } finally {
      setSending(false);
    }
  };

  const handleSendFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    if (requiresBroadcastConfirm) {
      setConfirmBroadcastOpen(true);
      return;
    }
    await executeSendCustom();
  };

  // حفظ إعدادات التذكيرات التلقائية
  const handleSaveAuto = async (e: FormEvent) => {
    e.preventDefault();
    setSavingAuto(true);
    try {
      await onSaveAutoSettings({
        dailyMissingReminder: {
          enabled: dailyEnabled,
          time: dailyTime,
          title: dailyTitle,
          bodyTemplate: dailyBody,
        },
        preDeadlineReminder: {
          enabled: preEnabled,
          hoursBefore: preHours,
          title: preTitle,
          bodyTemplate: preBody,
        },
      });
    } finally {
      setSavingAuto(false);
    }
  };

  // إرسال تذكير «لم تسجّل وردك» الآن دون انتظار موعده
  const handleTriggerNow = async () => {
    setTriggeringNow(true);
    try {
      await onTriggerMissingReminderNow({
        enabled: dailyEnabled,
        time: dailyTime,
        title: dailyTitle,
        bodyTemplate: dailyBody,
      });
    } finally {
      setTriggeringNow(false);
    }
  };

  const devicePermissionLabel = useMemo(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'غير مدعوم على هذا المتصفح';
    }
    if (Notification.permission === 'granted') return 'مفعّلة على هذا الجهاز';
    if (Notification.permission === 'denied') return 'محظورة على هذا الجهاز';
    return 'بانتظار التفعيل';
  }, [activationModalOpen]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-white border border-neutral-200 rounded-2xl p-1 w-fit">
          <button
            type="button"
            onClick={() => setSection('custom')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              section === 'custom'
                ? 'bg-[#E65300] text-white'
                : 'text-neutral-600 hover:text-[#0D1117]'
            }`}
          >
            <Send size={14} />
            <span>الإشعارات المخصصة</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('auto')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              section === 'auto'
                ? 'bg-[#E65300] text-white'
                : 'text-neutral-600 hover:text-[#0D1117]'
            }`}
          >
            <Bot size={14} />
            <span>الإشعارات التلقائية</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActivationModalOpen(true)}
          title={devicePermissionLabel}
          className="min-h-[40px] px-3.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <BellRing size={15} className="text-[#E65300]" />
          <span>فحص إشعارات هذا الجهاز</span>
        </button>
      </div>

      <PushDiagnosticsCard />

      {section === 'custom' ? (
        <div className="space-y-5">
          <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0D1117]">إرسال إشعار مخصص</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                يصل فورًا لصندوق الإشعارات وإشعارات الهاتف للجهة المستهدفة
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-neutral-500 font-medium">قوالب سريعة:</span>
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setTitle(preset.title);
                    setBody(preset.body);
                  }}
                  className="min-h-[32px] px-3 rounded-xl border border-neutral-200 bg-[#F7F8FA] hover:bg-neutral-100 text-[11px] font-semibold text-[#0D1117] transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSendFormSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="notif-recipient"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    الجهة المستهدفة
                  </label>
                  <select
                    id="notif-recipient"
                    value={recipientId}
                    onChange={(e) => setRecipientId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#E65300] cursor-pointer"
                  >
                    <optgroup label="إرسال جماعي">
                      <option value="role:student">جميع الطلاب</option>
                      <option value="role:supervisor">جميع المشرفين</option>
                      <option value="all">الجميع (الطلاب والمشرفون)</option>
                    </optgroup>
                    {circleOptions.length > 0 && (
                      <optgroup label="حلقة محددة">
                        {circleOptions.map((c) => (
                          <option key={c} value={`circle:${c}`}>
                            حلقة: {c}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {students.length > 0 && (
                      <optgroup label="طالب محدد">
                        {students.map((stu) => (
                          <option key={stu.id} value={stu.id}>
                            الطالب: {stu.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {supervisors.length > 0 && (
                      <optgroup label="مشرف محدد">
                        {supervisors.map((sup) => (
                          <option key={sup.id} value={sup.id}>
                            المشرف: {sup.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <p className="text-[11px] font-semibold text-[#E65300] tabular-nums">
                    {selectedReachText}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="notif-title"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      عنوان الإشعار
                    </label>
                    <span className="text-[11px] text-neutral-400 tabular-nums">
                      {toLatinDigits(`${title.length} / 100`)}
                    </span>
                  </div>
                  <input
                    id="notif-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="اكتب عنوانًا واضحًا ومختصرًا"
                    maxLength={100}
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#E65300]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="notif-body"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    نص الإشعار
                  </label>
                  <span className="text-[11px] text-neutral-400 tabular-nums">
                    {toLatinDigits(`${body.length} / 400`)}
                  </span>
                </div>
                <textarea
                  id="notif-body"
                  rows={3}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="اكتب محتوى الرسالة التي ستصل للمستلمين..."
                  maxLength={400}
                  required
                  className="w-full p-3.5 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#E65300] resize-none"
                />
              </div>

              {(title.trim() || body.trim()) && (
                <div className="rounded-2xl border border-neutral-200 bg-[#F7F8FA] p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-neutral-500">
                    <span className="font-semibold">معاينة الإشعار</span>
                    <span>تطبيق ورد · الآن</span>
                  </div>
                  <div className="bg-white rounded-xl border border-neutral-200/80 p-3.5 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#FFF3EC] text-[#E65300] flex items-center justify-center shrink-0">
                      <Bell size={15} />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-[#0D1117] truncate">
                        {title.trim() || 'عنوان الإشعار'}
                      </p>
                      <p className="text-xs text-neutral-600 leading-relaxed whitespace-pre-line">
                        {body.trim() || 'سيظهر نص الإشعار هنا...'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs font-semibold text-neutral-600 tabular-nums">
                  {selectedReachText}
                </span>
                <button
                  type="submit"
                  disabled={sending}
                  className="min-h-[44px] px-5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Send size={15} />
                  <span>{sending ? 'جاري الإرسال...' : 'إرسال الإشعار الآن'}</span>
                </button>
              </div>
            </form>
          </section>

          <section className="bg-white rounded-3xl border border-neutral-200/90 overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-neutral-200/80">
              <h3 className="font-display text-base font-bold text-[#0D1117] tabular-nums">
                {toLatinDigits(`سجل الإشعارات المرسلة (${groupedLogs.length})`)}
              </h3>
            </div>

            {groupedLogs.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <Bell size={24} className="mx-auto text-neutral-300" />
                <p className="text-xs text-neutral-500">لم يتم إرسال أي إشعارات بعد.</p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-200/80">
                {groupedLogs.map((group) => {
                  const isExpanded = Boolean(expandedGroups[group.key]);
                  const item = group.primary;
                  const isMulti = group.isBatch || group.isBroadcast;
                  const readStatusLabel = isMulti
                    ? toLatinDigits(
                        `أُرسل لـ ${group.totalRecipients} طالباً · قرأه ${group.readCount}`,
                      )
                    : group.readCount > 0
                      ? 'مقروء'
                      : 'لم يُقرأ';

                  return (
                    <div
                      key={group.key}
                      className="p-4 sm:px-6 space-y-2.5 hover:bg-neutral-50/70 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-[#0D1117]">{item.title}</span>
                            {!group.isBatch && (
                              <span className="text-xs text-neutral-500">
                                · إلى: {describeRecipient(item.recipientId)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-neutral-600 leading-relaxed">{item.body}</p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-neutral-400 tabular-nums">
                            <span>{item.senderName}</span>
                            <span>·</span>
                            <span>{formatDateTimeLatin(item.createdAt)}</span>
                            <span>·</span>
                            <span
                              className={
                                !isMulti && group.readCount > 0
                                  ? 'font-semibold text-emerald-700'
                                  : 'font-semibold text-neutral-600'
                              }
                            >
                              {readStatusLabel}
                            </span>
                            {group.isBatch && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedGroups((prev) => ({
                                    ...prev,
                                    [group.key]: !prev[group.key],
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-[#E65300] font-semibold hover:underline mr-1 cursor-pointer"
                              >
                                <span>{isExpanded ? 'إخفاء التفاصيل' : 'عرض المستلمين'}</span>
                                <ChevronDown
                                  size={13}
                                  className={`transition-transform ${
                                    isExpanded ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                            )}
                          </div>
                        </div>

                        <SupportRowMenu
                          ariaLabel={`خيارات إشعار ${item.title}`}
                          items={[
                            {
                              id: 'delete-notif',
                              label: group.isBatch
                                ? toLatinDigits(`حذف المجموعة (${group.items.length})`)
                                : 'حذف الإشعار',
                              icon: <Trash2 size={14} />,
                              tone: 'danger',
                              onClick: () =>
                                onRequestDeleteNotifications(
                                  group.items.map((n) => n.id),
                                  group.isBatch
                                    ? toLatinDigits(`«${item.title}» (${group.items.length} إشعار)`)
                                    : `«${item.title}»`,
                                ),
                            },
                          ]}
                        />
                      </div>

                      {group.isBatch && isExpanded && (
                        <div className="mt-2 rounded-2xl border border-neutral-200/80 bg-[#F7F8FA] divide-y divide-neutral-200/70">
                          {group.items.map((sub) => {
                            const isRead = sub.readBy.length > 0;
                            return (
                              <div
                                key={sub.id}
                                className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="font-medium text-[#0D1117] truncate">
                                  {describeRecipient(sub.recipientId)}
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`text-[11px] font-semibold ${
                                      isRead ? 'text-emerald-700' : 'text-neutral-400'
                                    }`}
                                  >
                                    {isRead ? 'مقروء' : 'لم يُقرأ'}
                                  </span>
                                  <SupportRowMenu
                                    ariaLabel={`خيارات إشعار ${describeRecipient(sub.recipientId)}`}
                                    buttonClassName="w-7 h-7 rounded-lg hover:bg-neutral-200/70 text-neutral-500 flex items-center justify-center cursor-pointer"
                                    items={[
                                      {
                                        id: 'delete-single',
                                        label: 'حذف الإشعار',
                                        icon: <Trash2 size={13} />,
                                        tone: 'danger',
                                        onClick: () =>
                                          onRequestDeleteNotifications(
                                            [sub.id],
                                            `«${sub.title}» (${describeRecipient(sub.recipientId)})`,
                                          ),
                                      },
                                    ]}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {hasMoreNotifs && onLoadMoreNotifs && (
              <div className="p-4 border-t border-neutral-200/80 bg-neutral-50/70 flex justify-center">
                <button
                  type="button"
                  disabled={loadingNotifs}
                  onClick={onLoadMoreNotifs}
                  className="min-h-[38px] px-5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-60 text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer"
                >
                  {loadingNotifs ? 'جاري التحميل...' : 'تحميل إشعارات أقدم'}
                </button>
              </div>
            )}
          </section>
        </div>
      ) : (
        <form onSubmit={handleSaveAuto} className="space-y-5">
          <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#0D1117]">
                  1. التذكير اليومي التلقائي لمن لم يسجل ورده
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  يُرسل تلقائيًا للطلاب النشطين الذين لم يسجلوا ورد اليوم بعد. يمكنك استخدام{' '}
                  <code className="font-mono text-[#E65300]">{'{name}'}</code> لإدراج اسم الطالب.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={dailyEnabled}
                onClick={() => setDailyEnabled((v) => !v)}
                className="inline-flex items-center gap-2 shrink-0 cursor-pointer self-start"
              >
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    dailyEnabled ? 'bg-[#E65300]' : 'bg-neutral-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                      dailyEnabled ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </span>
                <span className="text-xs font-semibold text-[#0D1117]">
                  {dailyEnabled ? 'مفعّل' : 'متوقف'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-4 space-y-1.5">
                <label
                  htmlFor="auto-daily-time"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  وقت الإرسال اليومي
                </label>
                <input
                  id="auto-daily-time"
                  type="time"
                  lang="en"
                  dir="ltr"
                  value={dailyTime}
                  onChange={(e) => setDailyTime(e.target.value)}
                  required
                  className="w-full min-h-[42px] px-3 rounded-xl border border-neutral-200 bg-white text-sm text-left tabular-nums outline-none focus:border-[#E65300]"
                />
              </div>

              <div className="sm:col-span-8 space-y-1.5">
                <label
                  htmlFor="auto-daily-title"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  عنوان التذكير اليومي
                </label>
                <input
                  id="auto-daily-title"
                  type="text"
                  value={dailyTitle}
                  onChange={(e) => setDailyTitle(e.target.value)}
                  maxLength={100}
                  required
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#E65300]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auto-daily-body"
                className="block text-xs font-semibold text-neutral-700"
              >
                نص رسالة التذكير
              </label>
              <textarea
                id="auto-daily-body"
                rows={2}
                value={dailyBody}
                onChange={(e) => setDailyBody(e.target.value)}
                maxLength={400}
                required
                className="w-full p-3 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#E65300] resize-none"
              />
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                disabled={triggeringNow}
                onClick={handleTriggerNow}
                className="min-h-[40px] px-4 rounded-xl border border-[#E65300]/30 bg-[#E65300]/5 hover:bg-[#E65300]/10 disabled:opacity-60 text-[#E65300] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles size={14} />
                <span>
                  {triggeringNow
                    ? 'جاري إرسال التذكير...'
                    : 'إرسال هذا التذكير الآن لمن لم يسجل اليوم'}
                </span>
              </button>
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#0D1117]">
                  2. التنبيه التلقائي قبل انتهاء المهلة الأسبوعية
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  يُرسل تلقائيًا للطلاب قبل حلول وقت الإغلاق الأسبوعي بعدد الساعات المحدد
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preEnabled}
                onClick={() => setPreEnabled((v) => !v)}
                className="inline-flex items-center gap-2 shrink-0 cursor-pointer self-start"
              >
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    preEnabled ? 'bg-[#E65300]' : 'bg-neutral-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                      preEnabled ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </span>
                <span className="text-xs font-semibold text-[#0D1117]">
                  {preEnabled ? 'مفعّل' : 'متوقف'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-4 space-y-1.5">
                <label
                  htmlFor="auto-pre-hours"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  قبل انتهاء المهلة بـ
                </label>
                <select
                  id="auto-pre-hours"
                  value={preHours}
                  onChange={(e) => setPreHours(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#E65300] cursor-pointer tabular-nums"
                >
                  {[1, 2, 3, 6, 12, 24].map((h) => (
                    <option key={h} value={h}>
                      {toLatinDigits(h === 1 ? '1 ساعة' : h === 2 ? 'ساعتان' : `${h} ساعات`)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-8 space-y-1.5">
                <label
                  htmlFor="auto-pre-title"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  عنوان التنبيه
                </label>
                <input
                  id="auto-pre-title"
                  type="text"
                  value={preTitle}
                  onChange={(e) => setPreTitle(e.target.value)}
                  maxLength={100}
                  required
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#E65300]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auto-pre-body"
                className="block text-xs font-semibold text-neutral-700"
              >
                نص التنبيه
              </label>
              <textarea
                id="auto-pre-body"
                rows={2}
                value={preBody}
                onChange={(e) => setPreBody(e.target.value)}
                maxLength={400}
                required
                className="w-full p-3 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#E65300] resize-none"
              />
            </div>

            <div className="pt-2 border-t border-neutral-200/80 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-neutral-500">
                تُحفظ هذه القواعد في Firestore ويقرؤها Cloudflare Worker تلقائيًا عند تشغيل الجدولة.
              </p>
              <button
                type="submit"
                disabled={savingAuto}
                className="min-h-[44px] px-5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
              >
                <Save size={15} />
                <span>{savingAuto ? 'جاري الحفظ...' : 'حفظ الإعدادات التلقائية'}</span>
              </button>
            </div>
          </section>
        </form>
      )}

      <PushActivationModal
        isOpen={activationModalOpen}
        onClose={() => setActivationModalOpen(false)}
        recipients={activationRecipients}
        title="فحص إشعارات هذا الجهاز والمستخدمين"
      />

      <SupportConfirmModal
        isOpen={confirmBroadcastOpen}
        variant="primary"
        busy={sending}
        title="تأكيد الإرسال الجماعي"
        description={`هل أنت متأكد من إرسال الإشعار «${title.trim()}» الآن؟ ${selectedReachText}.`}
        confirmLabel="تأكيد وإرسال الآن"
        onCancel={() => setConfirmBroadcastOpen(false)}
        onConfirm={() => void executeSendCustom()}
      />
    </div>
  );
}

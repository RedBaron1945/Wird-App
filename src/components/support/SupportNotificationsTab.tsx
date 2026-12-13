/**
 * تبويب الإشعارات المخصصة والتلقائية في لوحة الدعم الفني.
 * يتيح إرسال إشعارات مخصصة (للجميع، فئة، حلقة، أو فرد) وضبط التذكيرات التلقائية ومراجعة سجل الإرسال.
 */
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Bell, BellRing, Bot, Save, Send, Sparkles, Trash2 } from 'lucide-react';
import { PushActivationModal, PushRecipientCandidate } from '../common/PushActivationModal';
import { PushDiagnosticsCard } from './PushDiagnosticsCard';
import {
  AppNotification,
  AutoNotificationSettings,
  StudentProfile,
  SupervisorProfile,
} from '../../types';
import { formatArabicDateTime } from '../../utils/wirdFormat';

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
  onDeleteNotification: (id: string) => Promise<void>;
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
  onDeleteNotification,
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
  const handleSendCustom = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await onSendCustom({ title, body, recipientId });
      setTitle('');
      setBody('');
    } finally {
      setSending(false);
    }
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-white border border-neutral-200 rounded-2xl p-1.5 w-fit">
          <button
            type="button"
            onClick={() => setSection('custom')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              section === 'custom'
                ? 'bg-[#0D1117] text-white'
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
                ? 'bg-[#0D1117] text-white'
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
          className="min-h-[42px] px-4 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <BellRing size={15} className="text-[#E65300]" />
          <span>حالة تفعيل الإشعارات</span>
        </button>
      </div>

      <PushDiagnosticsCard />

      {section === 'custom' ? (
        <div className="space-y-5">
          <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0D1117]">إرسال إشعار مخصص</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                يصل فورًا لأيقونة الجرس وإشعارات المتصفح للجهة المستهدفة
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

            <form onSubmit={handleSendCustom} className="space-y-3.5">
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
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#0D1117] cursor-pointer"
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
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="notif-title"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    عنوان الإشعار
                  </label>
                  <input
                    id="notif-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="اكتب عنوانًا واضحًا ومختصرًا"
                    maxLength={100}
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#0D1117]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="notif-body"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  نص الإشعار
                </label>
                <textarea
                  id="notif-body"
                  rows={3}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="اكتب محتوى الرسالة التي ستصل للمستلمين..."
                  maxLength={400}
                  required
                  className="w-full p-3.5 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#0D1117] resize-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={sending}
                  className="min-h-[44px] px-5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Send size={15} />
                  <span>{sending ? 'جاري الإرسال...' : 'إرسال الإشعار الآن'}</span>
                </button>
              </div>
            </form>
          </section>

          <section className="bg-white rounded-3xl border border-neutral-200/90 overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-neutral-200/80">
              <h3 className="font-display text-base font-bold text-[#0D1117]">
                سجل الإشعارات المرسلة ({notifications.length})
              </h3>
            </div>

            {notifications.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <Bell size={24} className="mx-auto text-neutral-300" />
                <p className="text-xs text-neutral-500">لم يتم إرسال أي إشعارات بعد.</p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-200/80">
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-neutral-50/70 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#0D1117]">{item.title}</span>
                        <span className="text-xs text-neutral-500">
                          · إلى: {describeRecipient(item.recipientId)}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 leading-relaxed">{item.body}</p>
                      <p className="text-[11px] text-neutral-400 tabular-nums">
                        {item.senderName} · {formatArabicDateTime(item.createdAt)} · قرأه{' '}
                        {item.readBy.length}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteNotification(item.id)}
                      className="min-h-[36px] px-3 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1.5 shrink-0 self-start transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>حذف</span>
                    </button>
                  </div>
                ))}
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
              <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={dailyEnabled}
                  onChange={(e) => setDailyEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#E65300] cursor-pointer"
                />
                <span className="text-xs font-semibold text-[#0D1117]">
                  {dailyEnabled ? 'مفعّل' : 'متوقف'}
                </span>
              </label>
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
                  value={dailyTime}
                  onChange={(e) => setDailyTime(e.target.value)}
                  required
                  className="w-full min-h-[42px] px-3 rounded-xl border border-neutral-200 bg-white text-sm tabular-nums outline-none focus:border-[#0D1117]"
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
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#0D1117]"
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
                className="w-full p-3 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#0D1117] resize-none"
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
              <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={preEnabled}
                  onChange={(e) => setPreEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#E65300] cursor-pointer"
                />
                <span className="text-xs font-semibold text-[#0D1117]">
                  {preEnabled ? 'مفعّل' : 'متوقف'}
                </span>
              </label>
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
                  className="w-full min-h-[42px] px-3 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#0D1117] cursor-pointer"
                >
                  {[1, 2, 3, 6, 12, 24].map((h) => (
                    <option key={h} value={h}>
                      {h === 1 ? 'ساعة واحدة' : h === 2 ? 'ساعتين' : `${h} ساعات`}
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
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#0D1117]"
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
                className="w-full p-3 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#0D1117] resize-none"
              />
            </div>

            <div className="pt-2 border-t border-neutral-200/80 flex items-center justify-between gap-3">
              <p className="text-[11px] text-neutral-500">
                تُحفظ هذه القواعد في Firestore ويقرؤها Cloudflare Worker تلقائيًا عند تشغيل الجدولة.
              </p>
              <button
                type="submit"
                disabled={savingAuto}
                className="min-h-[44px] px-5 rounded-xl bg-[#0D1117] hover:bg-[#1e2530] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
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
      />
    </div>
  );
}

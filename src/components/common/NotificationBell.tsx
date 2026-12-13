/**
 * أيقونة جرس الإشعارات في الشريط العلوي مع قائمة الإشعارات الفورية وتفعيل إشعارات الويب (WPN).
 */
import { FormEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Bell, BellRing, CheckCheck, Send, X } from 'lucide-react';
import { useWird } from '../../context/WirdContext';
import { useNotifications } from '../../hooks/useNotifications';
import { formatPushDeliveryMessage } from '../../services/webPush';
import { formatArabicDateTime } from '../../utils/wirdFormat';
import { PushActivationModal, PushRecipientCandidate } from './PushActivationModal';

// إخفاء بطاقة «فعّل إشعارات هاتفك» لمدة 3 أيام عند الضغط على «لاحقًا»
const PUSH_PROMPT_SNOOZE_KEY = 'wird_push_prompt_snooze_until_v1';
const PUSH_PROMPT_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

function isPushPromptSnoozed(uid: string): boolean {
  try {
    return Number(localStorage.getItem(`${PUSH_PROMPT_SNOOZE_KEY}:${uid}`) || 0) > Date.now();
  } catch {
    return false;
  }
}

function snoozePushPrompt(uid: string): void {
  try {
    localStorage.setItem(
      `${PUSH_PROMPT_SNOOZE_KEY}:${uid}`,
      String(Date.now() + PUSH_PROMPT_SNOOZE_MS),
    );
  } catch {
    // تجاهل تعذر الكتابة في التخزين المحلي
  }
}

interface NotificationBellProps {
  recipients?: { id: string; name: string; circle?: string; disabled?: boolean }[];
}

// جرس الإشعارات: قائمة الإشعارات، تفعيل إشعارات الجوال، ونموذج الإرسال للمشرف
export function NotificationBell({ recipients }: NotificationBellProps = {}) {
  const { currentUser, students } = useWird();
  const studentOptions = recipients ?? students;
  const {
    notifications,
    unreadCount,
    hasMoreNotifications,
    loadingMoreNotifications,
    loadMoreNotifications,
    wpnStatus,
    isWpnActive,
    fcmTokenSaved,
    needsDeviceLink,
    wpnBusy,
    wpnFeedback,
    hasSentTestNotification,
    canSendNotifications,
    enableWpn,
    sendTestNotification,
    markAsRead,
    markAllAsRead,
    sendNotification,
  } = useNotifications();

  const [open, setOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [activationModalOpen, setActivationModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [recipientId, setRecipientId] = useState('role:student');
  const [sendBusy, setSendBusy] = useState(false);
  const [sendMessage, setSendMessage] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const uid = currentUser?.profile.id || '';
  const [promptSnoozed, setPromptSnoozed] = useState(false);

  useEffect(() => {
    setPromptSnoozed(uid ? isPushPromptSnoozed(uid) : false);
  }, [uid]);

  // إغلاق القائمة عند الضغط خارجها
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!currentUser) return null;

  // إرسال إشعار جديد للمستلم المختار
  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    setSendMessage(null);
    setSendBusy(true);
    try {
      const pushRes = await sendNotification({ title, body, recipientId });
      setTitle('');
      setBody('');
      setComposeOpen(false);
      setSendMessage(formatPushDeliveryMessage(pushRes));
      window.setTimeout(() => setSendMessage(null), 5000);
    } catch (err) {
      setSendMessage(err instanceof Error ? err.message : 'تعذر إرسال الإشعار.');
    } finally {
      setSendBusy(false);
    }
  };

  const showDeviceAlertOnBell = needsDeviceLink || wpnStatus === 'default';
  // بطاقة واضحة تطلب تفعيل إشعارات الهاتف: بدونها لا يُحفظ عنوان الجهاز، فلا يصله أي إشعار والموقع مغلق
  const showPushPrompt =
    !promptSnoozed &&
    !open &&
    (wpnStatus === 'default' || wpnStatus === 'ios-needs-install' || needsDeviceLink);

  return (
    <div ref={containerRef} className="relative">
      {/* البطاقة تُرسم داخل body حتى لا يحبسها الشريط العلوي (backdrop-blur) */}
      {showPushPrompt &&
        createPortal(
          <div
            role="region"
            aria-label="تفعيل إشعارات الهاتف"
            className="fixed inset-x-3 bottom-24 sm:bottom-6 sm:inset-x-auto sm:left-6 sm:w-96 z-40 bg-white rounded-2xl border border-amber-200 shadow-xl p-4 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <BellRing size={18} className="text-[#E65300] shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-bold text-[#0D1117]">
                  {wpnStatus === 'ios-needs-install'
                    ? 'لتصلك تنبيهات الورد على iPhone'
                    : needsDeviceLink
                      ? 'اربط هذا الجهاز بالإشعارات'
                      : 'فعّل إشعارات الهاتف'}
                </p>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  {wpnStatus === 'ios-needs-install'
                    ? 'أضف «ورد» إلى الشاشة الرئيسية (مشاركة ← إضافة إلى الشاشة الرئيسية)، ثم افتحه من الأيقونة وفعّل الإشعارات.'
                    : 'لتصلك التذكيرات ورسائل المشرف على هاتفك حتى والموقع مغلق.'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  snoozePushPrompt(uid);
                  setPromptSnoozed(true);
                }}
                className="min-h-[36px] px-3 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100 cursor-pointer"
              >
                لاحقًا
              </button>
              {wpnStatus !== 'ios-needs-install' && (
                <button
                  type="button"
                  onClick={() => enableWpn(needsDeviceLink)}
                  disabled={wpnBusy}
                  className="min-h-[36px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <BellRing size={14} />
                  <span>
                    {wpnBusy
                      ? 'جاري التفعيل...'
                      : needsDeviceLink
                        ? 'ربط هذا الجهاز'
                        : 'تفعيل الإشعارات'}
                  </span>
                </button>
              )}
            </div>
            {wpnFeedback && (
              <p className="text-[11px] text-neutral-700 leading-relaxed">{wpnFeedback}</p>
            )}
          </div>,
          document.body,
        )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={
          needsDeviceLink
            ? 'الإشعارات — يلزم ربط هذا الجهاز'
            : wpnStatus === 'default'
              ? 'الإشعارات — فعّل إشعارات هذا الجهاز'
              : 'الإشعارات'
        }
        title={
          needsDeviceLink
            ? 'يلزم ربط هذا الجهاز لاستقبال الإشعارات'
            : wpnStatus === 'default'
              ? 'فعّل إشعارات هذا الجهاز'
              : 'الإشعارات'
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative min-w-[40px] min-h-[40px] px-2.5 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
          needsDeviceLink
            ? 'border-amber-300 bg-amber-50/80 hover:bg-amber-100/80 text-amber-900'
            : 'border-neutral-200 hover:bg-neutral-50 text-neutral-700 hover:text-[#0D1117]'
        }`}
      >
        {isWpnActive && fcmTokenSaved ? <BellRing size={17} /> : <Bell size={17} />}
        {unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E65300] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : showDeviceAlertOnBell ? (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center"
          >
            !
          </span>
        ) : null}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="قائمة الإشعارات"
          className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-2 sm:w-96 z-50 bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden flex flex-col max-h-[82vh]"
        >
          <div className="px-4 py-3.5 border-b border-neutral-200/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-bold text-[#0D1117]">الإشعارات</h2>
              {unreadCount > 0 && (
                <span className="text-[11px] font-semibold text-[#E65300] tabular-nums">
                  · {unreadCount} غير مقروء
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="min-h-[32px] px-2 rounded-lg text-[11px] font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-[#0D1117] flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck size={13} />
                  <span>قراءة الكل</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق الإشعارات"
                className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* شريط حالة وتفعيل إشعارات الويب الفورية (WPN) */}
          <div className="px-4 py-3 bg-[#F7F8FA] border-b border-neutral-200/80 space-y-2">
            {isWpnActive ? (
              needsDeviceLink ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={15} className="text-amber-700 shrink-0 mt-0.5" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-amber-950">هذا الجهاز بانتظار الربط</p>
                      <p className="text-[11px] text-amber-900 leading-relaxed">
                        الإذن ممنوح، لكن لم يُحفظ عنوان هذا الجهاز بعد. اضغط «ربط هذا الجهاز» لتصلك
                        الإشعارات عليه.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => enableWpn(true)}
                      disabled={wpnBusy}
                      className="min-h-[34px] px-3.5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <BellRing size={13} />
                      <span>{wpnBusy ? 'جاري الربط...' : 'ربط هذا الجهاز'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                    <BellRing size={14} className="shrink-0" />
                    <span>
                      {fcmTokenSaved ? 'الإشعارات مفعّلة' : 'جاري التحقق من ربط الجهاز...'}
                    </span>
                  </div>
                  {fcmTokenSaved && hasSentTestNotification && (
                    // إعادة ربط الجهاز برمز جديد إن لم تعد الإشعارات تصل (رمز قديم)
                    <button
                      type="button"
                      onClick={() => enableWpn(true)}
                      disabled={wpnBusy}
                      className="min-h-[30px] px-2.5 rounded-lg bg-white border border-neutral-200 hover:bg-neutral-50 disabled:opacity-60 text-[11px] font-semibold text-[#0D1117] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {wpnBusy ? 'جاري الربط...' : 'إعادة ربط الجهاز'}
                    </button>
                  )}
                  {!hasSentTestNotification && fcmTokenSaved && (
                    <button
                      type="button"
                      onClick={sendTestNotification}
                      disabled={wpnBusy}
                      className="min-h-[30px] px-2.5 rounded-lg bg-white border border-neutral-200 hover:bg-neutral-50 disabled:opacity-60 text-[11px] font-semibold text-[#0D1117] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {wpnBusy ? 'جاري الإرسال...' : 'إرسال إشعار تجريبي'}
                    </button>
                  )}
                </div>
              )
            ) : wpnStatus === 'denied' ? (
              <p className="text-[11px] text-amber-900 leading-relaxed">
                الإشعارات محظورة حاليًا. لتفعيلها، اضغط أيقونة الإعدادات بجانب رابط الموقع واسمح بـ
                «الإشعارات».
              </p>
            ) : wpnStatus === 'ios-needs-install' ? (
              <p className="text-[11px] text-neutral-600 leading-relaxed">
                لتفعيل الإشعارات على iPhone/iPad، أضف تطبيق «ورد» إلى الشاشة الرئيسية أولًا ثم افتحه
                وفعّل الإشعارات.
              </p>
            ) : wpnStatus === 'unsupported' ? (
              <p className="text-[11px] text-neutral-500">هذا المتصفح لا يدعم الإشعارات الفورية.</p>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-neutral-600">فعّل تنبيهات الورد على جهازك</span>
                <button
                  type="button"
                  onClick={() => enableWpn()}
                  disabled={wpnBusy}
                  className="min-h-[34px] px-3 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                >
                  <BellRing size={13} />
                  <span>{wpnBusy ? 'جاري التفعيل...' : 'تفعيل الإشعارات'}</span>
                </button>
              </div>
            )}

            {wpnFeedback && (
              <p className="text-[11px] text-neutral-700 leading-relaxed">{wpnFeedback}</p>
            )}
          </div>

          {canSendNotifications && (
            <div className="px-4 py-2.5 border-b border-neutral-200/80 bg-white">
              {!composeOpen ? (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setComposeOpen(true)}
                      className="text-xs font-semibold text-[#E65300] hover:text-[#CC4900] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send size={13} />
                      <span>إرسال إشعار للطلاب أو المشرفين</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setActivationModalOpen(true);
                      }}
                      className="min-h-[30px] px-2.5 rounded-lg border border-neutral-200 bg-[#F7F8FA] hover:bg-neutral-100 text-[11px] font-semibold text-[#0D1117] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      حالة التفعيل
                    </button>
                  </div>
                  {sendMessage && (
                    <p className="text-[11px] font-medium text-neutral-700 leading-relaxed">
                      {sendMessage}
                    </p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSend} className="space-y-2.5 py-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0D1117]">إشعار جديد</span>
                    <button
                      type="button"
                      onClick={() => setComposeOpen(false)}
                      className="text-[11px] text-neutral-500 hover:text-[#0D1117] cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>

                  <select
                    aria-label="المستلم"
                    value={recipientId}
                    onChange={(e) => setRecipientId(e.target.value)}
                    className="w-full min-h-[36px] px-2.5 rounded-xl border border-neutral-200 bg-white text-xs outline-none focus:border-[#0D1117]"
                  >
                    <option value="role:student">جميع الطلاب</option>
                    <option value="all">الجميع (الطلاب والمشرفون)</option>
                    {studentOptions.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        الطالب: {stu.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="عنوان الإشعار (مثال: تذكير بورد اليوم)"
                    maxLength={100}
                    required
                    className="w-full min-h-[36px] px-3 rounded-xl border border-neutral-200 bg-white text-xs outline-none focus:border-[#0D1117]"
                  />

                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="نص الإشعار..."
                    rows={2}
                    maxLength={400}
                    required
                    className="w-full p-2.5 rounded-xl border border-neutral-200 bg-white text-xs outline-none focus:border-[#0D1117] resize-none"
                  />

                  <button
                    type="submit"
                    disabled={sendBusy}
                    className="w-full min-h-[36px] rounded-xl bg-[#0D1117] hover:bg-[#1e2530] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send size={13} />
                    <span>{sendBusy ? 'جاري الإرسال...' : 'إرسال الإشعار'}</span>
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="flex-1 overflow-y-auto divide-y divide-neutral-200/70">
            {notifications.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <Bell size={22} className="mx-auto text-neutral-300" />
                <p className="text-xs font-medium text-neutral-500">لا توجد إشعارات حتى الآن.</p>
              </div>
            ) : (
              notifications.map((item) => {
                const isUnread = item.senderId !== uid && !item.readBy.includes(uid);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => isUnread && markAsRead(item.id)}
                    className={`w-full text-right p-4 transition-colors block cursor-pointer ${
                      isUnread
                        ? 'bg-[#E65300]/[0.04] hover:bg-[#E65300]/[0.08]'
                        : 'hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-[#0D1117]">{item.title}</span>
                      {isUnread && (
                        <span className="w-2 h-2 rounded-full bg-[#E65300] shrink-0 mt-1" />
                      )}
                    </div>
                    <p className="text-xs text-neutral-600 mt-1 leading-relaxed">{item.body}</p>
                    <p className="text-[11px] text-neutral-400 mt-1.5 tabular-nums">
                      {item.senderName} · {formatArabicDateTime(item.createdAt)}
                    </p>
                  </button>
                );
              })
            )}

            {hasMoreNotifications && (
              <div className="p-3 bg-neutral-50/70 text-center">
                <button
                  type="button"
                  disabled={loadingMoreNotifications}
                  onClick={loadMoreNotifications}
                  className="min-h-[34px] px-4 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-60 text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer"
                >
                  {loadingMoreNotifications ? 'جاري التحميل...' : 'تحميل إشعارات أقدم'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {canSendNotifications && (
        <PushActivationModal
          isOpen={activationModalOpen}
          onClose={() => setActivationModalOpen(false)}
          recipients={studentOptions.map<PushRecipientCandidate>((stu) => ({
            id: stu.id,
            name: stu.name,
            role: 'student',
            circle: 'circle' in stu ? stu.circle : undefined,
            disabled: 'disabled' in stu ? stu.disabled : undefined,
          }))}
        />
      )}
    </div>
  );
}

/**
 * أيقونة جرس الإشعارات في الشريط العلوي مع قائمة الإشعارات الفورية وتفعيل إشعارات الويب (WPN).
 */
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Bell, BellOff, BellRing, CheckCheck, Send, X } from 'lucide-react';
import { useWird } from '../../context/WirdContext';
import { useNotifications } from '../../hooks/useNotifications';
import { formatArabicDateTime } from '../../utils/wirdFormat';

interface NotificationBellProps {
  recipients?: { id: string; name: string }[];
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
    wpnBusy,
    wpnFeedback,
    canSendNotifications,
    enableWpn,
    disableWpn,
    sendTestNotification,
    markAsRead,
    markAllAsRead,
    sendNotification,
  } = useNotifications();

  const [open, setOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [recipientId, setRecipientId] = useState('role:student');
  const [sendBusy, setSendBusy] = useState(false);
  const [sendMessage, setSendMessage] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const uid = currentUser?.profile.id || '';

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
      await sendNotification({ title, body, recipientId });
      setTitle('');
      setBody('');
      setComposeOpen(false);
      setSendMessage('تم إرسال الإشعار بنجاح.');
      window.setTimeout(() => setSendMessage(null), 3500);
    } catch (err) {
      setSendMessage(err instanceof Error ? err.message : 'تعذر إرسال الإشعار.');
    } finally {
      setSendBusy(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="الإشعارات"
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative min-w-[40px] min-h-[40px] px-2.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-700 hover:text-[#0D1117] flex items-center justify-center transition-colors cursor-pointer"
      >
        {isWpnActive ? <BellRing size={17} /> : <Bell size={17} />}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E65300] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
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
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                  <BellRing size={14} className="shrink-0" />
                  <span>إشعارات المتصفح (WPN) مفعّلة</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={sendTestNotification}
                    disabled={wpnBusy}
                    className="min-h-[30px] px-2.5 rounded-lg bg-white border border-neutral-200 hover:bg-neutral-50 disabled:opacity-60 text-[11px] font-semibold text-[#0D1117] cursor-pointer"
                  >
                    {wpnBusy ? 'جاري الاختبار...' : 'تجربة'}
                  </button>
                  <button
                    type="button"
                    onClick={disableWpn}
                    disabled={wpnBusy}
                    className="min-h-[30px] px-2 rounded-lg text-[11px] font-semibold text-neutral-600 hover:text-red-700 hover:bg-red-50 flex items-center gap-1 cursor-pointer"
                  >
                    <BellOff size={12} />
                    <span>إيقاف</span>
                  </button>
                </div>
              </div>
            ) : wpnStatus === 'denied' ? (
              <p className="text-[11px] text-amber-900 leading-relaxed">
                إشعارات المتصفح محظورة حاليًا. لتفعيلها، اضغط أيقونة الإعدادات بجانب رابط الموقع
                واسمح بـ «الإشعارات».
              </p>
            ) : wpnStatus === 'ios-needs-install' ? (
              <p className="text-[11px] text-neutral-600 leading-relaxed">
                لتفعيل إشعارات الويب على iPhone/iPad، أضف تطبيق «ورد» إلى الشاشة الرئيسية أولًا ثم
                افتحه وفعّل الإشعارات.
              </p>
            ) : wpnStatus === 'unsupported' ? (
              <p className="text-[11px] text-neutral-500">
                هذا المتصفح لا يدعم إشعارات الويب الفورية (WPN).
              </p>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-neutral-600">فعّل تنبيهات الورد على جهازك</span>
                <button
                  type="button"
                  onClick={enableWpn}
                  disabled={wpnBusy}
                  className="min-h-[34px] px-3 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                >
                  <BellRing size={13} />
                  <span>{wpnBusy ? 'جاري التفعيل...' : 'تفعيل WPN'}</span>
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
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setComposeOpen(true)}
                    className="text-xs font-semibold text-[#E65300] hover:text-[#CC4900] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send size={13} />
                    <span>إرسال إشعار للطلاب أو المشرفين</span>
                  </button>
                  {sendMessage && (
                    <span className="text-[11px] font-medium text-emerald-700">{sendMessage}</span>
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
    </div>
  );
}

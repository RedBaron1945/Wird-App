/**
 * نافذة دعوة لتثبيت تطبيق «ورد» على الهاتف في شاشة تسجيل الدخول.
 * تتيح التثبيت المباشر بضغطة واحدة على أندرويد/المتصفحات الداعمة،
 * وتعرض خطوات سريعة واضحة لمستخدمي آيفون (Safari) لأن نظام iOS لا يتيح التثبيت البرمجي المباشر.
 */
import { useEffect, useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { WIRD_LOGO_URL } from '../../types';

// إذا أغلق المستخدم النافذة لا نعيد إظهارها في نفس الجلسة
const DISMISSED_SESSION_KEY = 'wird_login_install_dismissed_v1';

// هل أغلق المستخدم نافذة التثبيت في هذه الجلسة؟
function wasDismissedThisSession(): boolean {
  try {
    return sessionStorage.getItem(DISMISSED_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

// نسجّل أن المستخدم أغلق النافذة
function markDismissedThisSession(): void {
  try {
    sessionStorage.setItem(DISMISSED_SESSION_KEY, '1');
  } catch {
    // تجاهل تعذر التخزين
  }
}

// نافذة تقترح تثبيت التطبيق على الجوال عند فتح صفحة الدخول
export function LoginInstallPromptModal() {
  const { isInstallable, isInstalled, isIOS, isAndroid, isMobile, install } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  const canShowPrompt = !isInstalled && (isInstallable || isMobile);

  // إظهار النافذة بعد لحظة قصيرة من فتح الصفحة
  useEffect(() => {
    if (!canShowPrompt || wasDismissedThisSession()) return;
    const timer = window.setTimeout(() => {
      setOpen(true);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [canShowPrompt]);

  // إغلاق النافذة بزر Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        markDismissedThisSession();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!canShowPrompt) return null;

  // إغلاق النافذة وتذكّر ذلك
  const handleClose = () => {
    markDismissedThisSession();
    setOpen(false);
  };

  // إظهار نافذة التثبيت الخاصة بالمتصفح
  const handleDirectInstall = async () => {
    setInstalling(true);
    try {
      const accepted = await install();
      if (accepted) {
        setOpen(false);
      }
    } finally {
      setInstalling(false);
    }
  };

  return (
    <>
      {/* زر هادئ أسفل نموذج الدخول لإعادة فتح نافذة التثبيت أو التثبيت المباشر */}
      <div className="mt-5 pt-4 border-t border-neutral-200/80 flex justify-center">
        <button
          type="button"
          onClick={() => {
            if (isInstallable) {
              void handleDirectInstall();
            } else {
              setOpen(true);
            }
          }}
          disabled={installing}
          className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-[#E65300] hover:bg-[#FFF3EC] inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Smartphone size={15} />
          <span>{installing ? 'جاري تجهيز التثبيت...' : 'تثبيت تطبيق «ورد» على هاتفك'}</span>
        </button>
      </div>

      {open && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wird-install-modal-title"
          onClick={handleClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-[2px] p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white border border-neutral-200 p-5 sm:p-6 shadow-2xl text-right space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white border border-neutral-200 p-2 flex items-center justify-center shrink-0">
                  <img
                    src={WIRD_LOGO_URL}
                    alt="شعار ورد"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h2
                    id="wird-install-modal-title"
                    className="font-display text-base font-bold text-[#0D1117]"
                  >
                    ثبّت تطبيق «ورد» على هاتفك
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                    للوصول السريع واستقبال تنبيهات الورد حتى والتطبيق مغلق
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="إغلاق"
                className="w-8 h-8 rounded-lg hover:bg-neutral-100 flex items-center justify-center text-neutral-500 shrink-0 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {isInstallable ? (
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleDirectInstall}
                  disabled={installing}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download size={17} />
                  <span>{installing ? 'جاري التثبيت...' : 'تثبيت التطبيق الآن'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full min-h-[40px] rounded-xl text-xs font-semibold text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] transition-colors cursor-pointer"
                >
                  المتابعة عبر المتصفح
                </button>
              </div>
            ) : isIOS ? (
              <div className="space-y-3.5">
                <div className="space-y-3 text-xs sm:text-sm text-neutral-700 bg-[#F7F8FA] p-4 rounded-2xl border border-neutral-200/80">
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#0D1117] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <p className="leading-relaxed">
                      اضغط زر <strong>المشاركة</strong>{' '}
                      <Share size={14} className="inline text-[#E65300] mx-0.5" /> في أسفل متصفح
                      Safari.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#0D1117] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <p className="leading-relaxed">
                      اختر <strong>إضافة إلى الصفحة الرئيسية</strong>{' '}
                      <PlusSquare size={14} className="inline text-[#E65300] mx-0.5" /> ثم اضغط{' '}
                      <strong>إضافة</strong>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full min-h-[44px] rounded-xl bg-[#0D1117] hover:bg-[#1c2230] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  حسنًا، فهمت
                </button>
              </div>
            ) : isAndroid ? (
              <div className="space-y-3.5">
                <div className="space-y-3 text-xs sm:text-sm text-neutral-700 bg-[#F7F8FA] p-4 rounded-2xl border border-neutral-200/80">
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#0D1117] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <p className="leading-relaxed">
                      اضغط قائمة المتصفح{' '}
                      <MoreVertical size={14} className="inline text-[#E65300]" /> في أعلى المتصفح
                      (يفضّل فتح الرابط في Chrome).
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#0D1117] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <p className="leading-relaxed">
                      اختر <strong>تثبيت التطبيق</strong> أو{' '}
                      <strong>إضافة إلى الشاشة الرئيسية</strong>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full min-h-[44px] rounded-xl bg-[#0D1117] hover:bg-[#1c2230] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  حسنًا، فهمت
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}

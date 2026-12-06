/**
 * زر «تثبيت التطبيق» في الشريط العلوي (يعتمد على الهوك usePWAInstall).
 * على Android يفتح نافذة التثبيت الأصلية، وعلى iOS يعرض نافذة بخطوات التثبيت اليدوي.
 */
import { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { WIRD_LOGO_URL } from '../../types';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // نخفي الزر إن كان التطبيق مثبّتًا، أو إن كان المتصفح لا يدعم التثبيت ولم يكن iPhone
  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  // Android/Chrome: نافذة التثبيت الأصلية · iPhone: نعرض خطوات التثبيت اليدوي
  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="min-h-[40px] px-3 sm:px-3.5 rounded-xl bg-[#FFF3EC] hover:bg-[#FFE4D4] border border-[#E65300]/25 text-xs font-semibold text-[#E65300] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        title="تثبيت تطبيق ورد على جهازك"
      >
        <Download size={15} />
        <span>تثبيت التطبيق</span>
      </button>

      {/* نافذة خطوات التثبيت على iPhone (الضغط خارجها يغلقها) */}
      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D1117]/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="خطوات تثبيت تطبيق ورد على الهاتف"
          onClick={() => setShowGuide(false)}
        >
          {/* stopPropagation: الضغط داخل النافذة لا يغلقها */}
          <div
            className="w-full max-w-sm rounded-3xl bg-white border border-neutral-200 p-6 shadow-2xl text-right space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white border border-neutral-200 p-1.5 flex items-center justify-center shrink-0">
                  <img
                    src={WIRD_LOGO_URL}
                    alt="شعار ورد"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0D1117]">
                    تثبيت تطبيق «ورد»
                  </h3>
                  <p className="text-xs text-neutral-500">أضف التطبيق إلى الشاشة الرئيسية</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-8 h-8 rounded-lg hover:bg-neutral-100 flex items-center justify-center text-neutral-500 cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={18} />
              </button>
            </div>

            {/* الخطوتان: زر المشاركة ثم «إضافة إلى الصفحة الرئيسية» */}
            <div className="space-y-3 text-xs sm:text-sm text-neutral-700 bg-[#F7F8FA] p-4 rounded-2xl border border-neutral-200/80">
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#0D1117] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <p className="leading-relaxed">
                  اضغط على زر <strong>المشاركة</strong>{' '}
                  <Share size={14} className="inline text-[#E65300] mx-0.5" /> في شريط متصفح Safari.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#0D1117] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <p className="leading-relaxed">
                  اختر <strong>إضافة إلى الصفحة الرئيسية</strong> (Add to Home Screen){' '}
                  <PlusSquare size={14} className="inline text-[#E65300] mx-0.5" /> ثم اضغط{' '}
                  <strong>إضافة</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#0D1117] hover:bg-[#1c2230] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              حسناً، فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}

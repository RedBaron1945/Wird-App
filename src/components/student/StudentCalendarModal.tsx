/**
 * نافذة التقويم الشهري للطالب (RTL):
 * - تميّز المسجّل (✓)، غير المسجّل المتاح (أصفر فاتح ونقطة صغيرة)، المغلق بعد الإغلاق (رمادي)، الراحة، واليوم الحالي (إطار برتقالي)
 * - النقر على يوم فائت متاح يفتح التسجيل له مباشرة، وعلى غيره ينتقل لأسبوعه
 * - زر ✕ بحجم 44px مع إيقاف تمرير الصفحة الخلفية وإزالة شريط التمرير الرمادي.
 */
import { useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { isAllowedWirdDay, StudentDateLockReason } from '../../utils/wirdDeadline';
import {
  formatArabicDateFull,
  formatArabicMonthYear,
  formatUnloggedDaysArabic,
} from '../../utils/wirdFormat';
import { CalendarCell } from '../../utils/wirdStats';

interface StudentCalendarModalProps {
  isOpen: boolean;
  todayISO: string;
  calendarYear: number;
  calendarMonth: number;
  isCurrentCalendarMonth: boolean;
  monthUnloggedCount: number;
  calendarCells: CalendarCell[];
  loggedDateSet: Set<string>;
  getDateLockReason?: (dateStr: string) => StudentDateLockReason;
  onClose: () => void;
  onShiftMonth: (delta: number) => void;
  onSelectDay: (iso: string) => void;
}

// نافذة التقويم الشهري: يختار منها الطالب يومًا لعرضه أو تسجيله
export function StudentCalendarModal({
  isOpen,
  todayISO,
  calendarYear,
  calendarMonth,
  isCurrentCalendarMonth,
  monthUnloggedCount,
  calendarCells,
  loggedDateSet,
  getDateLockReason,
  onClose,
  onShiftMonth,
  onSelectDay,
}: StudentCalendarModalProps) {
  // إيقاف تمرير الصفحة خلف النافذة طالما التقويم مفتوح
  // إيقاف تمرير الصفحة خلف النافذة طالما التقويم مفتوح
  // منع تمرير الصفحة الخلفية أثناء فتح النافذة، وإرجاعه عند الإغلاق
  useEffect(() => {
    if (!isOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'contain';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D1117]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="التقويم الشهري لسجل الأيام"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-neutral-200 shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-neutral-300" />
        </div>

        {/* رأس ثابت مع زر ✕ بحجم 44px */}
        <div className="px-5 py-3 border-b border-neutral-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <Calendar size={18} className="text-[#E65300]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#0D1117]">التقويم الشهري</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-xl hover:bg-neutral-100 flex items-center justify-center text-neutral-600 hover:text-[#0D1117] transition-colors cursor-pointer shrink-0"
            aria-label="إغلاق التقويم"
          >
            <X size={20} />
          </button>
        </div>

        {/* شريط الشهر وتلميح «اضغط على أي يوم» تحت عنوان الشهر */}
        <div className="px-5 py-3 bg-[#F7F8FA] border-b border-neutral-200 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onShiftMonth(-1)}
              className="w-10 h-10 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] flex items-center justify-center text-[#0D1117] cursor-pointer shrink-0"
              aria-label="الشهر السابق"
            >
              <ChevronRight size={17} />
            </button>

            <div className="text-center min-w-0">
              <div className="font-display text-sm font-bold text-[#0D1117]">
                {formatArabicMonthYear(calendarYear, calendarMonth)}
              </div>
              {monthUnloggedCount > 0 && (
                <div className="text-[11px] text-amber-800 font-semibold mt-0.5 tabular-nums">
                  {formatUnloggedDaysArabic(monthUnloggedCount)}
                </div>
              )}
              <div className="text-[11px] text-neutral-500 mt-0.5">
                اضغط على أي يوم للتسجيل أو الانتقال لأسبوعه
              </div>
            </div>

            <button
              type="button"
              disabled={isCurrentCalendarMonth}
              onClick={() => onShiftMonth(1)}
              className="w-10 h-10 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[#0D1117] cursor-pointer shrink-0"
              aria-label="الشهر التالي"
            >
              <ChevronLeft size={17} />
            </button>
          </div>
        </div>

        {/* جسم التقويم بتمرير نظيف داخلي فقط */}
        <div className="flex-1 min-h-0 overflow-y-auto wird-scroll-clean p-4 sm:p-5 pb-safe">
          <div className="grid grid-cols-7 gap-1 mb-2 text-center text-[11px] font-semibold text-neutral-500">
            <span>أحد</span>
            <span>إثنين</span>
            <span>ثلاثاء</span>
            <span>أربعاء</span>
            <span>خميس</span>
            <span>جمعة</span>
            <span>سبت</span>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, i) => {
              if (!cell.iso || cell.dayNumber === null) {
                return <div key={`empty-${i}`} className="h-11" />;
              }

              const isFuture = cell.iso > todayISO;
              const isToday = cell.iso === todayISO;
              const isLogged = loggedDateSet.has(cell.iso);
              const isRestDay = !isAllowedWirdDay(cell.iso);
              const lockReason: StudentDateLockReason = getDateLockReason
                ? getDateLockReason(cell.iso)
                : isRestDay
                  ? 'non-wird-day'
                  : null;
              const isAvailableMissed = !isFuture && !isLogged && !isRestDay && lockReason === null;
              const isClosedMissed =
                !isFuture && !isLogged && !isRestDay && lockReason === 'deadline';

              const cellStyle = isFuture
                ? 'bg-transparent text-neutral-300 border-transparent cursor-not-allowed'
                : isLogged
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200/80 hover:bg-emerald-100/70 cursor-pointer'
                  : isAvailableMissed
                    ? 'bg-amber-50 text-amber-950 border-transparent hover:bg-amber-100/80 cursor-pointer'
                    : isClosedMissed
                      ? 'bg-neutral-100 text-neutral-400 border-transparent hover:bg-neutral-200/60 cursor-pointer'
                      : 'bg-neutral-50 text-neutral-400 border-transparent hover:bg-neutral-100 cursor-pointer';

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isFuture}
                  onClick={() => onSelectDay(cell.iso!)}
                  className={`h-11 rounded-xl flex flex-col items-center justify-center relative text-xs font-bold tabular-nums transition-colors ${cellStyle} ${
                    isToday ? 'border-2 border-[#E65300]' : 'border'
                  }`}
                  title={
                    isFuture
                      ? 'يوم قادم'
                      : isLogged
                        ? `${formatArabicDateFull(cell.iso)} — مسجّل`
                        : isAvailableMissed
                          ? `${formatArabicDateFull(cell.iso)} — متاح للتسجيل`
                          : isClosedMissed
                            ? `${formatArabicDateFull(cell.iso)} — فائت (انتهت المهلة)`
                            : `${formatArabicDateFull(cell.iso)} — يوم راحة`
                  }
                >
                  <span className="leading-none">{cell.dayNumber}</span>

                  {!isFuture && isLogged && (
                    <span className="text-[10px] leading-none mt-1 font-extrabold text-emerald-700">
                      ✓
                    </span>
                  )}

                  {isAvailableMissed && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1"
                    />
                  )}

                  {isClosedMissed && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-neutral-300 mt-1"
                    />
                  )}

                  {isAvailableMissed && <span className="sr-only">لم يُسجَّل ومتاح للتسجيل</span>}
                </button>
              );
            })}
          </div>

          {/* مفتاح الألوان الكامل */}
          <div className="mt-4 pt-3.5 border-t border-neutral-100 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[11px] text-neutral-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold flex items-center justify-center text-[10px]">
                ✓
              </span>
              <span>مسجّل</span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-md bg-amber-50 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              </span>
              <span>لم يُسجَّل</span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-md bg-white border-2 border-[#E65300]" />
              <span>اليوم</span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-md bg-neutral-100" />
              <span>راحة / غير متاح</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * نافذة التقويم الشهري في «سجل أيامي»: تلوّن الأيام المسجّلة (أخضر ✓) وغير المسجّلة (برتقالي !)،
 * والنقر على أي يوم ينقل الطالب إلى أسبوعه في الجدول.
 *
 * تدير الشهر المعروض بنفسها، ولا يمكن التقدّم إلى ما بعد الشهر الحالي.
 */
import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  ARABIC_DAYS_SHORT,
  formatArabicDateFull,
  formatArabicMonthYear,
  parseISODate,
} from '../../utils/wirdFormat';
import { getMonthCalendarCells } from '../../utils/wirdStats';

interface StudentCalendarModalProps {
  todayISO: string;
  loggedDateSet: Set<string>;
  activeWeekDates: string[]; // أيام الأسبوع المعروض حاليًا (تُحاط بإطار خفيف)
  onClose: () => void;
  onSelectDay: (iso: string) => void;
}

export function StudentCalendarModal({
  todayISO,
  loggedDateSet,
  activeWeekDates,
  onClose,
  onSelectDay,
}: StudentCalendarModalProps) {
  const today = parseISODate(todayISO);
  // الشهر المعروض: نبدأ بالشهر الحالي
  const [month, setMonth] = useState({ year: today.getFullYear(), index: today.getMonth() });
  const isCurrentMonth = month.year === today.getFullYear() && month.index === today.getMonth();

  const cells = useMemo(() => getMonthCalendarCells(month.year, month.index), [month]);

  // عدد الأيام الماضية في هذا الشهر التي لم يُسجَّل فيها
  const unloggedCount = cells.filter(
    (c) => c.iso && c.iso <= todayISO && !loggedDateSet.has(c.iso),
  ).length;

  /** الانتقال شهرًا للأمام (+1) أو للخلف (-1)، دون تجاوز الشهر الحالي */
  const shiftMonth = (delta: number) => {
    if (delta > 0 && isCurrentMonth) return;
    const next = new Date(month.year, month.index + delta, 1);
    setMonth({ year: next.getFullYear(), index: next.getMonth() });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D1117]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="التقويم الشهري لسجل الأيام"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl border border-neutral-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* العنوان وزر الإغلاق */}
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar size={18} className="text-[#E65300]" />
            <h2 className="font-display text-base font-bold text-[#0D1117]">
              تقويم الإنجاز الشهري
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-neutral-100 flex items-center justify-center text-neutral-500 cursor-pointer"
            aria-label="إغلاق التقويم"
          >
            <X size={18} />
          </button>
        </div>

        {/* التنقل بين الأشهر */}
        <div className="px-5 py-3.5 bg-[#F7F8FA] border-b border-neutral-200 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="w-9 h-9 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] flex items-center justify-center text-[#0D1117] cursor-pointer"
            aria-label="الشهر السابق"
          >
            <ChevronRight size={17} />
          </button>
          <div className="text-center">
            <div className="font-display text-sm font-bold text-[#0D1117]">
              {formatArabicMonthYear(month.year, month.index)}
            </div>
            {unloggedCount > 0 && (
              <div className="text-[11px] text-amber-700 font-medium mt-0.5 tabular-nums">
                {unloggedCount} يوم لم يُسجّل في هذا الشهر
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={isCurrentMonth}
            onClick={() => shiftMonth(1)}
            className="w-9 h-9 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[#0D1117] cursor-pointer"
            aria-label="الشهر التالي"
          >
            <ChevronLeft size={17} />
          </button>
        </div>

        <div className="p-4 sm:p-5">
          {/* أسماء أيام الأسبوع */}
          <div className="grid grid-cols-7 gap-1 mb-2 text-center text-[11px] font-semibold text-neutral-500">
            {ARABIC_DAYS_SHORT.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          {/* خلايا الأيام */}
          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((cell, i) => {
              if (!cell.iso) return <div key={`empty-${i}`} className="h-11" />;

              const iso = cell.iso;
              const isFuture = iso > todayISO;
              const isToday = iso === todayISO;
              const isLogged = loggedDateSet.has(iso);
              const isInActiveWeek = activeWeekDates.includes(iso);

              const colorClass = isFuture
                ? 'bg-neutral-50 text-neutral-300 border-transparent cursor-not-allowed'
                : isLogged
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:border-emerald-400 cursor-pointer'
                  : 'bg-amber-50/70 text-amber-950 border-amber-200 hover:border-[#E65300] cursor-pointer';

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={isFuture}
                  onClick={() => onSelectDay(iso)}
                  className={`h-11 rounded-xl flex flex-col items-center justify-center relative text-xs font-bold tabular-nums transition-all border ${colorClass} ${
                    isToday ? 'ring-2 ring-[#0D1117] ring-offset-1' : ''
                  } ${isInActiveWeek && !isToday ? 'outline outline-1 outline-[#E65300]/50' : ''}`}
                  title={
                    isFuture
                      ? 'يوم قادم'
                      : `${formatArabicDateFull(iso)} — ${isLogged ? 'تم التسجيل' : 'لم يُسجّل'}`
                  }
                >
                  <span>{cell.dayNumber}</span>
                  {!isFuture && (
                    <span
                      className={`text-[10px] leading-none mt-0.5 font-extrabold ${
                        isLogged ? 'text-emerald-700' : 'text-amber-600'
                      }`}
                    >
                      {isLogged ? '✓' : '!'}
                    </span>
                  )}
                  {!isFuture && !isLogged && <span className="sr-only">لم يُسجّل</span>}
                </button>
              );
            })}
          </div>

          {/* مفتاح الألوان */}
          <div className="mt-4 pt-3.5 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold flex items-center justify-center text-[10px]">
                  ✓
                </span>
                <span>مسجّل</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-md bg-amber-50 border border-amber-200 text-amber-600 font-extrabold flex items-center justify-center text-[10px]">
                  !
                </span>
                <span>لم يُسجّل</span>
              </span>
            </div>
            <span className="text-neutral-400">اضغط على أي يوم للانتقال لأسبوعه</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * شريط اختيار يوم التسجيل (الأحد إلى الأربعاء فقط دون أيام الراحة) بخانات متساوية كبيرة،
 * مع عرض حالة كل يوم نصيًا (فائت / ✓ / تعديل)، وتمييز اليوم المختار بالبرتقالي،
 * ودعم شريط التنقل المتسلسل عند فتح النافذة من «سجّلها (N)».
 */
import { ChevronLeft, Lock } from 'lucide-react';
import { DailyWirdEntry } from '../../types';
import { isAllowedWirdDay, StudentDateLockReason } from '../../utils/wirdDeadline';
import { getArabicDayName, getDayNumber, getTodayISO } from '../../utils/wirdFormat';

interface WirdDateStripProps {
  recentDates: string[];
  selectedDate: string;
  existingEntryForDate: (date: string) => DailyWirdEntry | undefined;
  isDateLocked?: (dateStr: string) => boolean;
  getDateLockReason?: (dateStr: string) => StudentDateLockReason;
  onSelectDate: (dateStr: string) => void;
  queuePosition?: {
    current: number;
    total: number;
    nextDate?: string;
    onGoNext?: () => void;
  } | null;
}

// شريط أيام الأسبوع داخل نافذة التسجيل لاختيار اليوم
export function WirdDateStrip({
  recentDates,
  selectedDate,
  existingEntryForDate,
  isDateLocked,
  getDateLockReason,
  onSelectDate,
  queuePosition,
}: WirdDateStripProps) {
  const todayISO = getTodayISO();

  // إظهار أيام التسجيل فقط (الأحد–الأربعاء) مع استبعاد أيام الراحة (الخميس–السبت)
  const recordableDates = recentDates.filter((dateStr) => isAllowedWirdDay(dateStr));

  // في حال فُتحت النافذة على يوم قديم خارج آخر 7 أيام نضمن وجوده في الشريط
  const visibleDates =
    selectedDate && isAllowedWirdDay(selectedDate) && !recordableDates.includes(selectedDate)
      ? [selectedDate, ...recordableDates.slice(-3)]
      : recordableDates;

  const gridColsClass =
    visibleDates.length <= 3
      ? 'grid-cols-3'
      : visibleDates.length === 4
        ? 'grid-cols-4'
        : 'grid-cols-5';

  return (
    <div className="space-y-2.5">
      {queuePosition && queuePosition.total > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#9a3412] tabular-nums">
            اليوم {queuePosition.current} من {queuePosition.total}
          </span>
          {queuePosition.nextDate && queuePosition.onGoNext && (
            <button
              type="button"
              onClick={queuePosition.onGoNext}
              className="min-h-[32px] px-2.5 rounded-lg bg-[#fff4ec] hover:bg-[#ffe8d6] text-[#9a3412] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>التالي: {getArabicDayName(queuePosition.nextDate)}</span>
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <div className={`grid ${gridColsClass} gap-2`}>
        {visibleDates.map((dateStr) => {
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === todayISO;
          const hasExisting = Boolean(existingEntryForDate(dateStr));
          const reason = getDateLockReason
            ? getDateLockReason(dateStr)
            : isDateLocked && isDateLocked(dateStr)
              ? 'deadline'
              : null;
          const locked = reason !== null;
          const isMissed = !hasExisting && !locked && dateStr < todayISO;

          const statusNode = locked ? (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-neutral-400">
              <Lock size={10} aria-hidden="true" />
              <span>مغلق</span>
            </span>
          ) : hasExisting ? (
            isSelected ? (
              <span className="text-[11px] font-bold text-[#c2410c]">تعديل</span>
            ) : (
              <span className="text-[11px] font-bold text-emerald-700">✓</span>
            )
          ) : isMissed ? (
            <span
              className={`text-[11px] font-bold ${
                isSelected ? 'text-[#c2410c]' : 'text-amber-800'
              }`}
            >
              فائت
            </span>
          ) : (
            <span
              className={`text-[11px] font-semibold ${
                isSelected ? 'text-[#c2410c]' : 'text-[#4b5563]'
              }`}
            >
              مفتوح
            </span>
          );

          return (
            <button
              key={dateStr}
              type="button"
              disabled={locked}
              title={locked ? 'انتهت مهلة التسجيل لهذا اليوم' : undefined}
              onClick={() => !locked && onSelectDate(dateStr)}
              className={`min-w-0 min-h-[68px] py-2 px-1.5 rounded-2xl flex flex-col items-center justify-center transition-all border ${
                locked
                  ? 'bg-neutral-100 text-neutral-400 border-neutral-200/70 cursor-not-allowed opacity-70'
                  : isSelected
                    ? 'bg-[#fff4ec] text-[#9a3412] border-2 border-[#E65300] cursor-pointer'
                    : hasExisting
                      ? 'bg-emerald-50/70 text-[#0D1117] border-emerald-200 hover:border-emerald-400 cursor-pointer'
                      : isMissed
                        ? 'bg-amber-50/80 text-[#0D1117] border-amber-200/90 hover:border-amber-400 cursor-pointer'
                        : 'bg-[#F7F8FA] text-[#0D1117] border-neutral-200/90 hover:border-neutral-300 cursor-pointer'
              }`}
            >
              <span
                className={`text-[11px] font-semibold leading-tight truncate max-w-full ${
                  locked ? 'text-neutral-400' : isSelected ? 'text-[#c2410c]' : 'text-[#4b5563]'
                }`}
              >
                {isToday ? 'اليوم' : getArabicDayName(dateStr)}
              </span>
              <span
                className={`text-base font-extrabold tabular-nums leading-tight mt-0.5 ${
                  locked ? 'text-neutral-400' : isSelected ? 'text-[#9a3412]' : 'text-[#0D1117]'
                }`}
              >
                {getDayNumber(dateStr)}
              </span>
              <span className="mt-1 leading-none flex items-center justify-center">
                {statusNode}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

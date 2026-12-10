/**
 * قسم «آخر 7 أيام» للطالب مع إحصائية الأيام المسجلة والسلسلة المتواصلة،
 * وتمييز اليوم الحالي بحد برتقالي فقط دون تعبئة، وعرض «فائت» بالأصفر للأيام الفائتة القابلة للتسجيل.
 */
import { Check, Edit3 } from 'lucide-react';
import { DailyWirdEntry } from '../../types';
import { isAllowedWirdDay, StudentDateLockReason } from '../../utils/wirdDeadline';
import {
  formatArabicDateFull,
  formatPages,
  formatWirdCategoryRange,
  getArabicDayShort,
  getDayNumber,
} from '../../utils/wirdFormat';
import { getEntryTotalPages } from '../../utils/wirdStats';

interface StudentRecentDaysCardProps {
  todayISO: string;
  last7Dates: string[];
  selectedDay: string;
  selectedDayEntry?: DailyWirdEntry;
  daysLogged: number;
  streakDays: number;
  getEntryForDate: (dateStr: string) => DailyWirdEntry | undefined;
  getDateLockReason?: (dateStr: string) => StudentDateLockReason;
  onSelectDay: (dateStr: string) => void;
  onShowAllHistory: () => void;
  onOpenRecordModal: (dateStr?: string) => void;
}

// بطاقة أيام الأسبوع الحالي في الصفحة الرئيسية للطالب
export function StudentRecentDaysCard({
  todayISO,
  last7Dates,
  selectedDay,
  selectedDayEntry,
  daysLogged,
  streakDays,
  getEntryForDate,
  getDateLockReason,
  onSelectDay,
  onShowAllHistory,
  onOpenRecordModal,
}: StudentRecentDaysCardProps) {
  const selectedLockReason = getDateLockReason
    ? getDateLockReason(selectedDay)
    : !isAllowedWirdDay(selectedDay)
      ? 'non-wird-day'
      : null;

  const hasSelectedEntry = Boolean(selectedDayEntry && getEntryTotalPages(selectedDayEntry) > 0);

  const categoryRows =
    hasSelectedEntry && selectedDayEntry
      ? [
          { label: 'الحفظ', item: selectedDayEntry.hifz },
          { label: 'الضبط', item: selectedDayEntry.dabt },
          { label: 'المراجعة الكبرى', item: selectedDayEntry.majorReview },
          { label: 'المراجعة الصغرى', item: selectedDayEntry.minorReview },
        ]
      : [];

  return (
    <section
      aria-label="آخر 7 أيام"
      className="bg-white border border-neutral-200/90 rounded-3xl p-5 sm:p-6 space-y-4"
    >
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#0D1117]">آخر 7 أيام</h2>
          <button
            type="button"
            onClick={onShowAllHistory}
            className="text-xs font-semibold text-[#c2410c] hover:underline cursor-pointer"
          >
            عرض الكل
          </button>
        </div>
        <p className="text-xs text-[#4b5563] tabular-nums flex flex-wrap items-center gap-1">
          <span>{daysLogged} أيام مسجلة</span>
          <span aria-hidden="true">·</span>
          <span>سلسلة متواصلة: {streakDays} يوم</span>
          {streakDays >= 3 && <span className="font-bold text-[#c2410c]">· 🔥 استمر!</span>}
        </p>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {last7Dates.map((dateStr) => {
          const isToday = dateStr === todayISO;
          const isSelected = dateStr === selectedDay;
          const isRestDay = !isAllowedWirdDay(dateStr);
          const entry = getEntryForDate(dateStr);
          const isDone = Boolean(entry && getEntryTotalPages(entry) > 0);
          const lockReason = getDateLockReason
            ? getDateLockReason(dateStr)
            : isRestDay
              ? 'non-wird-day'
              : null;
          const isMissedRecordable = !isDone && lockReason === null && dateStr < todayISO;
          const isTodayOpen = !isDone && lockReason === null && isToday;
          const isInteractive = isDone || isMissedRecordable || isTodayOpen;

          const handleDayClick = () => {
            if (isMissedRecordable || isTodayOpen) {
              onSelectDay(dateStr);
              onOpenRecordModal(dateStr);
              return;
            }
            if (isDone) {
              onSelectDay(dateStr);
            }
          };

          const cellSurfaceClass = isToday
            ? `bg-white text-[#0D1117] border-2 border-[#12161f] ${
                isInteractive ? 'cursor-pointer' : 'cursor-default'
              }`
            : isDone && isSelected
              ? 'bg-emerald-50/90 text-[#0D1117] border-2 border-emerald-700 cursor-pointer'
              : isDone
                ? 'bg-emerald-50/70 text-[#0D1117] border border-emerald-200 hover:border-emerald-400 cursor-pointer'
                : isMissedRecordable
                  ? 'bg-amber-50/95 text-amber-950 border border-amber-300 hover:border-amber-500 cursor-pointer'
                  : 'bg-neutral-50 text-neutral-500 border border-neutral-200/70 cursor-default';

          return (
            <button
              key={dateStr}
              type="button"
              disabled={!isInteractive}
              onClick={handleDayClick}
              title={
                isMissedRecordable
                  ? `${formatArabicDateFull(dateStr)} — يوم فائت، اضغط للتسجيل`
                  : isRestDay
                    ? `${formatArabicDateFull(dateStr)} — يوم راحة`
                    : formatArabicDateFull(dateStr)
              }
              className={`min-w-0 min-h-[62px] py-2 px-1 rounded-xl flex flex-col items-center justify-center transition-colors ${cellSurfaceClass}`}
            >
              <span
                className={`text-[10px] ${
                  isToday
                    ? 'text-[#12161f] font-bold'
                    : isMissedRecordable
                      ? 'text-amber-900 font-medium'
                      : isDone
                        ? 'text-neutral-600 font-medium'
                        : 'text-neutral-500'
                }`}
              >
                {isToday ? 'اليوم' : getArabicDayShort(dateStr)}
              </span>
              <span className="text-sm font-bold tabular-nums mt-0.5 text-[#0D1117]">
                {getDayNumber(dateStr)}
              </span>
              <span className="mt-1 text-[10px] font-bold leading-none flex items-center justify-center">
                {isDone ? (
                  <span className="text-emerald-700">✓</span>
                ) : isMissedRecordable ? (
                  <span className="text-amber-800">فائت</span>
                ) : isRestDay ? (
                  <span className="text-[#4b5563] font-medium">راحة</span>
                ) : isTodayOpen ? (
                  <span className="text-[#12161f]">+</span>
                ) : (
                  <span className="text-neutral-400 font-normal">—</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {hasSelectedEntry && selectedDayEntry && (
        <div className="pt-4 border-t border-neutral-100">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div>
              <div className="text-sm font-bold text-[#0D1117]">
                {formatArabicDateFull(selectedDay)}
              </div>
              <div className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                إجمالي المنجز: {formatPages(getEntryTotalPages(selectedDayEntry))} صفحة
              </div>
            </div>
            {selectedLockReason === null && (
              <button
                type="button"
                onClick={() => onOpenRecordModal(selectedDay)}
                className="min-h-[36px] px-3 rounded-xl border border-neutral-200 hover:border-[#E65300] hover:text-[#E65300] text-xs font-semibold text-[#0D1117] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              >
                <Edit3 size={13} />
                <span>تعديل</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-neutral-100">
            {categoryRows.map((row) => (
              <div key={row.label} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                      row.item.completed
                        ? 'bg-emerald-700 text-white'
                        : 'bg-neutral-100 text-neutral-400'
                    }`}
                  >
                    {row.item.completed ? (
                      <Check size={12} strokeWidth={2.75} />
                    ) : (
                      <span className="text-[10px]">—</span>
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-medium text-[#0D1117]">{row.label}</div>
                    {formatWirdCategoryRange(row.item) && (
                      <div className="text-xs text-emerald-800 font-medium truncate">
                        {formatWirdCategoryRange(row.item)}
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold tabular-nums shrink-0 ${
                    row.item.completed ? 'text-[#0D1117]' : 'text-neutral-400'
                  }`}
                >
                  {row.item.completed ? `${formatPages(row.item.pages)} صفحة` : 'غير مسجل'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

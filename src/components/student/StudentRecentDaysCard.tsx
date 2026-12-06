/**
 * بطاقة «متابعة الأيام الأخيرة» في الصفحة الرئيسية للطالب:
 *  - شريط آخر 7 أيام (✓ لليوم المسجّل) — النقر على يوم يجعله «اليوم المحدد».
 *  - تفاصيل اليوم المحدد: كل خانة من الخانات الأربع مع نطاقها وعدد صفحاتها.
 */
import { Check } from 'lucide-react';
import { DailyWirdEntry, WIRD_CATEGORIES } from '../../types';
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
  getEntryForDate: (dateStr: string) => DailyWirdEntry | undefined;
  onSelectDay: (dateStr: string) => void;
  onShowAllHistory: () => void;
  onOpenRecordModal: (dateStr: string) => void;
}

export function StudentRecentDaysCard({
  todayISO,
  last7Dates,
  selectedDay,
  getEntryForDate,
  onSelectDay,
  onShowAllHistory,
  onOpenRecordModal,
}: StudentRecentDaysCardProps) {
  const selectedDayEntry = getEntryForDate(selectedDay);

  return (
    <div className="lg:col-span-5 space-y-4">
      <section className="bg-white border border-neutral-200/90 rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#0D1117]">متابعة الأيام الأخيرة</h2>
          <button
            type="button"
            onClick={onShowAllHistory}
            className="text-xs font-medium text-[#E65300] hover:underline cursor-pointer"
          >
            عرض الكل
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {/* شريط آخر 7 أيام */}
          {last7Dates.map((dateStr) => {
            const isSelected = dateStr === selectedDay;
            const entry = getEntryForDate(dateStr);
            const isDone = Boolean(entry); // getEntryForDate يُرجع الأيام المسجّلة فقط
            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => onSelectDay(dateStr)}
                className={`min-h-[60px] py-2 px-1 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-[#0D1117] text-white border-[#0D1117]'
                    : 'bg-[#F7F8FA] text-[#0D1117] border-neutral-200/80 hover:border-neutral-300'
                }`}
              >
                <span
                  className={`text-[10px] ${isSelected ? 'text-neutral-300' : 'text-neutral-500'}`}
                >
                  {dateStr === todayISO ? 'اليوم' : getArabicDayShort(dateStr)}
                </span>
                <span className="text-sm font-bold tabular-nums mt-0.5">
                  {getDayNumber(dateStr)}
                </span>
                <span
                  className={`mt-1 text-[10px] font-bold leading-none ${
                    isDone
                      ? isSelected
                        ? 'text-[#FF8C52]'
                        : 'text-emerald-700'
                      : isSelected
                        ? 'text-neutral-500'
                        : 'text-neutral-300'
                  }`}
                >
                  {isDone ? '✓' : '—'}
                </span>
              </button>
            );
          })}
        </div>

        {/* رأس اليوم المحدد: التاريخ والإجمالي وزر التسجيل/التعديل */}
        <div className="pt-4 border-t border-neutral-100">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-sm font-bold text-[#0D1117]">
                {formatArabicDateFull(selectedDay)}
              </div>
              <div className="text-xs text-neutral-500 mt-0.5">
                {selectedDayEntry
                  ? `إجمالي المنجز: ${formatPages(getEntryTotalPages(selectedDayEntry))} صفحة`
                  : 'لا يوجد تسجيل لهذا اليوم'}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenRecordModal(selectedDay)}
                className="min-h-[38px] px-3 rounded-xl border border-neutral-200 hover:border-[#E65300] hover:text-[#E65300] text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer whitespace-nowrap"
              >
                {selectedDayEntry ? 'تعديل اليوم' : 'تسجيل هذا اليوم'}
              </button>
            </div>
          </div>

          {/* تفاصيل الخانات الأربع لليوم المحدد، أو رسالة «لا يوجد تسجيل» */}
          {selectedDayEntry ? (
            <div className="divide-y divide-neutral-100">
              {WIRD_CATEGORIES.map(({ key, name }) => {
                const item = selectedDayEntry[key];
                return (
                  <div key={key} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          item.completed
                            ? 'bg-emerald-700 text-white'
                            : 'bg-neutral-100 text-neutral-400'
                        }`}
                      >
                        {item.completed ? (
                          <Check size={13} strokeWidth={2.75} />
                        ) : (
                          <span className="text-[11px]">—</span>
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0D1117]">{name}</div>
                        {formatWirdCategoryRange(item) && (
                          <div className="text-xs text-emerald-800 font-medium truncate">
                            {formatWirdCategoryRange(item)}
                          </div>
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold tabular-nums shrink-0 ${
                        item.completed ? 'text-[#0D1117]' : 'text-neutral-400'
                      }`}
                    >
                      {item.completed ? `${formatPages(item.pages)} صفحة` : 'غير مسجل'}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-6 text-center rounded-2xl bg-[#F7F8FA] border border-dashed border-neutral-300 px-4">
              <p className="text-sm font-medium text-neutral-700">لم يتم تسجيل ورد في هذا اليوم</p>
              <p className="text-xs text-neutral-500 mt-1">
                يمكنك النقر على زر «تسجيل هذا اليوم» لإضافة إنجازك.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

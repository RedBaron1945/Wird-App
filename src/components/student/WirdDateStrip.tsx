/**
 * شريط اختيار اليوم داخل نافذة تسجيل الورد: يمكن التسجيل لليوم أو لأي يوم من الأيام الستة السابقة.
 * علامة ✓ تعني أن لهذا اليوم تسجيلًا سابقًا (سيُفتح للتعديل).
 */
import { Calendar } from 'lucide-react';
import { DailyWirdEntry } from '../../types';
import {
  formatArabicDateFull,
  getArabicDayShort,
  getDayNumber,
  getTodayISO,
} from '../../utils/wirdFormat';

interface WirdDateStripProps {
  recentDates: string[];
  selectedDate: string;
  existingEntryForDate: (date: string) => DailyWirdEntry | undefined;
  onSelectDate: (dateStr: string) => void;
}

export function WirdDateStrip({
  recentDates,
  selectedDate,
  existingEntryForDate,
  onSelectDate,
}: WirdDateStripProps) {
  const todayISO = getTodayISO();

  return (
    <div>
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-xs font-medium text-neutral-600 flex items-center gap-1.5">
          <Calendar size={14} className="text-[#E65300]" />
          <span>اليوم المحدد</span>
        </span>
        <span className="text-xs font-semibold text-[#0D1117]">
          {formatArabicDateFull(selectedDate)}
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {/* زر لكل يوم: اسم اليوم ورقمه، و✓ إن كان مسجّلًا */}
        {recentDates.map((dateStr) => {
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === todayISO;
          // هل يوجد تسجيل سابق لهذا اليوم؟
          const hasExisting = Boolean(existingEntryForDate(dateStr));
          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(dateStr)}
              className={`min-h-[54px] py-2 px-1 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer border ${
                isSelected
                  ? 'bg-[#0D1117] text-white border-[#0D1117]'
                  : 'bg-[#F7F8FA] text-[#0D1117] border-neutral-200/80 hover:border-neutral-300'
              }`}
            >
              <span
                className={`text-[10px] font-medium ${
                  isSelected ? 'text-neutral-300' : 'text-neutral-500'
                }`}
              >
                {isToday ? 'اليوم' : getArabicDayShort(dateStr)}
              </span>
              <span className="text-sm font-bold tabular-nums mt-0.5">{getDayNumber(dateStr)}</span>
              {hasExisting && (
                <span
                  className={`text-[9px] leading-none mt-0.5 ${
                    isSelected ? 'text-[#FF8C52]' : 'text-emerald-700'
                  }`}
                >
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * شريط التنقل بين الأسابيع وملخص الأسبوع مع شريط التقدم داخل صفحة «سجل أيامي».
 */
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatArabicDays, formatPages } from '../../utils/wirdFormat';
import { WeekHistoryGroup } from '../../utils/wirdStats';

interface StudentWeekNavigatorProps {
  activeWeek: WeekHistoryGroup;
  weekOffset: number;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
  onResetCurrentWeek: () => void;
}

// أزرار التنقل بين الأسابيع (السابق/التالي) مع عرض نطاق الأسبوع
export function StudentWeekNavigator({
  activeWeek,
  weekOffset,
  onPreviousWeek,
  onNextWeek,
  onResetCurrentWeek,
}: StudentWeekNavigatorProps) {
  const available = activeWeek.availableDaysCount;
  const logged = Math.min(activeWeek.loggedDaysCount, available || activeWeek.loggedDaysCount);
  const progressPercent = available > 0 ? Math.min(100, Math.round((logged / available) * 100)) : 0;
  const isCurrentWeek = weekOffset === 0;
  const hasLoggedPages = activeWeek.totalPages > 0;

  return (
    <div className="px-4 sm:px-6 py-4 bg-[#F7F8FA] border-b border-neutral-200 space-y-3">
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <button
          type="button"
          onClick={onPreviousWeek}
          className="min-h-[40px] min-w-[40px] px-3 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] text-xs font-semibold text-[#0D1117] flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0"
          aria-label="الأسبوع السابق"
        >
          <ChevronRight size={16} />
          <span className="hidden sm:inline">الأسبوع السابق</span>
        </button>

        <div className="text-center min-w-0">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#0D1117]">
              {activeWeek.title}
            </h2>
            {!isCurrentWeek && (
              <button
                type="button"
                onClick={onResetCurrentWeek}
                className="text-[11px] font-semibold text-[#E65300] hover:underline cursor-pointer"
              >
                العودة للحالي
              </button>
            )}
          </div>
          <div className="text-xs text-neutral-500 tabular-nums mt-0.5">
            {activeWeek.rangeLabel}
          </div>
        </div>

        <button
          type="button"
          disabled={isCurrentWeek}
          aria-disabled={isCurrentWeek}
          onClick={onNextWeek}
          className={`min-h-[40px] min-w-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 transition-colors shrink-0 ${
            isCurrentWeek
              ? 'bg-neutral-100 border-neutral-200/80 text-neutral-300 cursor-not-allowed'
              : 'bg-white border-neutral-200 hover:border-[#0D1117] text-[#0D1117] cursor-pointer'
          }`}
          aria-label="الأسبوع التالي"
        >
          <span className="hidden sm:inline">الأسبوع التالي</span>
          <ChevronLeft size={16} />
        </button>
      </div>

      <div className="pt-2.5 border-t border-neutral-200/80 space-y-2 text-xs text-neutral-600 tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <span>
            المسجل:{' '}
            <strong className="text-[#0D1117]">
              {activeWeek.loggedDaysCount} من {formatArabicDays(available, 'gen')}
            </strong>
          </span>
          {available > 0 && activeWeek.loggedDaysCount >= available && (
            <span className="text-emerald-700 font-semibold">مكتمل ✓</span>
          )}
        </div>

        <div
          className="h-2 w-full rounded-full bg-neutral-200/90 overflow-hidden"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="نسبة أيام الأسبوع المسجلة"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              progressPercent >= 100 ? 'bg-emerald-600' : 'bg-[#E65300]'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {hasLoggedPages && (
          <div className="text-neutral-700">
            حفظ {formatPages(activeWeek.hifzPages)} · مراجعة {formatPages(activeWeek.reviewPages)} ·{' '}
            <strong className="text-[#0D1117]">
              الإجمالي {formatPages(activeWeek.totalPages)} صفحة
            </strong>
          </div>
        )}
      </div>
    </div>
  );
}

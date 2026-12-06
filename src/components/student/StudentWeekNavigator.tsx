/**
 * شريط التنقل بين الأسابيع (السابق / التالي / العودة للحالي) مع ملخص الأسبوع المعروض:
 * عدد الأيام المسجلة وصفحات الحفظ والمراجعة.
 */
import { AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatPages } from '../../utils/wirdFormat';
import { WeekHistoryGroup } from '../../utils/wirdStats';

interface StudentWeekNavigatorProps {
  activeWeek: WeekHistoryGroup;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
  onResetCurrentWeek: () => void;
}

export function StudentWeekNavigator({
  activeWeek,
  onPreviousWeek,
  onNextWeek,
  onResetCurrentWeek,
}: StudentWeekNavigatorProps) {
  // في الأسبوع الحالي نعطّل زر «التالي» ونخفي زر «العودة للحالي»
  const isCurrentWeek = activeWeek.weekOffset === 0;
  return (
    <div className="px-4 sm:px-6 py-4 bg-[#F7F8FA] border-b border-neutral-200 space-y-3">
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        {/* زر الأسبوع السابق (السهم لليمين لأن اتجاه الصفحة عربي) */}
        <button
          type="button"
          onClick={onPreviousWeek}
          className="min-h-[40px] px-3 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] text-xs font-semibold text-[#0D1117] flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          aria-label="الأسبوع السابق"
        >
          <ChevronRight size={16} />
          <span className="hidden sm:inline">الأسبوع السابق</span>
        </button>

        {/* عنوان الأسبوع ومدى تاريخه */}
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

        {/* زر الأسبوع التالي */}
        <button
          type="button"
          disabled={isCurrentWeek}
          onClick={onNextWeek}
          className="min-h-[40px] px-3 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] disabled:opacity-40 disabled:hover:border-neutral-200 disabled:cursor-not-allowed text-xs font-semibold text-[#0D1117] flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          aria-label="الأسبوع التالي"
        >
          <span className="hidden sm:inline">الأسبوع التالي</span>
          <ChevronLeft size={16} />
        </button>
      </div>

      {/* ملخص الأسبوع: الأيام المسجلة ومجموع الصفحات */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-neutral-200/80 text-xs text-neutral-600 tabular-nums">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            المسجل:{' '}
            <strong className="text-[#0D1117]">
              {activeWeek.loggedDaysCount} من {activeWeek.dates.length} أيام
            </strong>
          </span>
          {activeWeek.unloggedDaysCount > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
              <AlertCircle size={13} />
              <span>{activeWeek.unloggedDaysCount} لم يُسجّل</span>
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>حفظ {formatPages(activeWeek.hifzPages)} ص</span>
          <span aria-hidden="true">·</span>
          <span>مراجعة {formatPages(activeWeek.reviewPages)} ص</span>
          <span aria-hidden="true">·</span>
          <span className="font-bold text-[#0D1117]">
            الإجمالي {formatPages(activeWeek.totalPages)} صفحة
          </span>
        </div>
      </div>
    </div>
  );
}

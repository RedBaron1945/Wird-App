/**
 * الشريط السفلي لاختيار المصحف: يعرض النطاق المختار وعدد صفحاته المحسوب،
 * مع زر «اعتماد» (يحفظ في المسودة) وزر «حذف» (يلغي الخانة).
 */
import { Check, Loader2 } from 'lucide-react';
import { MushafRangeCalculation } from '../../services/quranApi';
import { formatPages } from '../../utils/wirdFormat';

interface MushafRangeSummaryBarProps {
  categoryLabel: string;
  calculating: boolean;
  calculation: MushafRangeCalculation | null;
  hasExistingValue: boolean;
  onConfirm: (result: MushafRangeCalculation) => void;
  onClear?: () => void;
}

export function MushafRangeSummaryBar({
  categoryLabel,
  calculating,
  calculation,
  hasExistingValue,
  onConfirm,
  onClear,
}: MushafRangeSummaryBarProps) {
  return (
    <div className="p-4 rounded-2xl bg-[#F7F8FA] border border-neutral-200 space-y-3">
      {/* ثلاث حالات: جارٍ الحساب ← النتيجة مع الأزرار ← تعليمات الاختيار */}
      {calculating ? (
        <div className="flex items-center justify-center gap-2 py-2 text-xs text-neutral-600">
          <Loader2 size={15} className="animate-spin text-[#E65300]" />
          <span>جارٍ احتساب عدد الصفحات...</span>
        </div>
      ) : calculation ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm font-medium text-neutral-700">
              {calculation.formattedSummary}
            </div>
            <span className="font-display text-base font-bold text-[#E65300] tabular-nums">
              {formatPages(calculation.pages)} صفحة
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onConfirm(calculation)}
              className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#0D1117] hover:bg-[#1F2733] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Check size={17} />
              <span>
                اعتماد {categoryLabel} ({formatPages(calculation.pages)} صفحة)
              </span>
            </button>

            {/* زر الحذف يظهر فقط إن كانت للخانة قيمة محفوظة */}
            {hasExistingValue && onClear && (
              <button
                type="button"
                onClick={onClear}
                className="min-h-[46px] px-3.5 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                حذف
              </button>
            )}
          </div>
        </>
      ) : (
        <p className="text-xs text-neutral-500 text-center py-1">
          انقر على <strong>آية البداية</strong> ثم <strong>آية النهاية</strong> في المصحف أعلاه ليتم
          احتساب عدد الصفحات تلقائيًا.
        </p>
      )}
    </div>
  );
}

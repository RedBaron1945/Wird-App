/**
 * خلية عرض موحّدة لفئة الورد داخل جداول الطالب والمشرف (السورة والآيات ثم عدد الصفحات).
 */
import { WirdCategoryItem } from '../../types';
import { formatPages, formatWirdCategoryRange } from '../../utils/wirdFormat';

/** يعرض نطاق الآيات (إن وُجد) وتحته عدد الصفحات */
export function WirdCategoryCell({ item }: { item?: WirdCategoryItem }) {
  // خانة غير مكتملة ← نعرض شرطة «—» فقط
  if (!item || !item.completed || item.pages <= 0) {
    return <span className="text-neutral-400">—</span>;
  }

  const rangeText = formatWirdCategoryRange(item);

  return (
    <div className="space-y-0.5">
      {rangeText && (
        <div className="text-xs font-semibold text-[#0D1117] leading-snug">{rangeText}</div>
      )}
      <div className="text-xs font-semibold text-emerald-800 tabular-nums">
        {formatPages(item.pages)} صفحة
      </div>
    </div>
  );
}

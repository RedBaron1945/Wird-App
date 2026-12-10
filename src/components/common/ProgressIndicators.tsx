/**
 * شريط التقدّم الأفقي المشترك لنسب الإنجاز (عرض الجزء الملوّن = النسبة المئوية).
 */

// شريط تقدّم أفقي بسيط (النسبة من 0 إلى 100)
export function ProgressBar({
  percent,
  trackClassName = 'h-2 rounded-full bg-neutral-100 overflow-hidden',
  fillClassName = 'bg-[#E65300]',
}: {
  percent: number;
  trackClassName?: string;
  fillClassName?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div className={trackClassName}>
      <div
        className={`h-full rounded-full transition-all duration-300 ${fillClassName}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

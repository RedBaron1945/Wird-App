/**
 * مؤشرات التقدّم المرئية المشتركة لنسب الإنجاز:
 *  - ProgressRing: حلقة دائرية SVG (تُرسم بتقنية strokeDashoffset).
 *  - ProgressBar: شريط أفقي عرضه = النسبة المئوية.
 */

export function ProgressRing({ percent, color }: { percent: number; color: string }) {
  // نرسم دائرتين: رمادية كاملة كخلفية، وملوّنة يُخفى منها الجزء غير المنجز
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percent));
  // الجزء المخفي من محيط الدائرة = الجزء غير المنجز
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r={radius} fill="none" stroke="#ECEEF1" strokeWidth="4" />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-300"
        />
      </svg>
      <span className="absolute text-[11px] font-bold tabular-nums text-[#0D1117]">{percent}%</span>
    </div>
  );
}

/** شريط تقدّم أفقي؛ trackClassName يسمح بتغيير شكل الخلفية */
export function ProgressBar({
  percent,
  trackClassName = 'h-2 rounded-full bg-neutral-100 overflow-hidden',
}: {
  percent: number;
  trackClassName?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div className={trackClassName}>
      <div
        className="h-full rounded-full bg-[#E65300] transition-all duration-300"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

/**
 * مكونات ودوال تنسيق النسب المئوية وألوان الإنجاز (رمادي للصفر، برتقالي حتى 99%، أخضر عند 100% فأكثر)
 * مع ضبط اتجاه علامة % بشكل سليم داخل النصوص العربية (RTL).
 */

export function PercentValue({ value, className = '' }: { value: number; className?: string }) {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return (
    <bdi dir="ltr" className={`tabular-nums inline-block ${className}`}>
      {safe}%
    </bdi>
  );
}

export interface AchievementTone {
  text: string;
  bar: string;
  badgeBg: string;
}

/**
 * ألوان الإنجاز الموحّدة: رمادي للصفر، برتقالي حتى 99%، أخضر عند 100% فأكثر.
 */
export function getAchievementTone(percent: number): AchievementTone {
  if (percent <= 0) {
    return {
      text: 'text-neutral-400',
      bar: 'bg-neutral-300',
      badgeBg: 'bg-neutral-100 text-neutral-500',
    };
  }
  if (percent < 100) {
    return {
      text: 'text-[#E65300]',
      bar: 'bg-[#E65300]',
      badgeBg: 'bg-[#FFF3EC] text-[#E65300]',
    };
  }
  return {
    text: 'text-emerald-700',
    bar: 'bg-emerald-600',
    badgeBg: 'bg-emerald-50 text-emerald-700',
  };
}

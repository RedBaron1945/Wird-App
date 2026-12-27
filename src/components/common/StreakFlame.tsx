/**
 * مكوّن الشعلة SVG المرسومة يدويًا بطبقتين (خارجية وداخلية) وتدرّج لوني حسب مستوى الالتزام.
 * يدعم الأحجام sm (16px) وmd (24px) وlg (64px) مع وهج سماوي للنار السوداء ولمعة متحركة للذهبية.
 */
import { useId } from 'react';
import { getStreakLevel, getStreakLevelById, StreakLevelId } from '../../utils/streakLevels';

export type StreakFlameSize = 'sm' | 'md' | 'lg';

interface StreakFlameProps {
  level?: StreakLevelId;
  days?: number;
  size?: StreakFlameSize;
  animated?: boolean;
  className?: string;
}

const SIZE_PX: Record<StreakFlameSize, number> = {
  sm: 16,
  md: 24,
  lg: 64,
};

const OUTER_FLAME_PATH =
  'M12.2 1.6C12.2 1.6 18 6.4 18.8 12.2C19.3 15.9 17.6 19.8 14.8 21.4C13.9 21.9 13 22.2 12 22.2C8 22.2 5 19 5 14.8C5 11.6 6.8 9 8.4 7.4C8.2 9.2 8.9 10.5 9.8 11C9.5 7.9 10.6 4.3 12.2 1.6Z';

const INNER_FLAME_PATH =
  'M12.1 10.2C12.1 10.2 15.3 12.9 15.6 16.1C15.8 18.5 14.2 20.5 12 20.5C9.8 20.5 8.4 18.7 8.4 16.4C8.4 14.5 9.5 13 10.5 12.2C10.4 13.1 10.9 13.9 11.4 14.1C11.2 12.7 11.5 11.3 12.1 10.2Z';

function buildGradientStops(colors: readonly string[]) {
  if (colors.length === 2) {
    return [
      { offset: '0%', color: colors[0] },
      { offset: '100%', color: colors[1] },
    ];
  }
  return [
    { offset: '0%', color: colors[0] },
    { offset: '52%', color: colors[1] },
    { offset: '100%', color: colors[2] },
  ];
}

export function StreakFlame({
  level,
  days,
  size = 'sm',
  animated = true,
  className = '',
}: StreakFlameProps) {
  const uid = useId().replace(/:/g, '');
  const resolvedLevel = level
    ? getStreakLevelById(level)
    : (getStreakLevel(days ?? 1) ?? getStreakLevelById('spark'));

  const px = SIZE_PX[size];
  const outerGradId = `streak-outer-${uid}`;
  const innerGradId = `streak-inner-${uid}`;
  const shimmerGradId = `streak-shimmer-${uid}`;
  const clipId = `streak-clip-${uid}`;

  const outerStops = buildGradientStops(resolvedLevel.colors);
  const innerStops = buildGradientStops(resolvedLevel.innerColors);
  const isDark = resolvedLevel.id === 'dark';
  const isGold = resolvedLevel.id === 'gold';

  // وهج سماوي خاص بمستوى النار السوداء
  const darkDropShadow =
    size === 'lg'
      ? 'drop-shadow(0 0 10px rgba(56, 189, 248, 0.78)) drop-shadow(0 0 3px rgba(56, 189, 248, 0.9))'
      : size === 'md'
        ? 'drop-shadow(0 0 5px rgba(56, 189, 248, 0.75))'
        : 'drop-shadow(0 0 3px rgba(56, 189, 248, 0.78))';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 leading-none ${
        animated ? 'animate-wird-flame' : ''
      } ${className}`}
      style={{
        width: px,
        height: px,
        ...(isDark ? { filter: darkDropShadow } : {}),
      }}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full overflow-visible"
      >
        <defs>
          {/* تدرّج الطبقة الخارجية من الأسفل للأعلى */}
          <linearGradient id={outerGradId} x1="0" y1="1" x2="0" y2="0">
            {outerStops.map((stop) => (
              <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
            ))}
          </linearGradient>

          {/* تدرّج الطبقة الداخلية من الأسفل للأعلى */}
          <linearGradient id={innerGradId} x1="0" y1="1" x2="0" y2="0">
            {innerStops.map((stop) => (
              <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
            ))}
          </linearGradient>

          {isGold && (
            <>
              <clipPath id={clipId}>
                <path d={OUTER_FLAME_PATH} />
              </clipPath>
              <linearGradient id={shimmerGradId} x1="0" y1="0" x2="1" y2="0.4">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="50%" stopColor="#fffbeb" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
            </>
          )}
        </defs>

        {/* الطبقة الخارجية للشعلة */}
        <path
          d={OUTER_FLAME_PATH}
          fill={`url(#${outerGradId})`}
          stroke={isDark ? '#38bdf8' : undefined}
          strokeWidth={isDark ? (size === 'sm' ? 0.9 : 0.7) : undefined}
          strokeOpacity={isDark ? 0.9 : undefined}
        />

        {/* الطبقة الداخلية المضيئة */}
        <path d={INNER_FLAME_PATH} fill={`url(#${innerGradId})`} opacity={isDark ? 0.85 : 0.92} />

        {/* لمعة متحركة تمر على الشعلة الذهبية كل 3 ثوانٍ */}
        {isGold && (
          <g clipPath={`url(#${clipId})`}>
            <rect
              x="-14"
              y="0"
              width="12"
              height="24"
              fill={`url(#${shimmerGradId})`}
              className="wird-flame-gold-shimmer"
            />
          </g>
        )}
      </svg>
    </span>
  );
}

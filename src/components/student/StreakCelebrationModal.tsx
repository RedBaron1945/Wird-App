/**
 * نافذة الاحتفال بالانتقال إلى مستوى شعلة جديد (تُعرض مرة واحدة لكل مستوى عبر createPortal).
 * تعتمد قصاصات ملونة خفيفة بـ CSS فقط وتتوقف الحركة تلقائيًا مع prefers-reduced-motion.
 */
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { getDailyStreakPhrase, StreakLevel } from '../../utils/streakLevels';
import { StreakFlame } from '../common/StreakFlame';

interface StreakCelebrationModalProps {
  isOpen: boolean;
  level: StreakLevel | null;
  streakDays: number;
  todayISO: string;
  onClose: () => void;
}

interface ConfettiSpec {
  left: string;
  delay: string;
  dur: string;
  drift: string;
  rot: string;
  size: number;
  round: boolean;
}

const CONFETTI_SPECS: readonly ConfettiSpec[] = [
  { left: '8%', delay: '0s', dur: '2.6s', drift: '14px', rot: '220deg', size: 7, round: false },
  {
    left: '16%',
    delay: '0.35s',
    dur: '3.0s',
    drift: '-16px',
    rot: '-260deg',
    size: 6,
    round: true,
  },
  { left: '24%', delay: '0.15s', dur: '2.5s', drift: '18px', rot: '290deg', size: 8, round: false },
  { left: '33%', delay: '0.6s', dur: '2.9s', drift: '-12px', rot: '-200deg', size: 6, round: true },
  { left: '42%', delay: '0.25s', dur: '2.7s', drift: '10px', rot: '240deg', size: 7, round: false },
  {
    left: '52%',
    delay: '0.45s',
    dur: '3.1s',
    drift: '-14px',
    rot: '-280deg',
    size: 6,
    round: true,
  },
  { left: '61%', delay: '0.1s', dur: '2.6s', drift: '16px', rot: '250deg', size: 8, round: false },
  {
    left: '70%',
    delay: '0.55s',
    dur: '2.9s',
    drift: '-18px',
    rot: '-230deg',
    size: 6,
    round: true,
  },
  { left: '79%', delay: '0.2s', dur: '2.7s', drift: '12px', rot: '270deg', size: 7, round: false },
  { left: '88%', delay: '0.4s', dur: '3.0s', drift: '-14px', rot: '-250deg', size: 6, round: true },
  { left: '13%', delay: '0.85s', dur: '2.8s', drift: '16px', rot: '210deg', size: 6, round: true },
  {
    left: '47%',
    delay: '0.95s',
    dur: '2.7s',
    drift: '-10px',
    rot: '-260deg',
    size: 7,
    round: false,
  },
  { left: '75%', delay: '0.8s', dur: '2.9s', drift: '14px', rot: '230deg', size: 6, round: true },
  {
    left: '92%',
    delay: '0.65s',
    dur: '2.6s',
    drift: '-16px',
    rot: '-220deg',
    size: 7,
    round: false,
  },
];

function formatCelebrationDaysArabic(days: number): string {
  const n = Math.max(1, Math.floor(days));
  if (n === 1) return 'يوم واحد متتالٍ';
  if (n === 2) return 'يومان متتاليان';
  if (n <= 10) return `${n} أيام متتالية`;
  return `${n} يومًا متتاليًا`;
}

export function StreakCelebrationModal({
  isOpen,
  level,
  streakDays,
  todayISO,
  onClose,
}: StreakCelebrationModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !level || typeof document === 'undefined') return null;

  const phrase = getDailyStreakPhrase(level, streakDays, todayISO);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="streak-celebration-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
    >
      <div className="relative w-full max-w-sm bg-white rounded-3xl p-6 sm:p-7 text-center shadow-2xl border border-neutral-100 overflow-hidden">
        {/* طبقة قصاصات ملونة خفيفة بـ CSS فقط (تختفي مع prefers-reduced-motion) */}
        <div
          aria-hidden="true"
          className="wird-confetti-layer pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden"
        >
          {CONFETTI_SPECS.map((spec, idx) => {
            const color = level.confettiColors[idx % level.confettiColors.length];
            const pieceStyle = {
              left: spec.left,
              width: `${spec.size}px`,
              height: spec.round ? `${spec.size}px` : `${spec.size + 4}px`,
              backgroundColor: color,
              '--confetti-delay': spec.delay,
              '--confetti-dur': spec.dur,
              '--confetti-drift': spec.drift,
              '--confetti-rot': spec.rot,
            } as React.CSSProperties;

            return (
              <span
                key={idx}
                className={`wird-confetti-piece absolute top-0 ${
                  spec.round ? 'rounded-full' : 'rounded-[2px]'
                }`}
                style={pieceStyle}
              />
            );
          })}
        </div>

        {/* الشعلة الكبيرة بحركة تكبير وارتداد خفيف */}
        <div className="relative z-10 flex flex-col items-center">
          <div
            className="wird-celebration-flame-pop w-24 h-24 rounded-full flex items-center justify-center mb-4 border"
            style={{
              backgroundColor: level.badgeBg,
              borderColor: level.badgeBorder,
            }}
          >
            <StreakFlame level={level.id} size="lg" />
          </div>

          <span
            className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold tabular-nums mb-2.5 border"
            style={{
              backgroundColor: level.badgeBg,
              borderColor: level.badgeBorder,
              color: level.badgeText,
            }}
          >
            {formatCelebrationDaysArabic(streakDays)}
          </span>

          <h2
            id="streak-celebration-title"
            className="font-display text-lg sm:text-xl font-bold text-[#0D1117] leading-snug"
          >
            {level.celebrationTitle}
          </h2>

          <p className="text-sm font-semibold mt-2" style={{ color: level.badgeText }}>
            {phrase}
          </p>

          <button
            type="button"
            onClick={onClose}
            className="mt-6 w-full min-h-[46px] px-5 rounded-xl bg-[#e8590c] hover:bg-[#d9560f] active:scale-[0.99] text-white font-display font-bold text-sm transition-all cursor-pointer"
          >
            كمّل 💪
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

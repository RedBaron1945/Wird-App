/**
 * بطاقة «الوقت المتبقي لإغلاق التسجيل» في واجهة الطالب بتدرج لوني حسب الوقت المتبقي،
 * وشريط جانبي مقصوص بدقة داخل انحناء الزاوية (16px)، وتحديث كل دقيقة دون ثوانٍ،
 * وتثبيت تلقائي أسفل الشريط العلوي عندما يتبقّى أقل من 3 ساعات.
 */
import { useEffect, useRef, useState } from 'react';
import { Clock, Lock, Siren } from 'lucide-react';
import { WeeklyDeadlineSettings } from '../../types';
import { evaluateWeeklyDeadline } from '../../utils/wirdDeadline';

interface StudentDeadlineCountdownProps {
  settings: WeeklyDeadlineSettings;
  onCutoffBoundary?: () => void;
}

// درجة الاستعجال، ولكل درجة ألوانها
type CountdownUrgency = 'calm' | 'warning' | 'critical' | 'siren' | 'closed';

interface UrgencyTheme {
  card: string;
  stripe: string;
  iconBg: string;
  labelText: string;
  timeText: string;
}

const URGENCY_THEMES: Record<CountdownUrgency, UrgencyTheme> = {
  // أكثر من 24 ساعة: رمادي دافئ محايد (تباين النصوص >= 4.5:1)
  calm: {
    card: 'bg-[#f7f5f2] border-[#e2ddd5]',
    stripe: 'bg-[#78716c]',
    iconBg: 'bg-[#57534e]',
    labelText: 'text-[#292524]',
    timeText: 'text-[#1c1917]',
  },
  // من 3 إلى 24 ساعة: برتقالي دافئ وفق المواصفات الدقيقة (تباين #c2410c على #fff4ec = 4.82:1)
  warning: {
    card: 'bg-[#fff4ec] border-[#f6d5bd]',
    stripe: 'bg-[#ea580c]',
    iconBg: 'bg-[#c2410c]',
    labelText: 'text-[#292524]',
    timeText: 'text-[#c2410c]',
  },
  // أقل من 3 ساعات: أحمر هادئ مع تثبيت أسفل الرأس (تباين #b91c1c على #fef2f2 = 5.95:1)
  critical: {
    card: 'bg-[#fef2f2] border-[#fecaca] shadow-[0_6px_20px_-6px_rgba(185,28,28,0.22)]',
    stripe: 'bg-[#dc2626]',
    iconBg: 'bg-[#b91c1c]',
    labelText: 'text-[#450a0a]',
    timeText: 'text-[#b91c1c]',
  },
  // ساعة واحدة فأقل: إضاءة متبادلة أحمر وأزرق مثل صافرات الشرطة
  siren: {
    card: 'bg-[#fef2f2] border-[#ef4444] animate-wird-siren-card',
    stripe: 'bg-[#dc2626] animate-wird-siren-badge',
    iconBg: 'bg-[#dc2626] animate-wird-siren-badge',
    labelText: 'text-[#0D1117]',
    timeText: 'text-[#b91c1c] animate-wird-siren-text',
  },
  // بعد الإغلاق: رمادي محايد واضح
  closed: {
    card: 'bg-[#f3f4f6] border-[#d1d5db]',
    stripe: 'bg-[#6b7280]',
    iconBg: 'bg-[#4b5563]',
    labelText: 'text-[#374151]',
    timeText: 'text-[#1f2937]',
  },
};

// يكتب الوحدة بالصيغة العربية الصحيحة (يوم، يومان، أيام...)
function formatArabicUnit(value: number, unit: 'day' | 'hour' | 'minute'): string {
  if (unit === 'day') {
    if (value === 1) return '1 يوم';
    if (value === 2) return 'يومين';
    if (value <= 10) return `${value} أيام`;
    return `${value} يوم`;
  }
  if (unit === 'hour') {
    if (value === 1) return '1 ساعة';
    if (value === 2) return 'ساعتين';
    if (value <= 10) return `${value} ساعات`;
    return `${value} ساعة`;
  }
  if (value === 1) return '1 دقيقة';
  if (value === 2) return 'دقيقتين';
  if (value <= 10) return `${value} دقائق`;
  return `${value} دقيقة`;
}

// يجمع الأيام والساعات والدقائق في نص واحد
function formatCountdownRTL(days: number, hours: number, minutes: number): string {
  const parts: string[] = [];
  if (days > 0) parts.push(formatArabicUnit(days, 'day'));
  if (hours > 0) parts.push(formatArabicUnit(hours, 'hour'));
  if (minutes > 0) parts.push(formatArabicUnit(minutes, 'minute'));
  if (parts.length === 0) return 'أقل من دقيقة';
  return parts.join(' و');
}

// عدّاد تنازلي لموعد إغلاق التسجيل الأسبوعي
export function StudentDeadlineCountdown({
  settings,
  onCutoffBoundary,
}: StudentDeadlineCountdownProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const prevLockedRef = useRef<boolean | null>(null);

  // تحديث العدّاد كل دقيقة تمامًا عند تغيّر الدقيقة دون ثوانٍ
  useEffect(() => {
    if (!settings.enabled) return;
    setNowMs(Date.now());

    let intervalId: number | null = null;
    const msUntilNextMinute = 60000 - (Date.now() % 60000) + 50;
    const timeoutId = window.setTimeout(() => {
      setNowMs(Date.now());
      intervalId = window.setInterval(() => {
        setNowMs(Date.now());
      }, 60000);
    }, msUntilNextMinute);

    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [settings.enabled]);

  const evalResult = evaluateWeeklyDeadline(settings, new Date(nowMs));

  // تنبيه اللوحة عند لحظة الإغلاق أو الفتح لتحديث حالة الأيام
  useEffect(() => {
    if (!settings.enabled) return;
    if (prevLockedRef.current !== null && prevLockedRef.current !== evalResult.isTodayLocked) {
      onCutoffBoundary?.();
    }
    prevLockedRef.current = evalResult.isTodayLocked;
  }, [settings.enabled, evalResult.isTodayLocked, onCutoffBoundary]);

  if (!settings.enabled) return null;

  const { days, hours, minutes } = evalResult.countdown;
  const remainingText = formatCountdownRTL(days, hours, minutes);
  const isClosingToday =
    !evalResult.isTodayLocked && evalResult.nextCutoffDateISO === evalResult.todayISO;
  const cutoffDateLabel = isClosingToday
    ? `يُغلق اليوم الساعة ${evalResult.nextCutoffTimeLabel}`
    : evalResult.isTodayLocked
      ? `الموعد القادم: ${evalResult.nextCutoffDayLabel} الساعة ${evalResult.nextCutoffTimeLabel}`
      : `يُغلق ${evalResult.nextCutoffDayLabel} الساعة ${evalResult.nextCutoffTimeLabel}`;

  const urgency: CountdownUrgency = evalResult.isTodayLocked
    ? 'closed'
    : evalResult.secondsUntilNextCutoff <= 3600
      ? 'siren'
      : evalResult.secondsUntilNextCutoff < 3 * 3600
        ? 'critical'
        : evalResult.secondsUntilNextCutoff <= 24 * 3600
          ? 'warning'
          : 'calm';

  const theme = URGENCY_THEMES[urgency];
  const isSticky = urgency === 'critical' || urgency === 'siren';
  const isSiren = urgency === 'siren';

  return (
    <section
      aria-label="الوقت المتبقي لإغلاق التسجيل"
      className={`overflow-hidden rounded-[16px] border transition-colors ${
        theme.card
      } ${isSticky ? 'sticky top-[60px] z-20' : ''}`}
    >
      <div className="relative overflow-hidden rounded-[15px] py-3.5 pr-5 pl-4 flex items-start gap-3">
        {isSiren && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-red-500/20 via-red-500/5 to-transparent animate-wird-siren-glow-red"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-blue-600/20 via-blue-600/5 to-transparent animate-wird-siren-glow-blue"
            />
          </>
        )}

        <span
          aria-hidden="true"
          className={`absolute inset-y-0 right-0 ${isSiren ? 'w-1.5' : 'w-1'} ${theme.stripe}`}
        />

        <span
          aria-hidden="true"
          className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${theme.iconBg}`}
        >
          {urgency === 'closed' ? (
            <Lock size={17} strokeWidth={2.2} className="text-white" />
          ) : isSiren ? (
            <Siren size={18} strokeWidth={2.2} className="text-white" />
          ) : (
            <Clock size={18} strokeWidth={2.2} className="text-white" />
          )}
        </span>

        <div className="relative z-10 min-w-0 flex-1">
          {urgency === 'closed' ? (
            <>
              <p className={`text-[14px] font-medium leading-snug ${theme.labelText}`}>
                مهلة تسجيل الأسبوع
              </p>
              <p
                className={`font-display text-[20px] font-extrabold leading-tight mt-0.5 ${theme.timeText}`}
              >
                انتهى تسجيل هذا الأسبوع
              </p>
              <p className="text-[13px] font-medium text-[#4b5563] mt-1 whitespace-nowrap truncate tabular-nums">
                {cutoffDateLabel}
              </p>
            </>
          ) : (
            <>
              <p className={`text-[14px] font-medium leading-snug ${theme.labelText}`}>
                <span>يُغلق تسجيل الأسبوع بعد</span>
                {isSiren ? (
                  <span className="font-bold animate-wird-siren-text"> · الساعة الأخيرة!</span>
                ) : urgency === 'critical' ? (
                  <span className="text-[#b91c1c] font-bold"> · ينتهي قريباً</span>
                ) : null}
              </p>
              <p
                className={`font-display text-[20px] font-extrabold leading-tight mt-0.5 tabular-nums ${theme.timeText}`}
              >
                {remainingText}
              </p>
              <p className="text-[13px] font-medium text-[#4b5563] mt-1 whitespace-nowrap truncate tabular-nums">
                {cutoffDateLabel}
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

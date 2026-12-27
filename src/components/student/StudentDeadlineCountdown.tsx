/**
 * بطاقة مؤقت «إغلاق تسجيل الأسبوع» في واجهة الطالب:
 * - عرض وحدتين فقط على سطر واحد (أيام+ساعات، ثم ساعات+دقائق عند أقل من يوم، ثم دقائق+ثوانٍ في آخر 10 دقائق)
 * - صيغ جمع عربية سليمة مع tabular-nums و<bdi> لمنع تكسّر الأسطر أو انعكاس الأرقام
 * - 4 مستويات إلحاح واضحة (محايد >48س، عنبري 24–48س، برتقالي <24س، أحمر خفيف مع نبض بطيء للأيقونة <3س)
 * - حالات ذكية: مغلق بعد الخميس 4:00 م حتى الأحد، مكتمل عند تسجيل جميع أيام الأسبوع، ورابط «سجّل الآن ←» لليوم غير المسجّل
 * - حساب من وقت الخادم بتوقيت الرياض، تحديث كل دقيقة (وكل ثانية آخر 10 دقائق)، وaria-live="off" مع إعلان عند تغيّر المستوى فقط.
 */
import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Lock } from 'lucide-react';
import {
  getServerNowMs,
  subscribeServerTimeOffset,
  syncServerTimeOffset,
} from '../../services/serverTime';
import { WeeklyDeadlineSettings } from '../../types';
import { evaluateWeeklyDeadline, getWeekClosingSummary } from '../../utils/wirdDeadline';

interface StudentDeadlineCountdownProps {
  settings: WeeklyDeadlineSettings;
  /** هل سجّل الطالب جميع أيام التسجيل الأربعة (الأحد–الأربعاء) لهذا الأسبوع */
  hasCompletedAllWeekDays?: boolean;
  onCutoffBoundary?: () => void;
}

type CountdownLevel = 'neutral' | 'amber' | 'orange' | 'red' | 'closed' | 'completed';

interface LevelTheme {
  card: string;
  stripe: string;
  iconBg: string;
  titleText: string;
  mainText: string;
  metaText: string;
}

const LEVEL_THEMES: Record<CountdownLevel, LevelTheme> = {
  // أكثر من 48 ساعة: محايد هادئ
  neutral: {
    card: 'bg-[#f7f5f2] border-[#e2ddd5]',
    stripe: 'bg-[#78716c]',
    iconBg: 'bg-[#57534e]',
    titleText: 'text-[#44403c]',
    mainText: 'text-[#1c1917]',
    metaText: 'text-[#57534e]',
  },
  // من 24 إلى 48 ساعة: عنبري خفيف
  amber: {
    card: 'bg-[#fffbeb] border-[#fde68a]',
    stripe: 'bg-[#d97706]',
    iconBg: 'bg-[#b45309]',
    titleText: 'text-[#78350f]',
    mainText: 'text-[#92400e]',
    metaText: 'text-[#92400e]/80',
  },
  // أقل من 24 ساعة وحتى 3 ساعات: برتقالي دافئ
  orange: {
    card: 'bg-[#fff4ec] border-[#f6d5bd]',
    stripe: 'bg-[#ea580c]',
    iconBg: 'bg-[#c2410c]',
    titleText: 'text-[#431407]',
    mainText: 'text-[#c2410c]',
    metaText: 'text-[#7c2d12]/80',
  },
  // أقل من 3 ساعات: أحمر خفيف مع نبض بطيء لأيقونة الساعة وتثبيت أسفل الشريط العلوي
  red: {
    card: 'bg-[#fef2f2] border-[#fecaca] shadow-[0_6px_20px_-6px_rgba(185,28,28,0.18)]',
    stripe: 'bg-[#dc2626]',
    iconBg: 'bg-[#b91c1c] animate-wird-clock-pulse',
    titleText: 'text-[#7f1d1d]',
    mainText: 'text-[#b91c1c]',
    metaText: 'text-[#991b1b]/80',
  },
  // بعد إغلاق الخميس 4:00 م وحتى الأحد
  // بعد الإغلاق: رمادي محايد واضح
  closed: {
    card: 'bg-[#f3f4f6] border-[#d1d5db]',
    stripe: 'bg-[#6b7280]',
    iconBg: 'bg-[#4b5563]',
    titleText: 'text-[#4b5563]',
    mainText: 'text-[#1f2937]',
    metaText: 'text-[#6b7280]',
  },
  // اكتمل تسجيل الطالب لأيام هذا الأسبوع الأربعة
  completed: {
    card: 'bg-[#ecfdf5] border-[#a7f3d0]',
    stripe: 'bg-[#059669]',
    iconBg: 'bg-[#059669]',
    titleText: 'text-[#065f46]',
    mainText: 'text-[#065f46]',
    metaText: 'text-[#047857]/80',
  },
};

const LEVEL_ANNOUNCEMENTS: Record<CountdownLevel, string> = {
  neutral: 'تسجيل الأسبوع مفتوح.',
  amber: 'تنبيه: تبقّى أقل من يومين على إغلاق تسجيل الأسبوع.',
  orange: 'تنبيه: تبقّى أقل من 24 ساعة على إغلاق تسجيل الأسبوع.',
  red: 'تنبيه عاجل: تبقّى أقل من 3 ساعات على إغلاق تسجيل الأسبوع.',
  closed: 'التسجيل مغلق الآن ويفتح يوم الأحد.',
  completed: 'أحسنت، سجّلت أيام هذا الأسبوع.',
};

// صيغ الجمع العربية الصحيحة (مرفوعة): يوم/يومان/3 أيام/11 يوماً، ساعة/ساعتان/3 ساعات/11 ساعة
function formatArabicTimeUnit(value: number, unit: 'day' | 'hour' | 'minute' | 'second'): string {
  const n = Math.max(0, Math.floor(value));
  const mod100 = n % 100;

  if (unit === 'day') {
    if (n === 1) return 'يوم';
    if (n === 2) return 'يومان';
    if (mod100 >= 3 && mod100 <= 10) return `${n} أيام`;
    if (mod100 >= 11 && mod100 <= 99) return `${n} يوماً`;
    return `${n} يوم`;
  }
  if (unit === 'hour') {
    if (n === 1) return 'ساعة';
    if (n === 2) return 'ساعتان';
    if (mod100 >= 3 && mod100 <= 10) return `${n} ساعات`;
    return `${n} ساعة`;
  }
  if (unit === 'minute') {
    if (n === 1) return 'دقيقة';
    if (n === 2) return 'دقيقتان';
    if (mod100 >= 3 && mod100 <= 10) return `${n} دقائق`;
    return `${n} دقيقة`;
  }
  if (n === 1) return 'ثانية';
  if (n === 2) return 'ثانيتان';
  if (mod100 >= 3 && mod100 <= 10) return `${n} ثوانٍ`;
  return `${n} ثانية`;
}

// عرض وحدتين فقط على سطر واحد: أيام+ساعات، ثم ساعات+دقائق (< يوم)، ثم دقائق+ثوانٍ (آخر 10 دقائق)
function formatTwoUnitCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));

  // آخر 10 دقائق: دقائق + ثوانٍ
  if (safe <= 600) {
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    const parts: string[] = [];
    if (minutes > 0) parts.push(formatArabicTimeUnit(minutes, 'minute'));
    if (seconds > 0 || parts.length === 0) {
      parts.push(formatArabicTimeUnit(seconds, 'second'));
    }
    return parts.join(' و');
  }

  // أقل من يوم (أكثر من 10 دقائق): ساعات + دقائق
  if (safe < 86400) {
    const totalMinutes = Math.ceil(safe / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const parts: string[] = [];
    if (hours > 0) parts.push(formatArabicTimeUnit(hours, 'hour'));
    if (minutes > 0) parts.push(formatArabicTimeUnit(minutes, 'minute'));
    return parts.length > 0 ? parts.join(' و') : formatArabicTimeUnit(1, 'minute');
  }

  // يوم فأكثر: أيام + ساعات فقط
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const parts: string[] = [formatArabicTimeUnit(days, 'day')];
  if (hours > 0) parts.push(formatArabicTimeUnit(hours, 'hour'));
  return parts.join(' و');
}

// عدّاد تنازلي لموعد إغلاق التسجيل الأسبوعي
export function StudentDeadlineCountdown({
  settings,
  hasCompletedAllWeekDays = false,
  onCutoffBoundary,
}: StudentDeadlineCountdownProps) {
  const [serverNowMs, setServerNowMs] = useState<number>(() => getServerNowMs());
  const [announcement, setAnnouncement] = useState<string>('');
  const prevClosedRef = useRef<boolean | null>(null);
  const prevLevelRef = useRef<CountdownLevel | null>(null);

  // مزامنة وقت الخادم عند الفتح وعند عودة التبويب للنشاط
  // تنبيه اللوحة عند لحظة الإغلاق أو الفتح لتحديث حالة الأيام
  // تحديث العدّاد كل دقيقة تمامًا عند تغيّر الدقيقة دون ثوانٍ
  useEffect(() => {
    if (!settings.enabled) return;

    let active = true;
    const unsubscribe = subscribeServerTimeOffset(() => {
      if (active) setServerNowMs(getServerNowMs());
    });

    void syncServerTimeOffset().then(() => {
      if (active) setServerNowMs(getServerNowMs());
    });

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncServerTimeOffset(true).then(() => {
          if (active) setServerNowMs(getServerNowMs());
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      active = false;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [settings.enabled]);

  const serverDate = new Date(serverNowMs);
  const evalResult = evaluateWeeklyDeadline(settings, serverDate);
  const weekSummary = getWeekClosingSummary(serverDate, settings);
  const isClosed = weekSummary.isCurrentWeekClosed;
  const isLast10Minutes =
    settings.enabled &&
    !isClosed &&
    !hasCompletedAllWeekDays &&
    evalResult.secondsUntilNextCutoff <= 600;

  // تحديث كل ثانية في آخر 10 دقائق، وكل دقيقة في باقي الأوقات
  useEffect(() => {
    if (!settings.enabled) return;

    if (isLast10Minutes) {
      const intervalId = window.setInterval(() => {
        setServerNowMs(getServerNowMs());
      }, 1000);
      return () => window.clearInterval(intervalId);
    }

    let intervalId: number | null = null;
    const msUntilNextMinute = 60000 - (getServerNowMs() % 60000) + 60;
    const timeoutId = window.setTimeout(() => {
      setServerNowMs(getServerNowMs());
      intervalId = window.setInterval(() => {
        setServerNowMs(getServerNowMs());
      }, 60000);
    }, msUntilNextMinute);

    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [settings.enabled, isLast10Minutes]);

  const level: CountdownLevel = isClosed
    ? 'closed'
    : hasCompletedAllWeekDays
      ? 'completed'
      : evalResult.secondsUntilNextCutoff < 3 * 3600
        ? 'red'
        : evalResult.secondsUntilNextCutoff < 24 * 3600
          ? 'orange'
          : evalResult.secondsUntilNextCutoff <= 48 * 3600
            ? 'amber'
            : 'neutral';

  // إشعار الصفحة الأم عند عبور لحظة الإغلاق
  useEffect(() => {
    if (!settings.enabled) return;
    if (prevClosedRef.current !== null && prevClosedRef.current !== isClosed) {
      onCutoffBoundary?.();
    }
    prevClosedRef.current = isClosed;
  }, [settings.enabled, isClosed, onCutoffBoundary]);

  // إعلان صوتي لقارئات الشاشة عند تغيّر مستوى الإلحاح فقط (لا عند كل دقيقة/ثانية)
  useEffect(() => {
    if (!settings.enabled) return;
    if (prevLevelRef.current !== null && prevLevelRef.current !== level) {
      setAnnouncement(LEVEL_ANNOUNCEMENTS[level]);
    }
    prevLevelRef.current = level;
  }, [settings.enabled, level]);

  if (!settings.enabled) return null;

  const theme = LEVEL_THEMES[level];
  const isSticky = level === 'red';
  const remainingText = formatTwoUnitCountdown(evalResult.secondsUntilNextCutoff);
  const cutoffScheduleText = `${evalResult.nextCutoffDayLabel} ${evalResult.nextCutoffTimeLabel}`;

  return (
    <section
      aria-label="إغلاق تسجيل الأسبوع"
      className={`overflow-hidden rounded-[16px] border transition-colors ${
        theme.card
      } ${isSticky ? 'sticky top-[60px] z-20' : ''}`}
    >
      {/* منطقة إعلان لقارئ الشاشة تتحدّث عند تغيّر مستوى الإلحاح فقط */}
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>

      <div className="relative overflow-hidden rounded-[15px] py-3.5 pr-5 pl-4 flex items-center gap-3">
        {/* الشريط الجانبي بلون المستوى */}
        <span aria-hidden="true" className={`absolute inset-y-0 right-0 w-1 ${theme.stripe}`} />

        {/* أيقونة الحالة/الساعة بلون المستوى */}
        <span
          aria-hidden="true"
          className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${theme.iconBg}`}
        >
          {level === 'closed' ? (
            <Lock size={17} strokeWidth={2.2} className="text-white" />
          ) : level === 'completed' ? (
            <Check size={18} strokeWidth={2.6} className="text-white" />
          ) : (
            <Clock size={18} strokeWidth={2.2} className="text-white" />
          )}
        </span>

        {/* المحتوى النصي الرئيسي مع تعطيل الإعلان المتكرر aria-live="off" */}
        <div className="relative z-10 min-w-0 flex-1" aria-live="off">
          {level === 'closed' ? (
            <>
              <p className={`text-[13px] font-medium leading-snug ${theme.titleText}`}>
                إغلاق تسجيل الأسبوع
              </p>
              <p
                className={`font-display text-[17px] sm:text-[19px] font-extrabold leading-tight mt-0.5 ${theme.mainText}`}
              >
                التسجيل مغلق · يفتح الأحد
              </p>
            </>
          ) : level === 'completed' ? (
            <>
              <p className={`text-[13px] font-medium leading-snug ${theme.titleText}`}>
                تسجيل هذا الأسبوع
              </p>
              <p
                className={`font-display text-[17px] sm:text-[19px] font-extrabold leading-tight mt-0.5 ${theme.mainText}`}
              >
                ✓ سجّلت أيام هذا الأسبوع
              </p>
            </>
          ) : (
            <>
              <p className={`text-[13px] font-medium leading-snug ${theme.titleText}`}>
                يُغلق تسجيل الأسبوع
              </p>
              <p
                className={`font-display text-[19px] sm:text-[21px] font-extrabold leading-tight mt-0.5 whitespace-nowrap overflow-hidden text-ellipsis tabular-nums ${theme.mainText}`}
              >
                <bdi dir="rtl" className="tabular-nums whitespace-nowrap">
                  {remainingText}
                </bdi>
              </p>
              <p
                className={`text-[12.5px] font-medium mt-0.5 whitespace-nowrap truncate tabular-nums ${theme.metaText}`}
              >
                <bdi dir="rtl" className="tabular-nums">
                  {cutoffScheduleText}
                </bdi>
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * تعريف مستويات شعلة الالتزام (Streak Levels) والعبارات التحفيزية اليومية
 * ودوال حساب التقدم نحو المستوى التالي وصلاحية عرض الشعلة لدى المشرف.
 */
import { isAllowedWirdDay, shiftDateISO } from './wirdDeadline';
import { formatDateISO, getTodayISO } from './wirdFormat';

export type StreakLevelId = 'spark' | 'fire' | 'blue' | 'violet' | 'dark' | 'gold';

export interface StreakLevel {
  id: StreakLevelId;
  /** ترتيب تصاعدي للمقارنة عند الصعود أو الهبوط */
  rank: number;
  name: string;
  minDays: number;
  /** ألوان الشعلة من الأسفل إلى الأعلى */
  colors: readonly string[];
  /** ألوان الطبقة الداخلية للشعلة من الأسفل إلى الأعلى */
  innerColors: readonly string[];
  /** خلفية الشارة الخفيفة */
  badgeBg: string;
  /** حد الشارة الخفيف */
  badgeBorder: string;
  /** لون النص والعبارة التحفيزية */
  badgeText: string;
  /** لون شريط التقدم عند استهداف هذا المستوى */
  progressColor: string;
  /** عنوان نافذة الاحتفال عند الوصول لهذا المستوى */
  celebrationTitle: string;
  /** ألوان القصاصات الاحتفالية الخاصة بالمستوى */
  confettiColors: readonly string[];
  phrases: readonly string[];
}

export const STREAK_LEVELS: readonly StreakLevel[] = [
  {
    id: 'spark',
    rank: 0,
    name: 'شرارة',
    minDays: 1,
    colors: ['#fdba74', '#fed7aa'],
    innerColors: ['#ffedd5', '#fff7ed'],
    badgeBg: '#fff7ed',
    badgeBorder: '#fed7aa',
    badgeText: '#c2410c',
    progressColor: '#fb923c',
    celebrationTitle: 'بداية موفقة! أشعلت الشرارة 🏅',
    confettiColors: ['#fdba74', '#fed7aa', '#fb923c', '#f59e0b'],
    phrases: ['بداية موفقة', 'أول الغيث قطرة', 'خطوة مباركة'],
  },
  {
    id: 'fire',
    rank: 1,
    name: 'نار',
    minDays: 3,
    colors: ['#ea580c', '#fb923c', '#fde047'],
    innerColors: ['#fb923c', '#fef08a'],
    badgeBg: '#fff7ed',
    badgeBorder: '#fdba74',
    badgeText: '#c2410c',
    progressColor: '#ea580c',
    celebrationTitle: 'كفو! وصلت إلى مستوى النار 🔥',
    confettiColors: ['#ea580c', '#fb923c', '#fde047', '#f97316'],
    phrases: ['استمر!', 'ما شاء الله، ثابت', 'همّتك تشعل الطريق'],
  },
  {
    id: 'blue',
    rank: 2,
    name: 'النار الزرقاء',
    minDays: 10,
    colors: ['#1d4ed8', '#3b82f6', '#7dd3fc'],
    innerColors: ['#60a5fa', '#e0f2fe'],
    badgeBg: '#eff6ff',
    badgeBorder: '#bfdbfe',
    badgeText: '#1d4ed8',
    progressColor: '#3b82f6',
    celebrationTitle: 'قاحي! وصلت إلى النار الزرقاء 💙',
    confettiColors: ['#1d4ed8', '#3b82f6', '#7dd3fc', '#38bdf8'],
    phrases: ['قاحي! 🔥', 'كفو والله', 'عزّ الله إنك قدها', 'ما شاء الله تبارك الله'],
  },
  {
    id: 'violet',
    rank: 3,
    name: 'النار البنفسجية',
    minDays: 20,
    colors: ['#6d28d9', '#8b5cf6', '#c4b5fd'],
    innerColors: ['#a78bfa', '#ede9fe'],
    badgeBg: '#f5f3ff',
    badgeBorder: '#ddd6fe',
    badgeText: '#6d28d9',
    progressColor: '#8b5cf6',
    celebrationTitle: 'تبارك الله! وصلت إلى النار البنفسجية 💜',
    confettiColors: ['#6d28d9', '#8b5cf6', '#c4b5fd', '#a855f7'],
    phrases: ['تبارك الله! همّة عالية', 'ما يوقفك شي', 'ثابت ثبات الجبال'],
  },
  {
    id: 'dark',
    rank: 4,
    name: 'النار السوداء',
    minDays: 30,
    colors: ['#0b1220', '#1e3a5f', '#38bdf8'],
    innerColors: ['#1e3a5f', '#7dd3fc'],
    badgeBg: '#f1f5f9',
    badgeBorder: '#bae6fd',
    badgeText: '#0f172a',
    progressColor: '#0284c7',
    celebrationTitle: 'أسطورة! وصلت إلى النار السوداء 🌌',
    confettiColors: ['#0b1220', '#1e3a5f', '#38bdf8', '#7dd3fc'],
    phrases: ['أسطورة الحلقة', 'همّة لا تنطفئ', 'أحبّ الأعمال إلى الله أدومها وإن قلّ'],
  },
  {
    id: 'gold',
    rank: 5,
    name: 'النار الذهبية',
    minDays: 50,
    colors: ['#b45309', '#f59e0b', '#fde68a'],
    innerColors: ['#fbbf24', '#fef9c3'],
    badgeBg: '#fefce8',
    badgeBorder: '#fde68a',
    badgeText: '#b45309',
    progressColor: '#f59e0b',
    celebrationTitle: 'ما شاء الله! وصلت إلى النار الذهبية 🏅',
    confettiColors: ['#b45309', '#f59e0b', '#fde68a', '#fbbf24'],
    phrases: ['صاحب القرآن حقًا', 'اقرأ وارتقِ ورتّل', 'قدوة لمن بعدك'],
  },
] as const;

export function getStreakLevel(days: number): StreakLevel | null {
  const safeDays = Math.floor(days);
  if (!Number.isFinite(safeDays) || safeDays < 1) return null;
  for (let i = STREAK_LEVELS.length - 1; i >= 0; i--) {
    if (safeDays >= STREAK_LEVELS[i].minDays) {
      return STREAK_LEVELS[i];
    }
  }
  return STREAK_LEVELS[0];
}

export function getStreakLevelById(id: StreakLevelId): StreakLevel {
  return STREAK_LEVELS.find((l) => l.id === id) ?? STREAK_LEVELS[0];
}

export function getStreakLevelRank(id: string | null | undefined): number {
  if (!id) return -1;
  const found = STREAK_LEVELS.find((l) => l.id === id);
  return found ? found.rank : -1;
}

export interface StreakLevelProgress {
  current: StreakLevel;
  next: StreakLevel | null;
  remainingDays: number;
  progressPercent: number;
}

export function getStreakLevelProgress(days: number): StreakLevelProgress | null {
  const current = getStreakLevel(days);
  if (!current) return null;
  const next = STREAK_LEVELS[current.rank + 1] ?? null;
  if (!next) {
    return {
      current,
      next: null,
      remainingDays: 0,
      progressPercent: 100,
    };
  }
  const span = Math.max(1, next.minDays - current.minDays);
  const earned = Math.max(0, Math.floor(days) - current.minDays);
  const remainingDays = Math.max(1, next.minDays - Math.floor(days));
  const progressPercent = Math.min(100, Math.round((earned / span) * 100));
  return {
    current,
    next,
    remainingDays,
    progressPercent,
  };
}

// يختار عبارة تحفيزية واحدة بثبات خلال اليوم اعتمادًا على التاريخ ورقم السلسلة
export function getDailyStreakPhrase(level: StreakLevel, days: number, dateISO: string): string {
  const seed = `${dateISO}|${level.id}|${days}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const idx = Math.abs(hash) % level.phrases.length;
  return level.phrases[idx];
}

// صياغة عربية سليمة للأيام المتبقية نحو المستوى التالي
export function formatRemainingDaysArabic(days: number): string {
  const n = Math.max(1, Math.floor(days));
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومان';
  if (n <= 10) return `${n} أيام`;
  return `${n} يومًا`;
}

// استخراج تاريخ YYYY-MM-DD من طابع زمني ISO بتوقيت الرياض أو المحلي
function extractDateISOFromTimestamp(isoTimestamp: string): string | null {
  const parsed = new Date(isoTimestamp);
  if (!Number.isNaN(parsed.getTime())) {
    try {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Riyadh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      const formatted = formatter.format(parsed);
      if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
        return formatted;
      }
    } catch {
      // احتياطي للتاريخ المحلي
    }
    return formatDateISO(parsed);
  }
  const slice = isoTimestamp.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(slice) ? slice : null;
}

// يتحقق من صلاحية عرض الشعلة عند المشرف: 3 أيام فأكثر، وآخر تحديث ليس أقدم من 3 أيام تسجيل
export function getSupervisorDisplayStreak(
  streakCurrent?: number,
  streakUpdatedAt?: string,
  todayISO: string = getTodayISO(),
): { days: number; level: StreakLevel } | null {
  if (
    typeof streakCurrent !== 'number' ||
    !Number.isFinite(streakCurrent) ||
    streakCurrent < 3 ||
    !streakUpdatedAt
  ) {
    return null;
  }

  const updatedDateISO = extractDateISOFromTimestamp(streakUpdatedAt);
  if (!updatedDateISO) return null;

  // عدّ أيام التسجيل المسموحة (الأحد–الأربعاء) الواقعة بعد تاريخ آخر تحديث حتى اليوم
  let recordingDaysSinceUpdate = 0;
  let cursor = shiftDateISO(updatedDateISO, 1);
  for (let guard = 0; guard < 60 && cursor <= todayISO; guard++) {
    if (isAllowedWirdDay(cursor)) {
      recordingDaysSinceUpdate++;
      if (recordingDaysSinceUpdate > 3) {
        return null;
      }
    }
    cursor = shiftDateISO(cursor, 1);
  }

  const days = Math.floor(streakCurrent);
  const level = getStreakLevel(days);
  if (!level) return null;
  return { days, level };
}

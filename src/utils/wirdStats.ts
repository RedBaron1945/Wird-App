/**
 * دوال إحصائية نقية: حساب الصفحات، نسب الإنجاز، تجميع الأسابيع، وخلايا التقويم الشهري.
 * لا تتعامل مع React ولا Firebase؛ تأخذ بيانات وتُرجع نتائج، لذا يسهل اختبارها وفهمها.
 */
import {
  DailyWirdEntry,
  StudentProfile,
  StudentStats,
  StudentTarget,
  WIRD_CATEGORIES,
  WirdCategoryItem,
  WirdEntryPayload,
} from '../types';
import {
  formatArabicDateShort,
  formatDateISO,
  getRelativeDateISO,
  getTodayISO,
  parseISODate,
} from './wirdFormat';

// ─────────────────────────── حساب الصفحات ───────────────────────────

/** صفحات خانة واحدة: تُحسب فقط إن كانت مكتملة */
export function getCategoryPages(item: WirdCategoryItem): number {
  return item.completed ? item.pages : 0;
}

export function getEntryHifzPages(entry: WirdEntryPayload): number {
  return getCategoryPages(entry.hifz);
}

/** المراجعة = الضبط + المراجعة الكبرى + المراجعة الصغرى */
export function getEntryReviewPages(entry: WirdEntryPayload): number {
  return (
    getCategoryPages(entry.dabt) +
    getCategoryPages(entry.majorReview) +
    getCategoryPages(entry.minorReview)
  );
}

/** إجمالي صفحات اليوم. إن كان 0 فالتسجيل يُعامل كأنه محذوف */
export function getEntryTotalPages(entry: WirdEntryPayload): number {
  return getEntryHifzPages(entry) + getEntryReviewPages(entry);
}

/** الخانات المكتملة فقط في تسجيل يوم، مع اسم كل فئة (للعرض في القوائم) */
export function getCompletedCategories(entry?: WirdEntryPayload) {
  if (!entry) return [];
  return WIRD_CATEGORIES.map((category) => ({
    ...category,
    item: entry[category.key],
  })).filter(({ item }) => item.completed && item.pages > 0);
}

// ─────────────────────────── نسب الإنجاز ───────────────────────────

/** نسبة مئوية صحيحة بين 0 و100 (والهدف لا يقل عن 1 لتجنب القسمة على صفر) */
function percentOf(value: number, goal: number): number {
  return Math.min(100, Math.round((value / Math.max(goal, 1)) * 100));
}

/** الهدف اليومي الكلي = هدف الحفظ + هدف المراجعة */
export function getDailyGoal(target: StudentTarget): number {
  return target.totalHifzPages + target.totalReviewPages;
}

/** نسبة إنجاز يوم واحد من الهدف اليومي الكلي */
export function computeDayGoalPercent(
  entry: DailyWirdEntry | undefined,
  target: StudentTarget,
): number {
  if (!entry) return 0;
  return percentOf(getEntryTotalPages(entry), getDailyGoal(target));
}

/**
 * يحسب كل إحصاءات الطالب مرة واحدة:
 *  - إجماليات تراكمية لكل الأيام (hifzPages, totalReviewPages, ...)
 *  - أرقام «اليوم المرجعي» فقط (selectedDay...) ونسب الإنجاز منها.
 */
export function computeStudentStats(
  student: StudentProfile,
  allEntries: DailyWirdEntry[],
  referenceDateISO: string = getTodayISO(),
): StudentStats {
  let hifzPages = 0;
  let totalReviewPages = 0;
  let selectedDayHifzPages = 0;
  let selectedDayReviewPages = 0;
  const loggedDates = new Set<string>();

  for (const entry of allEntries) {
    if (entry.studentId !== student.id) continue;

    const hifz = getEntryHifzPages(entry);
    const review = getEntryReviewPages(entry);
    if (hifz + review > 0) loggedDates.add(entry.date);

    hifzPages += hifz;
    totalReviewPages += review;

    if (entry.date === referenceDateISO) {
      selectedDayHifzPages = hifz;
      selectedDayReviewPages = review;
    }
  }

  const selectedDayTotalPages = selectedDayHifzPages + selectedDayReviewPages;
  const lastLoggedDate = [...loggedDates].sort().pop() ?? null;

  return {
    hifzPages,
    totalReviewPages,
    totalPages: hifzPages + totalReviewPages,
    daysLogged: loggedDates.size,
    streakDays: computeStreakDays(loggedDates),
    lastLoggedDate,
    loggedOnSelectedDate: loggedDates.has(referenceDateISO),
    selectedDayHifzPages,
    selectedDayReviewPages,
    selectedDayTotalPages,
    goalCompletionPercent: percentOf(selectedDayTotalPages, getDailyGoal(student.target)),
    hifzPercent: percentOf(selectedDayHifzPages, student.target.totalHifzPages),
    reviewPercent: percentOf(selectedDayReviewPages, student.target.totalReviewPages),
  };
}

/**
 * سلسلة الالتزام: عدد الأيام المتتالية المسجّلة رجوعًا من اليوم.
 * إن لم يسجّل الطالب اليوم بعد نبدأ العدّ من أمس (حتى لا تنكسر السلسلة صباحًا).
 * الحد الأعلى 60 يومًا.
 */
function computeStreakDays(loggedDates: Set<string>): number {
  let streak = 0;
  const startOffset = loggedDates.has(getTodayISO()) ? 0 : 1;
  for (let i = startOffset; i < 60; i++) {
    if (!loggedDates.has(getRelativeDateISO(i))) break;
    streak++;
  }
  return streak;
}

// ─────────────────────────── الأسابيع (صفحة «سجل أيامي») ───────────────────────────

export interface WeekHistoryGroup {
  weekOffset: number; // 0 = الأسبوع الحالي، 1 = الماضي، ...
  title: string;
  rangeLabel: string;
  dates: string[];
  loggedDaysCount: number;
  unloggedDaysCount: number;
  hifzPages: number;
  reviewPages: number;
  totalPages: number;
}

/** بداية الأسبوع (يوم الأحد) للتاريخ المعطى */
function getWeekStartSunday(dateISO: string): Date {
  const date = parseISODate(dateISO);
  date.setDate(date.getDate() - date.getDay()); // getDay(): الأحد = 0
  return date;
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** كم أسبوعًا يفصل التاريخ المعطى عن الأسبوع الحالي (يُستخدم عند اختيار يوم من التقويم) */
export function getWeekOffsetForDate(dateISO: string, todayISO: string = getTodayISO()): number {
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const diff = getWeekStartSunday(todayISO).getTime() - getWeekStartSunday(dateISO).getTime();
  return Math.max(0, Math.round(diff / msPerWeek));
}

/** يبني ملخص أسبوع كامل (أيامه + مجاميعه) حسب بُعده عن الأسبوع الحالي */
export function buildWeekGroupByOffset(
  studentEntries: DailyWirdEntry[],
  weekOffset: number,
  todayISO: string = getTodayISO(),
): WeekHistoryGroup {
  const offset = Math.max(0, weekOffset);
  const entryByDate = new Map(studentEntries.map((entry) => [entry.date, entry]));

  const weekStart = addDays(getWeekStartSunday(todayISO), -offset * 7);
  const weekEnd = addDays(weekStart, 6);

  // أيام الأسبوع من الأحد إلى السبت، مع إخفاء الأيام المستقبلية في الأسبوع الحالي
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const iso = formatDateISO(addDays(weekStart, i));
    if (offset === 0 && iso > todayISO && !entryByDate.has(iso)) continue;
    dates.push(iso);
  }

  let loggedDaysCount = 0;
  let hifzPages = 0;
  let reviewPages = 0;
  for (const iso of dates) {
    const entry = entryByDate.get(iso);
    if (!entry || getEntryTotalPages(entry) <= 0) continue;
    loggedDaysCount += 1;
    hifzPages += getEntryHifzPages(entry);
    reviewPages += getEntryReviewPages(entry);
  }

  const startISO = formatDateISO(weekStart);
  const title =
    offset === 0
      ? 'الأسبوع الحالي'
      : offset === 1
        ? 'الأسبوع الماضي'
        : `أسبوع ${formatArabicDateShort(startISO)}`;

  return {
    weekOffset: offset,
    title,
    rangeLabel: `${formatArabicDateShort(startISO)} – ${formatArabicDateShort(formatDateISO(weekEnd))}`,
    dates,
    loggedDaysCount,
    unloggedDaysCount: dates.length - loggedDaysCount,
    hifzPages,
    reviewPages,
    totalPages: hifzPages + reviewPages,
  };
}

// ─────────────────────────── التقويم الشهري ───────────────────────────

/** خلية في شبكة التقويم؛ iso = null تعني خانة فارغة قبل أول الشهر أو بعد آخره */
export interface CalendarCell {
  iso: string | null;
  dayNumber: number | null;
}

/** يبني شبكة 7 أعمدة لشهر كامل تبدأ من يوم الأحد */
export function getMonthCalendarCells(year: number, monthIndex: number): CalendarCell[] {
  const empty: CalendarCell = { iso: null, dayNumber: null };
  const startWeekday = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: CalendarCell[] = Array.from({ length: startWeekday }, () => empty);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ iso: formatDateISO(new Date(year, monthIndex, day)), dayNumber: day });
  }
  while (cells.length % 7 !== 0) cells.push(empty);
  return cells;
}

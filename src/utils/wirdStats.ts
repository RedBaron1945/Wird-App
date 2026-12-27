/**
 * دوال إحصائية نقية: حساب الصفحات، ونسب الإنجاز من الهدف اليومي، وتجميع الأسابيع،
 * وخلايا التقويم الشهري، وسلسلة الالتزام.
 * لا تتعامل مع React ولا Firebase: تأخذ بيانات وتُرجع نتائج، لذا يسهل فهمها واختبارها.
 */
import { DailyWirdEntry, StudentProfile, StudentStats, StudentTarget } from '../types';
import { isAllowedWirdDay, shiftDateISO } from './wirdDeadline';
import { formatArabicDateShort, formatDateISO, getTodayISO, parseISODate } from './wirdFormat';

/** ملخص أسبوع واحد في «سجل أيامي»: أيامه ومجاميع صفحاته */
export interface WeekHistoryGroup {
  weekKey: string;
  weekOffset: number;
  title: string;
  rangeLabel: string;
  isCurrentWeek: boolean;
  dates: string[];
  /** عدد أيام التسجيل المتاحة فعليًا في هذا الأسبوع (الأحد إلى الأربعاء فقط) */
  availableDaysCount: number;
  loggedDaysCount: number;
  unloggedDaysCount: number;
  hifzPages: number;
  reviewPages: number;
  totalPages: number;
}

/** خلية في شبكة التقويم؛ iso = null تعني خانة فارغة قبل أول الشهر أو بعد آخره */
export interface CalendarCell {
  iso: string | null;
  dayNumber: number | null;
}

/** إجمالي صفحات اليوم (الخانات المكتملة فقط). إن كان 0 فالتسجيل يُعامل كأنه غير موجود */
export function getEntryTotalPages(entry: DailyWirdEntry): number {
  return (
    (entry.hifz.completed ? entry.hifz.pages : 0) +
    (entry.dabt.completed ? entry.dabt.pages : 0) +
    (entry.majorReview.completed ? entry.majorReview.pages : 0) +
    (entry.minorReview.completed ? entry.minorReview.pages : 0)
  );
}

/** صفحات المراجعة = الضبط + الكبرى + الصغرى */
export function getEntryReviewPages(entry: DailyWirdEntry): number {
  return (
    (entry.dabt.completed ? entry.dabt.pages : 0) +
    (entry.majorReview.completed ? entry.majorReview.pages : 0) +
    (entry.minorReview.completed ? entry.minorReview.pages : 0)
  );
}

/** هل هدف المراجعة مقسّم على الخانات الثلاث (ضبط/كبرى/صغرى)؟ أم رقم إجمالي واحد (شكل قديم)؟ */
export function hasSplitReviewTarget(target: StudentTarget): boolean {
  return (
    typeof target.dabtPages === 'number' ||
    typeof target.majorReviewPages === 'number' ||
    typeof target.minorReviewPages === 'number'
  );
}

/** هدف المراجعة اليومي الكلي (من الأجزاء الثلاثة إن وُجدت، وإلا من totalReviewPages) */
export function getTargetReviewTotal(target: StudentTarget): number {
  if (hasSplitReviewTarget(target)) {
    return (
      Math.max(0, target.dabtPages ?? 0) +
      Math.max(0, target.majorReviewPages ?? 0) +
      Math.max(0, target.minorReviewPages ?? 0)
    );
  }
  return Math.max(0, target.totalReviewPages);
}

/** الهدف اليومي الكلي = هدف الحفظ + هدف المراجعة */
export function getDailyCombinedGoal(target: StudentTarget): number {
  return Math.max(0, target.totalHifzPages) + getTargetReviewTotal(target);
}

/** نسبة مئوية صحيحة بين 0 و100 */
function calcGoalPercent(achieved: number, goal: number): number {
  if (goal <= 0 || achieved <= 0) return 0;
  return Math.min(100, Math.round((achieved / goal) * 100));
}

/** نسبة إنجاز يوم واحد من الهدف اليومي الكلي */
export function computeDayGoalPercent(
  entry: DailyWirdEntry | undefined,
  target: StudentTarget,
): number {
  if (!entry) return 0;
  const dayTotal = getEntryTotalPages(entry);
  return calcGoalPercent(dayTotal, getDailyCombinedGoal(target));
}

// يبدأ الأسبوع من يوم الأحد (index 0) لتطابق العرض العربي في السجل والتقويم
export function getWeekStartSunday(dateISO: string): Date {
  const date = parseISODate(dateISO);
  date.setDate(date.getDate() - date.getDay());
  return date;
}

/** كم أسبوعًا يفصل التاريخ عن الأسبوع الحالي (0 = الحالي) — يُستخدم عند اختيار يوم من التقويم */
export function getWeekOffsetForDate(dateISO: string, todayISO: string = getTodayISO()): number {
  const currentSunday = getWeekStartSunday(todayISO);
  const targetSunday = getWeekStartSunday(dateISO);
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  return Math.max(0, Math.round((currentSunday.getTime() - targetSunday.getTime()) / msPerWeek));
}

// يبني تواريخ الأسبوع بترتيب زمني تصاعدي (الأحد -> السبت أو اليوم الحالي)
function getWeekDatesByOffset(
  weekOffset: number,
  todayISO: string,
  entryByDate: Map<string, DailyWirdEntry>,
): { dates: string[]; weekStartISO: string; weekEndISO: string } {
  const currentSunday = getWeekStartSunday(todayISO);
  const weekStart = new Date(currentSunday);
  weekStart.setDate(currentSunday.getDate() - weekOffset * 7);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  const dates: string[] = [];
  for (let offset = 0; offset <= 6; offset++) {
    const dayDate = new Date(weekStart);
    dayDate.setDate(weekStart.getDate() + offset);
    const iso = formatDateISO(dayDate);
    // إخفاء الأيام المستقبلية في الأسبوع الحالي ما لم يكن فيها تسجيل مسبق
    if (weekOffset === 0 && iso > todayISO && !entryByDate.has(iso)) {
      continue;
    }
    dates.push(iso);
  }

  return {
    dates,
    weekStartISO: formatDateISO(weekStart),
    weekEndISO: formatDateISO(weekEnd),
  };
}

/** يبني ملخص أسبوع كامل (أيامه + مجاميعه) حسب بُعده عن الأسبوع الحالي */
export function buildWeekGroupByOffset(
  studentEntries: DailyWirdEntry[],
  weekOffset: number,
  todayISO: string = getTodayISO(),
): WeekHistoryGroup {
  const entryByDate = new Map<string, DailyWirdEntry>();
  for (const entry of studentEntries) {
    entryByDate.set(entry.date, entry);
  }

  const safeOffset = Math.max(0, weekOffset);
  const { dates, weekStartISO, weekEndISO } = getWeekDatesByOffset(
    safeOffset,
    todayISO,
    entryByDate,
  );

  let loggedDaysCount = 0;
  let hifzPages = 0;
  let reviewPages = 0;
  let totalPages = 0;

  for (const iso of dates) {
    const entry = entryByDate.get(iso);
    if (!entry) continue;
    const dayTotal = getEntryTotalPages(entry);
    if (dayTotal <= 0) continue;

    loggedDaysCount += 1;
    hifzPages += entry.hifz.completed ? entry.hifz.pages : 0;
    reviewPages += getEntryReviewPages(entry);
    totalPages += dayTotal;
  }

  const title =
    safeOffset === 0
      ? 'الأسبوع الحالي'
      : safeOffset === 1
        ? 'الأسبوع الماضي'
        : `أسبوع ${formatArabicDateShort(weekStartISO)}`;

  let availableDaysCount = 0;
  let unloggedAllowedDaysCount = 0;
  for (const iso of dates) {
    if (!isAllowedWirdDay(iso)) continue;
    availableDaysCount += 1;
    const entry = entryByDate.get(iso);
    if (!entry || getEntryTotalPages(entry) <= 0) {
      unloggedAllowedDaysCount += 1;
    }
  }

  return {
    weekKey: weekStartISO,
    weekOffset: safeOffset,
    title,
    rangeLabel: `${formatArabicDateShort(weekStartISO)} – ${formatArabicDateShort(weekEndISO)}`,
    isCurrentWeek: safeOffset === 0,
    dates,
    availableDaysCount,
    loggedDaysCount,
    unloggedDaysCount: unloggedAllowedDaysCount,
    hifzPages,
    reviewPages,
    totalPages,
  };
}

/** شبكة 7 أعمدة لشهر كامل تبدأ من يوم الأحد */
export function getMonthCalendarCells(year: number, monthIndex: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: CalendarCell[] = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push({ iso: null, dayNumber: null });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      iso: formatDateISO(new Date(year, monthIndex, day)),
      dayNumber: day,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ iso: null, dayNumber: null });
  }
  return cells;
}

export interface StreakCalculationResult {
  streakDays: number;
  /** هل وصلت السلسلة إلى أقدم تاريخ محمّل دون أن تنكسر؟ */
  reachedLoadedEdge: boolean;
}

// يحسب سلسلة الالتزام المتواصلة عبر أيام التسجيل (الأحد إلى الأربعاء) دون حد 60 يومًا
// يتوقف عند أول يوم تسجيل فائت أو عند أقدم تاريخ محمّل، ويُرجع هل وصل للحد المحمّل
export function computeStreakDays(
  dateSet: Set<string>,
  loadedSinceDate?: string,
  todayISO: string = getTodayISO(),
): StreakCalculationResult {
  if (dateSet.size === 0) {
    return { streakDays: 0, reachedLoadedEdge: false };
  }

  let oldestEntryDate: string | null = null;
  for (const d of dateSet) {
    if (oldestEntryDate === null || d < oldestEntryDate) {
      oldestEntryDate = d;
    }
  }

  const earliestBound =
    loadedSinceDate && oldestEntryDate
      ? loadedSinceDate < oldestEntryDate
        ? loadedSinceDate
        : oldestEntryDate
      : (loadedSinceDate ?? oldestEntryDate ?? todayISO);

  let streakDays = 0;
  const startOffset = !isAllowedWirdDay(todayISO) || dateSet.has(todayISO) ? 0 : 1;
  let cursor = shiftDateISO(todayISO, -startOffset);

  // حلقة بلا حد 60 يومًا (حد أمان 10 سنوات فقط لمنع الحلقات اللانهائية)
  for (let guard = 0; guard < 3660 && cursor >= earliestBound; guard++) {
    if (!isAllowedWirdDay(cursor)) {
      if (dateSet.has(cursor)) streakDays++;
      cursor = shiftDateISO(cursor, -1);
      continue;
    }
    if (!dateSet.has(cursor)) {
      return { streakDays, reachedLoadedEdge: false };
    }
    streakDays++;
    cursor = shiftDateISO(cursor, -1);
  }

  return {
    streakDays,
    reachedLoadedEdge: Boolean(loadedSinceDate && streakDays > 0),
  };
}

// يحسب أطول سلسلة التزام متواصلة حققها الطالب عبر أيام التسجيل (مع تجاوز أيام الراحة)
function computeBestStreakDays(dateSet: Set<string>): number {
  if (dateSet.size === 0) return 0;
  const sortedAsc = Array.from(dateSet).sort();
  const firstDate = sortedAsc[0];
  const lastDate = sortedAsc[sortedAsc.length - 1];
  let best = 0;
  let current = 0;
  let cursor = firstDate;
  for (let guard = 0; guard < 3660 && cursor <= lastDate; guard++) {
    if (!isAllowedWirdDay(cursor)) {
      if (dateSet.has(cursor)) {
        current++;
        if (current > best) best = current;
      }
    } else if (dateSet.has(cursor)) {
      current++;
      if (current > best) best = current;
    } else {
      current = 0;
    }
    cursor = shiftDateISO(cursor, 1);
  }
  return best;
}

// يحسب الإجماليات التراكمية بينما تُحسب نسب الإنجاز بناءً على اليوم المحدد فقط
export function computeStudentStats(
  student: StudentProfile,
  allEntries: DailyWirdEntry[],
  referenceDateISO: string = getTodayISO(),
  loadedSinceDate?: string,
  todayISO: string = getTodayISO(),
): StudentStats {
  const studentEntries = allEntries.filter((e) => e.studentId === student.id);

  let hifzPages = 0;
  let dabtPages = 0;
  let majorReviewPages = 0;
  let minorReviewPages = 0;
  let selectedDayHifzPages = 0;
  let selectedDayDabtPages = 0;
  let selectedDayMajorReviewPages = 0;
  let selectedDayMinorReviewPages = 0;
  const dateSet = new Set<string>();

  for (const entry of studentEntries) {
    const hifz = entry.hifz.completed ? entry.hifz.pages : 0;
    const dabt = entry.dabt.completed ? entry.dabt.pages : 0;
    const major = entry.majorReview.completed ? entry.majorReview.pages : 0;
    const minor = entry.minorReview.completed ? entry.minorReview.pages : 0;
    const review = dabt + major + minor;

    if (hifz + review > 0) {
      dateSet.add(entry.date);
    }

    if (entry.date === referenceDateISO) {
      selectedDayHifzPages = hifz;
      selectedDayDabtPages = dabt;
      selectedDayMajorReviewPages = major;
      selectedDayMinorReviewPages = minor;
    }

    hifzPages += hifz;
    dabtPages += dabt;
    majorReviewPages += major;
    minorReviewPages += minor;
  }

  const totalReviewPages = dabtPages + majorReviewPages + minorReviewPages;
  const totalPages = hifzPages + totalReviewPages;
  const selectedDayReviewPages =
    selectedDayDabtPages + selectedDayMajorReviewPages + selectedDayMinorReviewPages;
  const selectedDayTotalPages = selectedDayHifzPages + selectedDayReviewPages;
  const sortedDates = Array.from(dateSet).sort().reverse();

  const hifzGoal = Math.max(0, student.target.totalHifzPages);
  const dabtGoal = Math.max(0, student.target.dabtPages ?? 0);
  const majorGoal = Math.max(0, student.target.majorReviewPages ?? 0);
  const minorGoal = Math.max(0, student.target.minorReviewPages ?? 0);
  const reviewGoal = getTargetReviewTotal(student.target);
  const combinedGoal = hifzGoal + reviewGoal;

  const streakResult = computeStreakDays(dateSet, loadedSinceDate, todayISO);

  return {
    studentId: student.id,
    hifzPages,
    dabtPages,
    majorReviewPages,
    minorReviewPages,
    totalReviewPages,
    totalPages,
    daysLogged: dateSet.size,
    streakDays: streakResult.streakDays,
    bestStreakDays: computeBestStreakDays(dateSet),
    streakReachedLoadedEdge: streakResult.reachedLoadedEdge,
    lastLoggedDate: sortedDates[0] ?? null,
    loggedOnSelectedDate: dateSet.has(referenceDateISO),
    selectedDayHifzPages,
    selectedDayDabtPages,
    selectedDayMajorReviewPages,
    selectedDayMinorReviewPages,
    selectedDayReviewPages,
    selectedDayTotalPages,
    goalCompletionPercent: calcGoalPercent(selectedDayTotalPages, combinedGoal),
    hifzPercent: calcGoalPercent(selectedDayHifzPages, hifzGoal),
    dabtPercent: calcGoalPercent(selectedDayDabtPages, dabtGoal),
    majorReviewPercent: calcGoalPercent(selectedDayMajorReviewPages, majorGoal),
    minorReviewPercent: calcGoalPercent(selectedDayMinorReviewPages, minorGoal),
    reviewPercent: calcGoalPercent(selectedDayReviewPages, reviewGoal),
  };
}

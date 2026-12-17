/**
 * حسابات لوحة المشرف الموحدة: مقاييس الفترات (اليوم / الأسبوع / الكل)،
 * الترتيب مع معالجة التعادل (2=)، والالتزام الأسبوعي المبني على دالة getDayStatus الموحدة.
 */
import {
  DailyWirdEntry,
  StudentProfile,
  StudentStats,
  StudentTarget,
  WeeklyDeadlineSettings,
} from '../types';
import {
  DayRecordingStatus,
  getDayStatus,
  getWeekAllowedDates,
  getWeekSundayISO,
} from './wirdDeadline';
import { diffDaysISO } from './wirdFormat';
import {
  computeStudentStats,
  getDailyCombinedGoal,
  getEntryReviewPages,
  getEntryTotalPages,
} from './wirdStats';
import { getStudentEffectiveTargetForDate } from './circleTargetMemory';

export type SupervisorPeriod = 'day' | 'week' | 'all';
export type SortMetric = 'total' | 'hifz' | 'review' | 'goal';

export interface PeriodMetrics {
  hifz: number;
  dabt: number;
  majorReview: number;
  minorReview: number;
  review: number;
  total: number;
  goalPages: number;
  goalPercent: number;
  loggedDays: number;
}

export interface SupervisorStudentRow {
  student: StudentProfile;
  stats: StudentStats;
  selectedDateEntry?: DailyWirdEntry;
  selectedDayStatus: DayRecordingStatus;
  dayMetrics: PeriodMetrics;
  weekMetrics: PeriodMetrics;
  allMetrics: PeriodMetrics;
  /** أيام التسجيل المطلوبة في الأسبوع الحالي ولم يُسجّل فيها الطالب بعد */
  weekMissingDates: string[];
  weekHasLateException: boolean;
  daysSinceLastLog: number | null;
}

export interface RankedStudentRow extends SupervisorStudentRow {
  rank: number;
  isTied: boolean;
  rankLabel: string;
  metricValue: number;
}

function calcPercent(achieved: number, goal: number): number {
  if (goal <= 0 || achieved <= 0) return 0;
  return Math.round((achieved / goal) * 100);
}

export function getPeriodMetrics(
  row: SupervisorStudentRow,
  period: SupervisorPeriod,
): PeriodMetrics {
  if (period === 'day') return row.dayMetrics;
  if (period === 'week') return row.weekMetrics;
  return row.allMetrics;
}

export function buildSupervisorStudentRows(params: {
  students: StudentProfile[];
  entries: DailyWirdEntry[];
  referenceDate: string;
  todayISO: string;
  requiredDatesSoFar: string[];
  now: Date;
  deadlineSettings: WeeklyDeadlineSettings;
  hasLateException: (studentId: string, dateISO: string) => boolean;
}): SupervisorStudentRow[] {
  const {
    students,
    entries,
    referenceDate,
    todayISO,
    requiredDatesSoFar,
    now,
    deadlineSettings,
    hasLateException,
  } = params;

  const weekSundayISO = getWeekSundayISO(referenceDate);
  const weekAllowedDates = getWeekAllowedDates(weekSundayISO);
  const weekAllowedSet = new Set(weekAllowedDates);
  const weekRequiredDates =
    weekSundayISO === getWeekSundayISO(todayISO)
      ? requiredDatesSoFar
      : weekAllowedDates.filter((d) => d <= todayISO);
  const cutoffDow = deadlineSettings.cutoffDayOfWeek ?? 4;
  const cutoffTime = deadlineSettings.cutoffTime || '16:00';
  const timeZone = deadlineSettings.timeZone || 'Asia/Riyadh';

  const entriesByStudent = new Map<string, DailyWirdEntry[]>();
  for (const e of entries) {
    if (getEntryTotalPages(e) <= 0) continue;
    const list = entriesByStudent.get(e.studentId);
    if (list) list.push(e);
    else entriesByStudent.set(e.studentId, [e]);
  }

  return students.map((student) => {
    const studentEntries = entriesByStudent.get(student.id) ?? [];
    const entryByDate = new Map<string, DailyWirdEntry>();
    for (const e of studentEntries) entryByDate.set(e.date, e);

    const stats = computeStudentStats(student, studentEntries, referenceDate);
    const selectedDateEntry = entryByDate.get(referenceDate);
    const selectedDayStatus = getDayStatus(referenceDate, now, {
      isRegistered: Boolean(selectedDateEntry && getEntryTotalPages(selectedDateEntry) > 0),
      hasLateException: hasLateException(student.id, referenceDate),
      cutoffDayOfWeek: cutoffDow,
      cutoffTime,
      timeZone,
    });

    const dailyGoal = getDailyCombinedGoal(
      getStudentEffectiveTargetForDate(student, referenceDate),
    );
    // هدف الأسبوع = الهدف اليومي الفعلي لذلك الأسبوع × 4 (الأحد إلى الأربعاء)
    const weekDailyGoal = getDailyCombinedGoal(
      getStudentEffectiveTargetForDate(student, weekSundayISO),
    );
    const weeklyGoal = weekDailyGoal * 4;

    const dayHifz = selectedDateEntry?.hifz.completed ? selectedDateEntry.hifz.pages : 0;
    const dayDabt = selectedDateEntry?.dabt.completed ? selectedDateEntry.dabt.pages : 0;
    const dayMajor = selectedDateEntry?.majorReview.completed
      ? selectedDateEntry.majorReview.pages
      : 0;
    const dayMinor = selectedDateEntry?.minorReview.completed
      ? selectedDateEntry.minorReview.pages
      : 0;
    const dayReview = dayDabt + dayMajor + dayMinor;
    const dayTotal = dayHifz + dayReview;

    const dayMetrics: PeriodMetrics = {
      hifz: dayHifz,
      dabt: dayDabt,
      majorReview: dayMajor,
      minorReview: dayMinor,
      review: dayReview,
      total: dayTotal,
      goalPages: dailyGoal,
      goalPercent: calcPercent(dayTotal, dailyGoal),
      loggedDays: dayTotal > 0 ? 1 : 0,
    };

    let weekHifz = 0;
    let weekDabt = 0;
    let weekMajor = 0;
    let weekMinor = 0;
    let weekLoggedDays = 0;

    for (const e of studentEntries) {
      if (!weekAllowedSet.has(e.date)) continue;
      const t = getEntryTotalPages(e);
      if (t <= 0) continue;
      weekLoggedDays += 1;
      weekHifz += e.hifz.completed ? e.hifz.pages : 0;
      weekDabt += e.dabt.completed ? e.dabt.pages : 0;
      weekMajor += e.majorReview.completed ? e.majorReview.pages : 0;
      weekMinor += e.minorReview.completed ? e.minorReview.pages : 0;
    }
    const weekReview = weekDabt + weekMajor + weekMinor;
    const weekTotal = weekHifz + weekReview;

    const weekMetrics: PeriodMetrics = {
      hifz: weekHifz,
      dabt: weekDabt,
      majorReview: weekMajor,
      minorReview: weekMinor,
      review: weekReview,
      total: weekTotal,
      goalPages: weeklyGoal,
      goalPercent: calcPercent(weekTotal, weeklyGoal),
      loggedDays: weekLoggedDays,
    };

    let allGoal = 0;
    for (const e of studentEntries) {
      allGoal += getDailyCombinedGoal(getStudentEffectiveTargetForDate(student, e.date));
    }
    if (allGoal <= 0) allGoal = dailyGoal;
    const allMetrics: PeriodMetrics = {
      hifz: stats.hifzPages,
      dabt: stats.dabtPages,
      majorReview: stats.majorReviewPages,
      minorReview: stats.minorReviewPages,
      review: stats.totalReviewPages,
      total: stats.totalPages,
      goalPages: allGoal,
      goalPercent: stats.totalPages > 0 ? calcPercent(stats.totalPages, allGoal) : 0,
      loggedDays: stats.daysLogged,
    };

    const weekMissingDates = weekRequiredDates.filter((d) => !entryByDate.has(d));
    const weekHasLateException = weekMissingDates.some((d) => hasLateException(student.id, d));

    const daysSinceLastLog = stats.lastLoggedDate
      ? diffDaysISO(stats.lastLoggedDate, todayISO)
      : null;

    return {
      student,
      stats,
      selectedDateEntry,
      selectedDayStatus,
      dayMetrics,
      weekMetrics,
      allMetrics,
      weekMissingDates,
      weekHasLateException,
      daysSinceLastLog,
    };
  });
}

function extractSortValue(m: PeriodMetrics, metric: SortMetric): number {
  if (metric === 'hifz') return Math.round(m.hifz * 10) / 10;
  if (metric === 'review') return Math.round(m.review * 10) / 10;
  if (metric === 'goal') return m.goalPercent;
  return Math.round(m.total * 10) / 10;
}

export function buildRankedRows(
  rows: SupervisorStudentRow[],
  period: SupervisorPeriod,
  sortMetric: SortMetric,
): {
  ranked: RankedStudentRow[];
  loggedInPeriodCount: number;
  hasDifferentiation: boolean;
} {
  const sorted = [...rows].sort((a, b) => {
    const ma = getPeriodMetrics(a, period);
    const mb = getPeriodMetrics(b, period);

    // أصحاب التسجيل في الفترة يظهرون دائمًا أولًا
    const aHas = ma.total > 0 ? 1 : 0;
    const bHas = mb.total > 0 ? 1 : 0;
    if (aHas !== bHas) return bHas - aHas;

    const va = extractSortValue(ma, sortMetric);
    const vb = extractSortValue(mb, sortMetric);
    if (vb !== va) return vb - va;

    if (mb.total !== ma.total) return mb.total - ma.total;
    return a.student.name.localeCompare(b.student.name, 'ar');
  });

  const values = sorted.map((row) => extractSortValue(getPeriodMetrics(row, period), sortMetric));
  const valueCounts = new Map<number, number>();
  for (const v of values) {
    valueCounts.set(v, (valueCounts.get(v) ?? 0) + 1);
  }

  let currentRank = 1;
  const ranked: RankedStudentRow[] = sorted.map((row, idx) => {
    const val = values[idx];
    if (idx > 0 && val !== values[idx - 1]) {
      currentRank = idx + 1;
    }
    const isTied = (valueCounts.get(val) ?? 0) > 1;
    return {
      ...row,
      rank: currentRank,
      isTied,
      rankLabel: isTied ? `${currentRank}=` : `${currentRank}`,
      metricValue: val,
    };
  });

  const loggedInPeriodCount = sorted.filter((r) => getPeriodMetrics(r, period).total > 0).length;
  const positiveValues = new Set(values.filter((v) => v > 0));
  // تفعيل ألوان المراتب للثلاثة الأوائل عند وجود تفاوت فعلي فقط
  const hasDifferentiation =
    loggedInPeriodCount > 0 && (positiveValues.size > 1 || loggedInPeriodCount < rows.length);

  return { ranked, loggedInPeriodCount, hasDifferentiation };
}

/**
 * الالتزام الأسبوعي = الأيام المسجّلة ÷ (عدد أيام التسجيل المطلوبة حتى الآن × عدد الطلاب)
 * ويُستبعد من المقام أي يوم راحة أو يوم لم يحن بعد.
 */
export function computeWeeklyCommitmentPercent(
  rows: SupervisorStudentRow[],
  requiredDaysCount: number,
): number {
  const denom = Math.max(0, requiredDaysCount) * rows.length;
  if (denom <= 0) return 0;
  let totalLoggedDays = 0;
  for (const row of rows) {
    totalLoggedDays += Math.min(requiredDaysCount, row.weekMetrics.loggedDays);
  }
  return Math.min(100, Math.round((totalLoggedDays / denom) * 100));
}

export function sumCirclePeriodBreakdown(
  rows: SupervisorStudentRow[],
  period: SupervisorPeriod,
): {
  hifz: number;
  dabt: number;
  majorReview: number;
  minorReview: number;
  review: number;
  total: number;
} {
  let hifz = 0;
  let dabt = 0;
  let majorReview = 0;
  let minorReview = 0;
  let review = 0;
  let total = 0;

  for (const row of rows) {
    const m = getPeriodMetrics(row, period);
    hifz += m.hifz;
    dabt += m.dabt;
    majorReview += m.majorReview;
    minorReview += m.minorReview;
    review += m.review;
    total += m.total;
  }

  return { hifz, dabt, majorReview, minorReview, review, total };
}

export function isTargetCustomized(target: StudentTarget, defaultTarget: StudentTarget): boolean {
  const sameHifz =
    Math.round(target.totalHifzPages * 100) === Math.round(defaultTarget.totalHifzPages * 100);
  const sameDabt =
    Math.round((target.dabtPages ?? 0) * 100) === Math.round((defaultTarget.dabtPages ?? 0) * 100);
  const sameMajor =
    Math.round((target.majorReviewPages ?? 0) * 100) ===
    Math.round((defaultTarget.majorReviewPages ?? 0) * 100);
  const sameMinor =
    Math.round((target.minorReviewPages ?? 0) * 100) ===
    Math.round((defaultTarget.minorReviewPages ?? 0) * 100);
  return !(sameHifz && sameDabt && sameMajor && sameMinor);
}

export function getEntryReviewSummary(entry: DailyWirdEntry): number {
  return getEntryReviewPages(entry);
}

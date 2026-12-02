import {
  DailyWirdEntry,
  StudentProfile,
  StudentStats,
  StudentTarget,
  WirdCategoryItem,
} from '../types';

export function formatWirdCategoryRange(item?: WirdCategoryItem): string | null {
  if (!item || !item.completed) return null;
  if (item.startVerse && item.endVerse) {
    const s = item.startVerse;
    const e = item.endVerse;
    if (s.verseId === e.verseId) {
      return `سورة ${s.chapterNameArabic} (آية ${s.verseNumber})`;
    }
    if (s.chapterId === e.chapterId) {
      return `سورة ${s.chapterNameArabic} (آية ${s.verseNumber} – ${e.verseNumber})`;
    }
    return `من ${s.chapterNameArabic} (${s.verseNumber}) إلى ${e.chapterNameArabic} (${e.verseNumber})`;
  }
  if (item.note && item.note.trim()) {
    return item.note.trim();
  }
  return null;
}

export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function getRelativeDateISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return formatDateISO(d);
}

const ARABIC_DAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_DAYS_SHORT = [
  'أحد',
  'إثنين',
  'ثلاثاء',
  'أربعاء',
  'خميس',
  'جمعة',
  'سبت',
];

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatArabicDateFull(dateStr: string): string {
  const date = parseISODate(dateStr);
  const dayName = ARABIC_DAYS[date.getDay()];
  const dayNum = date.getDate();
  const monthName = ARABIC_MONTHS[date.getMonth()];
  return `${dayName}، ${dayNum} ${monthName}`;
}

export function formatArabicDateShort(dateStr: string): string {
  const date = parseISODate(dateStr);
  return `${date.getDate()} ${ARABIC_MONTHS[date.getMonth()]}`;
}

export function getArabicDayShort(dateStr: string): string {
  const date = parseISODate(dateStr);
  return ARABIC_DAYS_SHORT[date.getDay()];
}

export function getDayNumber(dateStr: string): number {
  return parseISODate(dateStr).getDate();
}

export function formatPages(num: number): string {
  const rounded = Math.round(num * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return String(rounded);
}

export function getLastNDates(count: number, endDateISO?: string): string[] {
  const end = endDateISO ? parseISODate(endDateISO) : new Date();
  const list: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    list.push(formatDateISO(d));
  }
  return list;
}

export interface WeekHistoryGroup {
  weekKey: string;
  weekOffset: number;
  title: string;
  rangeLabel: string;
  isCurrentWeek: boolean;
  dates: string[];
  loggedDaysCount: number;
  unloggedDaysCount: number;
  hifzPages: number;
  reviewPages: number;
  totalPages: number;
}

export function getWeekStartSunday(dateISO: string): Date {
  const d = parseISODate(dateISO);
  const day = d.getDay(); // 0 = Sunday, 6 = Saturday
  d.setDate(d.getDate() - day);
  return d;
}

export function getWeekOffsetForDate(
  dateISO: string,
  todayISO: string = getTodayISO()
): number {
  const currentSunday = getWeekStartSunday(todayISO);
  const targetSunday = getWeekStartSunday(dateISO);
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  return Math.max(
    0,
    Math.round((currentSunday.getTime() - targetSunday.getTime()) / msPerWeek)
  );
}

export function buildWeekGroupByOffset(
  studentEntries: DailyWirdEntry[],
  weekOffset: number,
  todayISO: string = getTodayISO()
): WeekHistoryGroup {
  const entryByDate = new Map<string, DailyWirdEntry>();
  for (const entry of studentEntries) {
    entryByDate.set(entry.date, entry);
  }

  const safeOffset = Math.max(0, weekOffset);
  const currentSunday = getWeekStartSunday(todayISO);
  const weekStart = new Date(currentSunday);
  weekStart.setDate(currentSunday.getDate() - safeOffset * 7);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  const weekStartISO = formatDateISO(weekStart);
  const weekEndISO = formatDateISO(weekEnd);

  // Chronological order: Sunday (oldest) -> Saturday / Today (newest)
  const dates: string[] = [];
  for (let offset = 0; offset <= 6; offset++) {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + offset);
    const iso = formatDateISO(d);
    if (safeOffset === 0 && iso > todayISO && !entryByDate.has(iso)) {
      continue;
    }
    dates.push(iso);
  }

  let loggedDaysCount = 0;
  let hifzPages = 0;
  let reviewPages = 0;
  let totalPages = 0;

  for (const iso of dates) {
    const entry = entryByDate.get(iso);
    if (!entry) continue;
    const dayTotal = getEntryTotalPages(entry);
    if (dayTotal > 0) {
      loggedDaysCount += 1;
      hifzPages += entry.hifz.completed ? entry.hifz.pages : 0;
      reviewPages += getEntryReviewPages(entry);
      totalPages += dayTotal;
    }
  }

  const title =
    safeOffset === 0
      ? 'الأسبوع الحالي'
      : safeOffset === 1
      ? 'الأسبوع الماضي'
      : `أسبوع ${formatArabicDateShort(weekStartISO)}`;

  const rangeLabel = `${formatArabicDateShort(weekStartISO)} – ${formatArabicDateShort(weekEndISO)}`;

  return {
    weekKey: weekStartISO,
    weekOffset: safeOffset,
    title,
    rangeLabel,
    isCurrentWeek: safeOffset === 0,
    dates,
    loggedDaysCount,
    unloggedDaysCount: Math.max(0, dates.length - loggedDaysCount),
    hifzPages,
    reviewPages,
    totalPages,
  };
}

export function formatArabicMonthYear(year: number, monthIndex: number): string {
  return `${ARABIC_MONTHS[monthIndex] ?? ''} ${year}`;
}

export interface CalendarCell {
  iso: string | null;
  dayNumber: number | null;
}

export function getMonthCalendarCells(
  year: number,
  monthIndex: number
): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0 = Sunday
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: CalendarCell[] = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push({ iso: null, dayNumber: null });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthIndex, day);
    cells.push({
      iso: formatDateISO(d),
      dayNumber: day,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ iso: null, dayNumber: null });
  }
  return cells;
}

export function getEntryTotalPages(entry: DailyWirdEntry): number {
  return (
    (entry.hifz.completed ? entry.hifz.pages : 0) +
    (entry.dabt.completed ? entry.dabt.pages : 0) +
    (entry.majorReview.completed ? entry.majorReview.pages : 0) +
    (entry.minorReview.completed ? entry.minorReview.pages : 0)
  );
}

export function getEntryReviewPages(entry: DailyWirdEntry): number {
  return (
    (entry.dabt.completed ? entry.dabt.pages : 0) +
    (entry.majorReview.completed ? entry.majorReview.pages : 0) +
    (entry.minorReview.completed ? entry.minorReview.pages : 0)
  );
}

export function getDailyCombinedGoal(target: StudentTarget): number {
  return Math.max(target.totalHifzPages + target.totalReviewPages, 1);
}

export function computeDayGoalPercent(
  entry: DailyWirdEntry | undefined,
  target: StudentTarget
): number {
  if (!entry) return 0;
  const dayTotal = getEntryTotalPages(entry);
  if (dayTotal <= 0) return 0;
  const combinedGoal = getDailyCombinedGoal(target);
  return Math.min(100, Math.round((dayTotal / combinedGoal) * 100));
}

export function computeStudentStats(
  student: StudentProfile,
  allEntries: DailyWirdEntry[],
  referenceDateISO: string = getTodayISO()
): StudentStats {
  const studentEntries = allEntries.filter((e) => e.studentId === student.id);

  let hifzPages = 0;
  let dabtPages = 0;
  let majorReviewPages = 0;
  let minorReviewPages = 0;

  let selectedDayHifzPages = 0;
  let selectedDayReviewPages = 0;

  const dateSet = new Set<string>();

  for (const entry of studentEntries) {
    const h = entry.hifz.completed ? entry.hifz.pages : 0;
    const d = entry.dabt.completed ? entry.dabt.pages : 0;
    const maj = entry.majorReview.completed ? entry.majorReview.pages : 0;
    const min = entry.minorReview.completed ? entry.minorReview.pages : 0;

    if (h + d + maj + min > 0) {
      dateSet.add(entry.date);
    }

    if (entry.date === referenceDateISO) {
      selectedDayHifzPages = h;
      selectedDayReviewPages = d + maj + min;
    }

    hifzPages += h;
    dabtPages += d;
    majorReviewPages += maj;
    minorReviewPages += min;
  }

  const totalReviewPages = dabtPages + majorReviewPages + minorReviewPages;
  const totalPages = hifzPages + totalReviewPages;
  const selectedDayTotalPages = selectedDayHifzPages + selectedDayReviewPages;

  const sortedDates = Array.from(dateSet).sort().reverse();
  const lastLoggedDate = sortedDates[0] ?? null;
  const loggedOnSelectedDate = dateSet.has(referenceDateISO);

  // Calculate consecutive streak ending today or yesterday
  let streakDays = 0;
  const todayStr = getTodayISO();
  const startOffset = dateSet.has(todayStr) ? 0 : 1;
  for (let i = startOffset; i < 60; i++) {
    const checkDate = getRelativeDateISO(i);
    if (dateSet.has(checkDate)) {
      streakDays++;
    } else {
      break;
    }
  }

  const hifzGoal = Math.max(student.target.totalHifzPages, 1);
  const reviewGoal = Math.max(student.target.totalReviewPages, 1);
  const combinedGoal = hifzGoal + reviewGoal;

  // Compute percentages separately for the selected day (referenceDateISO)
  const hifzPercent = Math.min(
    100,
    Math.round((selectedDayHifzPages / hifzGoal) * 100)
  );
  const reviewPercent = Math.min(
    100,
    Math.round((selectedDayReviewPages / reviewGoal) * 100)
  );
  const goalCompletionPercent = Math.min(
    100,
    Math.round((selectedDayTotalPages / combinedGoal) * 100)
  );

  return {
    studentId: student.id,
    hifzPages,
    dabtPages,
    majorReviewPages,
    minorReviewPages,
    totalReviewPages,
    totalPages,
    daysLogged: dateSet.size,
    streakDays,
    lastLoggedDate,
    loggedOnSelectedDate,
    selectedDayHifzPages,
    selectedDayReviewPages,
    selectedDayTotalPages,
    goalCompletionPercent,
    hifzPercent,
    reviewPercent,
  };
}

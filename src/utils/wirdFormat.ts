/**
 * دوال نقية (Pure functions) للتنسيق: التواريخ بالعربية، الأرقام، ونطاقات السور والآيات.
 *
 * التواريخ في التطبيق كلها نصوص بصيغة "YYYY-MM-DD" (ISO) بالتوقيت المحلي،
 * لأنها سهلة المقارنة كنصوص ('2026-01-02' < '2026-01-10') وسهلة الحفظ.
 */
import { VerseSelection, WirdCategoryItem } from '../types';

const ARABIC_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const ARABIC_DAYS_SHORT = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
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

// ─────────────────────────── نطاقات الآيات ───────────────────────────

/** نص نطاق آيات مقروء، مثل: «سورة البقرة (آية 1 – 5)» */
export function formatVerseRange(start: VerseSelection, end: VerseSelection): string {
  if (start.verseId === end.verseId) {
    return `سورة ${start.chapterNameArabic} (آية ${start.verseNumber})`;
  }
  if (start.chapterId === end.chapterId) {
    return `سورة ${start.chapterNameArabic} (آية ${start.verseNumber} – ${end.verseNumber})`;
  }
  return `من ${start.chapterNameArabic} (${start.verseNumber}) إلى ${end.chapterNameArabic} (${end.verseNumber})`;
}

/** نص خانة ورد: نطاق الآيات إن وُجد، وإلا الملاحظة النصية، وإلا null */
export function formatWirdCategoryRange(item?: WirdCategoryItem): string | null {
  if (!item || !item.completed) return null;
  if (item.startVerse && item.endVerse) {
    return formatVerseRange(item.startVerse, item.endVerse);
  }
  return item.note?.trim() || null;
}

// ─────────────────────────── التواريخ ───────────────────────────

/** Date → "YYYY-MM-DD" بالتوقيت المحلي (وليس UTC كما تفعل toISOString) */
export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** "YYYY-MM-DD" → Date بالتوقيت المحلي */
export function parseISODate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

/** تاريخ قبل عدد من الأيام من اليوم (0 = اليوم، 1 = أمس ...) */
export function getRelativeDateISO(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return formatDateISO(date);
}

/** آخر N أيام تنتهي بـ endDateISO، مرتبة من الأحدث إلى الأقدم */
export function getLastNDates(count: number, endDateISO?: string): string[] {
  const end = endDateISO ? parseISODate(endDateISO) : new Date();
  const list: string[] = [];
  for (let i = 0; i < count; i++) {
    const date = new Date(end);
    date.setDate(end.getDate() - i);
    list.push(formatDateISO(date));
  }
  return list;
}

/** مثال: «الأحد، 5 ديسمبر» */
export function formatArabicDateFull(dateStr: string): string {
  const date = parseISODate(dateStr);
  return `${ARABIC_DAYS[date.getDay()]}، ${date.getDate()} ${ARABIC_MONTHS[date.getMonth()]}`;
}

/** مثال: «5 ديسمبر» */
export function formatArabicDateShort(dateStr: string): string {
  const date = parseISODate(dateStr);
  return `${date.getDate()} ${ARABIC_MONTHS[date.getMonth()]}`;
}

/** مثال: «ديسمبر 2026» */
export function formatArabicMonthYear(year: number, monthIndex: number): string {
  return `${ARABIC_MONTHS[monthIndex] ?? ''} ${year}`;
}

/** مثال: «أحد» */
export function getArabicDayShort(dateStr: string): string {
  return ARABIC_DAYS_SHORT[parseISODate(dateStr).getDay()];
}

export function getDayNumber(dateStr: string): number {
  return parseISODate(dateStr).getDate();
}

// ─────────────────────────── الأرقام ───────────────────────────

/** تقريب الصفحات لمنزلتين عشريتين (مثل 1.33) لتفادي أرقام طويلة في الواجهة */
export function formatPages(num: number): string {
  return String(Math.round(num * 100) / 100);
}

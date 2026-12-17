/**
 * دوال نقية لتنسيق التواريخ العربية والأرقام ونطاقات السور والآيات في تطبيق ورد.
 */
/**
 * دوال نقية لتنسيق التواريخ العربية والأرقام ونطاقات السور والآيات في تطبيق ورد.
 */
/**
 * دوال نقية (Pure functions) للتنسيق: التواريخ بالعربية، وصيغ الأعداد العربية، ونطاقات السور والآيات.
 * || التواريخ في التطبيق كلها نصوص بصيغة "YYYY-MM-DD" بالتوقيت المحلي،
 * لأنها سهلة المقارنة كنصوص ('2026-01-02' < '2026-01-10') وسهلة الحفظ.
 */
import { WirdCategoryItem } from '../types';

const ARABIC_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const ARABIC_DAYS_SHORT = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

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

/** نص نطاق آيات مقروء، مثل: «سورة البقرة (آية 1 – 5)» أو «من البقرة (250) إلى آل عمران (5)» */
export function formatSingleVerseRange(
  start: NonNullable<WirdCategoryItem['startVerse']>,
  end: NonNullable<WirdCategoryItem['endVerse']>,
): string {
  if (start.verseId === end.verseId) {
    return `سورة ${start.chapterNameArabic} (آية ${start.verseNumber})`;
  }
  if (start.chapterId === end.chapterId) {
    return `سورة ${start.chapterNameArabic} (آية ${start.verseNumber} – ${end.verseNumber})`;
  }
  return `من ${start.chapterNameArabic} (${start.verseNumber}) إلى ${end.chapterNameArabic} (${end.verseNumber})`;
}

// صياغة عربية طبيعية لعدد الصفحات في جملة الهدف اليومي (مثل: صفحة واحدة، صفحتين، 5 صفحات، 60 صفحة)
export function formatArabicPagesPhrase(pages: number): string {
  const rounded = Math.round(pages * 100) / 100;
  if (rounded === 1) return 'صفحة واحدة';
  if (rounded === 2) return 'صفحتين';
  if (Number.isInteger(rounded) && rounded >= 3 && rounded <= 10) {
    return `${rounded} صفحات`;
  }
  return `${rounded} صفحة`;
}

// صياغة عربية سليمة لعدد الأيام (يوم واحد، يومان/يومين، 3 أيام، 11 يومًا)
export function formatArabicDays(count: number, caseForm: 'nom' | 'gen' = 'nom'): string {
  const n = Math.max(0, Math.floor(count));
  if (n === 0) return '0 أيام';
  if (n === 1) return 'يوم واحد';
  if (n === 2) return caseForm === 'gen' ? 'يومين' : 'يومان';
  if (n <= 10) return `${n} أيام`;
  return `${n} يومًا`;
}

// صياغة عربية سليمة لعدد الأيام غير المسجّلة (مثل: يوم واحد لم يُسجَّل، 5 أيام لم تُسجَّل)
export function formatUnloggedDaysArabic(count: number): string {
  const n = Math.max(0, Math.floor(count));
  if (n === 1) return 'يوم واحد لم يُسجَّل';
  if (n === 2) return 'يومان لم يُسجَّلا';
  if (n >= 3 && n <= 10) return `${n} أيام لم تُسجَّل`;
  return `${n} يومًا لم تُسجَّل`;
}

// صياغة عربية سليمة لعدد الطلاب (طالب واحد، طالبان/طالبين، 3 طلاب، 54 طالباً)
export function formatArabicStudents(count: number, caseForm: 'nom' | 'gen' = 'nom'): string {
  const n = Math.max(0, Math.floor(count));
  if (n === 0) return '0 طلاب';
  if (n === 1) return 'طالب واحد';
  if (n === 2) return caseForm === 'gen' ? 'طالبين' : 'طالبان';
  if (n <= 10) return `${n} طلاب`;
  return `${n} طالباً`;
}

// تقريب الصفحات لمنزلة عشرية واحدة لعرض موجز وموحّد في لوحة المشرف
export function formatPagesOneDecimal(num: number): string {
  const rounded = Math.round(num * 10) / 10;
  return String(rounded);
}

// حساب الفرق بالأيام بين تاريخين بصيغة YYYY-MM-DD
export function diffDaysISO(fromDateISO: string, toDateISO: string): number {
  const [y1, m1, d1] = fromDateISO.split('-').map(Number);
  const [y2, m2, d2] = toDateISO.split('-').map(Number);
  if (!y1 || !y2) return 0;
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.max(0, Math.round((t2 - t1) / 86400000));
}

export function formatDaysAgoArabic(days: number): string {
  const n = Math.max(0, Math.floor(days));
  if (n === 0) return 'اليوم';
  if (n === 1) return 'قبل يوم واحد';
  if (n === 2) return 'قبل يومين';
  if (n <= 10) return `قبل ${n} أيام`;
  return `قبل ${n} يوماً`;
}

// يعرض نطاق السورة والآيات (أو النطاقات المتعددة) أولًا إن وجد، وإلا يعرض الملاحظة النصية إن وُجدت
export function formatWirdCategoryRange(item?: WirdCategoryItem): string | null {
  if (!item || !item.completed) return null;
  if (item.ranges && item.ranges.length > 0) {
    return item.ranges.map((r) => formatSingleVerseRange(r.startVerse, r.endVerse)).join(' + ');
  }
  if (item.startVerse && item.endVerse) {
    return formatSingleVerseRange(item.startVerse, item.endVerse);
  }
  if (item.note && item.note.trim()) {
    return item.note.trim();
  }
  return null;
}

/** Date ← "YYYY-MM-DD" بالتوقيت المحلي (وليس UTC كما تفعل toISOString) */
export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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

/** "YYYY-MM-DD" ← Date بالتوقيت المحلي */
export function parseISODate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

/** مثال: «الأحد، 5 ديسمبر» */
export function formatArabicDateFull(dateStr: string): string {
  const date = parseISODate(dateStr);
  const dayName = ARABIC_DAYS[date.getDay()];
  const dayNum = date.getDate();
  const monthName = ARABIC_MONTHS[date.getMonth()];
  return `${dayName}، ${dayNum} ${monthName}`;
}

/** مثال: «5 ديسمبر» */
export function formatArabicDateShort(dateStr: string): string {
  const date = parseISODate(dateStr);
  return `${date.getDate()} ${ARABIC_MONTHS[date.getMonth()]}`;
}

export function formatArabicWeekRange(startISO: string, endISO: string): string {
  const start = parseISODate(startISO);
  const end = parseISODate(endISO);
  const startDay = start.getDate();
  const endDay = end.getDate();
  const startMonth = ARABIC_MONTHS[start.getMonth()] ?? '';
  const endMonth = ARABIC_MONTHS[end.getMonth()] ?? '';
  if (start.getMonth() === end.getMonth()) {
    return `${startDay} – ${endDay} ${endMonth}`;
  }
  return `${startDay} ${startMonth} – ${endDay} ${endMonth}`;
}

export function formatArabicMonthYear(year: number, monthIndex: number): string {
  return `${ARABIC_MONTHS[monthIndex] ?? ''} ${year}`;
}

export function getArabicDayName(dateStr: string): string {
  const date = parseISODate(dateStr);
  return ARABIC_DAYS[date.getDay()] ?? '';
}

export function getArabicDayShort(dateStr: string): string {
  const date = parseISODate(dateStr);
  return ARABIC_DAYS_SHORT[date.getDay()];
}

export function getDayNumber(dateStr: string): number {
  return parseISODate(dateStr).getDate();
}

// تقريب الصفحات لأقرب منزلتين عشريتين لدعم أرباع الصفحات (0.25، 0.5، 0.75) بدون أصفار زائدة
export function formatPages(num: number): string {
  const rounded = Math.round(num * 100) / 100;
  return String(rounded);
}

/** آخر N أيام تنتهي بـ endDateISO (أو اليوم)، مرتبة من الأحدث إلى الأقدم */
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

// ينسّق الطابع الزمني ISO لعرض التاريخ والوقت بالعربية (مثل: 7 ديسمبر 2026 · 10:15 م)
export function formatArabicDateTime(iso?: string): string {
  if (!iso) return 'لم يسجّل الدخول بعد';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'غير معروف';
  const day = date.getDate();
  const month = ARABIC_MONTHS[date.getMonth()] ?? '';
  const year = date.getFullYear();
  const rawHours = date.getHours();
  const period = rawHours >= 12 ? 'م' : 'ص';
  const hours12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} · ${hours12}:${minutes} ${period}`;
}

/** «يوم/يومان/أيام»، «ساعة/ساعتان/ساعات»... حسب العدد */
function formatArabicCountdownUnit(value: number, unit: 'day' | 'hour' | 'minute'): string {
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

/** نص العدّ التنازلي، مثل: «يومان و3 ساعات و5 دقائق» */
export function formatCountdownArabic(days: number, hours: number, minutes: number): string {
  const parts: string[] = [];
  if (days > 0) parts.push(formatArabicCountdownUnit(days, 'day'));
  if (hours > 0) parts.push(formatArabicCountdownUnit(hours, 'hour'));
  if (minutes > 0) parts.push(formatArabicCountdownUnit(minutes, 'minute'));
  if (parts.length === 0) return 'أقل من دقيقة';
  return parts.join(' و');
}

/**
 * أدوات تنسيق موحّدة للوحة الدعم الفني بأرقام لاتينية (0-9) واختصار المعرّفات وتنسيق المواعيد.
 */
import {
  formatArabicDateFull,
  formatArabicDateTime,
  formatPages,
  parseISODate,
} from '../../utils/wirdFormat';
import { ARABIC_WEEKDAYS, formatTimeArabic12h } from '../../utils/wirdDeadline';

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

/**
 * يحوّل أي أرقام عربية-هندية أو فارسية إلى أرقام لاتينية (0-9) لضمان توحيد الأرقام في كامل الواجهة.
 */
export function toLatinDigits(value: string | number): string {
  return String(value)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * يختصر معرّف UID إلى أول 6 أحرف…آخر 4 أحرف للعرض المضغوط.
 */
export function shortenUid(uid: string): string {
  const clean = uid.trim();
  if (clean.length <= 12) return clean;
  return `${clean.slice(0, 6)}…${clean.slice(-4)}`;
}

/**
 * ينسّق موعد الإغلاق بصيغة موجزة بلا تكرار: «الخميس 24 ديسمبر، 4:00 م» بأرقام لاتينية.
 */
export function formatDeadlineConcise(dateISO: string, timeHHMM: string): string {
  const date = parseISODate(dateISO);
  const dayName = ARABIC_WEEKDAYS[date.getDay()] ?? '';
  const dayNum = date.getDate();
  const monthName = ARABIC_MONTHS[date.getMonth()] ?? '';
  const time12h = formatTimeArabic12h(timeHHMM);
  return toLatinDigits(`${dayName} ${dayNum} ${monthName}، ${time12h}`);
}

/**
 * ينسّق التاريخ بصيغة «الأحد 20 ديسمبر» بلا فاصلة زائدة وبأرقام لاتينية.
 */
export function formatDayMonthLatin(dateISO: string): string {
  const date = parseISODate(dateISO);
  const dayName = ARABIC_WEEKDAYS[date.getDay()] ?? '';
  const dayNum = date.getDate();
  const monthName = ARABIC_MONTHS[date.getMonth()] ?? '';
  return toLatinDigits(`${dayName} ${dayNum} ${monthName}`);
}

export function formatDateFullLatin(dateISO: string): string {
  return toLatinDigits(formatArabicDateFull(dateISO));
}

export function formatDateTimeLatin(iso?: string, emptyLabel = 'لم يسجّل الدخول بعد'): string {
  if (!iso) return emptyLabel;
  return toLatinDigits(formatArabicDateTime(iso));
}

/**
 * يوحّد وحدة الصفحات في سجلات الدعم الفني إلى «صفحة» بأرقام لاتينية.
 */
export function formatPagesUnit(pages: number): string {
  return toLatinDigits(`${formatPages(pages)} صفحة`);
}

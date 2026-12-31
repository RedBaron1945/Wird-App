/**
 * حسابات مهلة تسجيل الورد الأسبوعية وأيام التسجيل المسموحة (الأحد إلى الأربعاء فقط)
 * بدقة زمنية مستقلة عن المتصفح مع عدّاد تنازلي بالثواني.
 */
import { AutoNotificationSettings, WeeklyDeadlineSettings } from '../types';

export const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
] as const;

/** الأيام المسموح فيها بتسجيل الورد: الأحد (0) حتى الأربعاء (3) حصريًا */
export const ALLOWED_WIRD_WEEKDAYS = [0, 1, 2, 3] as const;

const WEEKDAY_EN_TO_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export const DEFAULT_WEEKLY_DEADLINE: WeeklyDeadlineSettings = {
  enabled: false,
  cutoffDayOfWeek: 4, // الخميس
  cutoffTime: '16:00',
  timeZone: 'Asia/Riyadh',
};

export const DEFAULT_AUTO_NOTIFICATIONS: AutoNotificationSettings = {
  dailyMissingReminder: {
    enabled: true,
    time: '20:00',
    title: 'تذكير بالورد القرآني اليومي',
    bodyTemplate: 'حيّاك الله يا {name}، لم يُسجّل وردك لليوم بعد. بادر بتسجيله الآن في تطبيق ورد.',
  },
  preDeadlineReminder: {
    enabled: false,
    hoursBefore: 3,
    title: 'تنبيه: قرب انتهاء مهلة تسجيل الورد الأسبوعية',
    bodyTemplate:
      'تبقّى وقت قصير قبل إغلاق تسجيل ورد هذا الأسبوع. تأكد من تسجيل جميع أيامك قبل انتهاء المهلة.',
  },
};

export function isValidTimeHHMM(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * يتحقق مما إذا كان التاريخ يقع ضمن أيام التسجيل المسموحة (الأحد إلى الأربعاء فقط).
 */
export function isAllowedWirdDay(dateISO: string): boolean {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return false;
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow >= 0 && dow <= 3;
}

/**
 * يرجع نفس التاريخ إن كان من الأحد للأربعاء، أو أقرب يوم أربعاء سابق له.
 */
export function getMostRecentAllowedWirdDate(fromDateISO: string): string {
  let cursor = fromDateISO;
  for (let i = 0; i < 4; i++) {
    if (isAllowedWirdDay(cursor)) return cursor;
    cursor = addDaysToISO(cursor, -1);
  }
  return fromDateISO;
}

/**
 * يرجع تاريخ يوم الأحد القادم بعد التاريخ المحدد (الأحد -> +7 أيام، الإثنين -> +6 ... السبت -> +1).
 */
export function getNextSundayISO(fromDateISO: string): string {
  const [y, m, d] = fromDateISO.split('-').map(Number);
  if (!y || !m || !d) return fromDateISO;
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const daysUntilNextSunday = dow === 0 ? 7 : 7 - dow;
  return addDaysToISO(fromDateISO, daysUntilNextSunday);
}

export function normalizeWeeklyDeadlineSettings(
  raw?: Record<string, unknown> | null,
): WeeklyDeadlineSettings {
  if (!raw) return { ...DEFAULT_WEEKLY_DEADLINE };

  const day = Number(raw.cutoffDayOfWeek);
  const cutoffDayOfWeek =
    Number.isInteger(day) && day >= 0 && day <= 6 ? day : DEFAULT_WEEKLY_DEADLINE.cutoffDayOfWeek;
  const rawTime = typeof raw.cutoffTime === 'string' ? raw.cutoffTime.trim() : '';
  const cutoffTime = isValidTimeHHMM(rawTime) ? rawTime : DEFAULT_WEEKLY_DEADLINE.cutoffTime;
  const timeZone =
    typeof raw.timeZone === 'string' && raw.timeZone.trim()
      ? raw.timeZone.trim()
      : DEFAULT_WEEKLY_DEADLINE.timeZone;

  return {
    enabled: Boolean(raw.enabled),
    cutoffDayOfWeek,
    cutoffTime,
    timeZone,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

export function normalizeAutoNotificationSettings(
  raw?: Record<string, unknown> | null,
): AutoNotificationSettings {
  if (!raw) {
    return {
      dailyMissingReminder: {
        ...DEFAULT_AUTO_NOTIFICATIONS.dailyMissingReminder,
      },
      preDeadlineReminder: {
        ...DEFAULT_AUTO_NOTIFICATIONS.preDeadlineReminder,
      },
    };
  }

  const dailyRaw = (raw.dailyMissingReminder ?? {}) as Record<string, unknown>;
  const preRaw = (raw.preDeadlineReminder ?? {}) as Record<string, unknown>;

  const dailyTime =
    typeof dailyRaw.time === 'string' && isValidTimeHHMM(dailyRaw.time.trim())
      ? dailyRaw.time.trim()
      : DEFAULT_AUTO_NOTIFICATIONS.dailyMissingReminder.time;

  const hoursBeforeNum = Number(preRaw.hoursBefore);
  const hoursBefore =
    Number.isFinite(hoursBeforeNum) && hoursBeforeNum >= 1 && hoursBeforeNum <= 48
      ? Math.round(hoursBeforeNum)
      : DEFAULT_AUTO_NOTIFICATIONS.preDeadlineReminder.hoursBefore;

  return {
    dailyMissingReminder: {
      enabled:
        typeof dailyRaw.enabled === 'boolean'
          ? dailyRaw.enabled
          : DEFAULT_AUTO_NOTIFICATIONS.dailyMissingReminder.enabled,
      time: dailyTime,
      title:
        typeof dailyRaw.title === 'string' && dailyRaw.title.trim()
          ? dailyRaw.title.trim().slice(0, 100)
          : DEFAULT_AUTO_NOTIFICATIONS.dailyMissingReminder.title,
      bodyTemplate:
        typeof dailyRaw.bodyTemplate === 'string' && dailyRaw.bodyTemplate.trim()
          ? dailyRaw.bodyTemplate.trim().slice(0, 400)
          : DEFAULT_AUTO_NOTIFICATIONS.dailyMissingReminder.bodyTemplate,
    },
    preDeadlineReminder: {
      enabled:
        typeof preRaw.enabled === 'boolean'
          ? preRaw.enabled
          : DEFAULT_AUTO_NOTIFICATIONS.preDeadlineReminder.enabled,
      hoursBefore,
      title:
        typeof preRaw.title === 'string' && preRaw.title.trim()
          ? preRaw.title.trim().slice(0, 100)
          : DEFAULT_AUTO_NOTIFICATIONS.preDeadlineReminder.title,
      bodyTemplate:
        typeof preRaw.bodyTemplate === 'string' && preRaw.bodyTemplate.trim()
          ? preRaw.bodyTemplate.trim().slice(0, 400)
          : DEFAULT_AUTO_NOTIFICATIONS.preDeadlineReminder.bodyTemplate,
    },
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

function addDaysToISO(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getNowPartsInTimeZone(
  now: Date = new Date(),
  timeZone: string = 'Asia/Riyadh',
): {
  dateISO: string;
  dayOfWeek: number;
  minutesOfDay: number;
  secondsOfDay: number;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    const parts = formatter.formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    const weekday = get('weekday');
    const hour = Number(get('hour')) % 24;
    const minute = Number(get('minute'));
    const second = Number(get('second')) % 60;

    return {
      dateISO: `${year}-${month}-${day}`,
      dayOfWeek: WEEKDAY_EN_TO_INDEX[weekday] ?? now.getDay(),
      minutesOfDay: hour * 60 + minute,
      secondsOfDay: hour * 3600 + minute * 60 + second,
    };
  } catch {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return {
      dateISO: `${y}-${m}-${d}`,
      dayOfWeek: now.getDay(),
      minutesOfDay: now.getHours() * 60 + now.getMinutes(),
      secondsOfDay: now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds(),
    };
  }
}

export function formatTimeArabic12h(timeHHMM: string): string {
  if (!isValidTimeHHMM(timeHHMM)) return timeHHMM;
  const [hStr, mStr] = timeHHMM.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

function formatCompactArabicUnit(
  value: number,
  singular: string,
  dual: string,
  plural: string,
  elevenPlus: string,
): string {
  if (value === 1) return singular;
  if (value === 2) return dual;
  if (value >= 3 && value <= 10) return `${value} ${plural}`;
  return `${value} ${elevenPlus}`;
}

/**
 * صيغة مختصرة للوقت المتبقي بعد كلمة «بعد» (مثلاً: «يومين و4 ساعات»، «5 ساعات»، «45 دقيقة»).
 */
export function formatCompactRemainingArabic(secondsRemaining: number): string {
  const safeMinutes = Math.max(1, Math.ceil(secondsRemaining / 60));
  const days = Math.floor(safeMinutes / 1440);
  const hours = Math.floor((safeMinutes % 1440) / 60);
  const minutes = safeMinutes % 60;

  if (days > 0) {
    const dayStr = formatCompactArabicUnit(days, 'يوم', 'يومين', 'أيام', 'يوماً');
    if (hours > 0) {
      const hourStr = formatCompactArabicUnit(hours, 'ساعة', 'ساعتين', 'ساعات', 'ساعة');
      return `${dayStr} و${hourStr}`;
    }
    return dayStr;
  }

  if (hours > 0) {
    const hourStr = formatCompactArabicUnit(hours, 'ساعة', 'ساعتين', 'ساعات', 'ساعة');
    if (minutes > 0 && hours < 12) {
      const minStr = formatCompactArabicUnit(minutes, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة');
      return `${hourStr} و${minStr}`;
    }
    return hourStr;
  }

  return formatCompactArabicUnit(minutes, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة');
}

/**
 * صيغة مختصرة جداً للوقت المتبقي في بطاقة هوية المشرف:
 * - أكثر من يوم: «2 ي 4 س»
 * - أقل من يوم وأكثر من 10 دقائق: «3 س 47 د»
 * - آخر 10 دقائق: «9 د 42 ث» (أو «45 ث»)
 */
export function formatAbbreviatedRemainingArabic(secondsRemaining: number): string {
  const safeSeconds = Math.max(0, Math.floor(secondsRemaining));
  if (safeSeconds <= 600) {
    const mins = Math.floor(safeSeconds / 60);
    const secs = safeSeconds % 60;
    if (mins > 0) {
      return `${mins} د ${secs} ث`;
    }
    return `${Math.max(1, secs)} ث`;
  }

  const totalMinutes = Math.max(1, Math.ceil(safeSeconds / 60));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `${days} ي ${hours} س` : `${days} ي`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours} س ${minutes} د` : `${hours} س`;
  }
  return `${minutes} د`;
}

function formatRemainingArabic(totalMinutes: number): string {
  const safe = Math.max(1, Math.floor(totalMinutes));
  const days = Math.floor(safe / 1440);
  const hours = Math.floor((safe % 1440) / 60);
  const minutes = safe % 60;

  const parts: string[] = [];
  if (days > 0) {
    parts.push(days === 1 ? 'يوم واحد' : days === 2 ? 'يومان' : `${days} أيام`);
  }
  if (hours > 0) {
    parts.push(hours === 1 ? 'ساعة' : hours === 2 ? 'ساعتان' : `${hours} ساعات`);
  }
  if (days === 0 && minutes > 0) {
    parts.push(minutes === 1 ? 'دقيقة' : `${minutes} دقيقة`);
  }
  return parts.length > 0 ? `متبقي ${parts.join(' و')}` : 'أقل من دقيقة';
}

export interface DeadlineCountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export interface WeeklyDeadlineEvaluation {
  enabled: boolean;
  todayISO: string;
  /** آخر تاريخ مُغلق؛ أي تاريخ <= هذه القيمة يُمنع تسجيله أو تعديله للطلاب */
  lastLockedDateISO: string | null;
  /** بداية الأسبوع المفتوح حاليًا */
  openFromDateISO: string | null;
  nextCutoffDateISO: string;
  nextCutoffDayLabel: string;
  nextCutoffTimeLabel: string;
  isTodayLocked: boolean;
  minutesUntilNextCutoff: number;
  secondsUntilNextCutoff: number;
  countdown: DeadlineCountdownParts;
  remainingLabel: string;
}

export function evaluateWeeklyDeadline(
  settings: WeeklyDeadlineSettings | null | undefined,
  now: Date = new Date(),
): WeeklyDeadlineEvaluation {
  const safe = normalizeWeeklyDeadlineSettings(settings as unknown as Record<string, unknown>);
  const {
    dateISO: todayISO,
    dayOfWeek: todayDow,
    secondsOfDay,
  } = getNowPartsInTimeZone(now, safe.timeZone);

  const [cutH, cutM] = safe.cutoffTime.split(':').map(Number);
  const cutoffSeconds = (cutH * 60 + cutM) * 60;
  const daysSinceCutoffDow = (todayDow - safe.cutoffDayOfWeek + 7) % 7;

  let lastLockedDateISO: string;
  let nextCutoffDateISO: string;
  let secondsUntilNextCutoff: number;

  if (daysSinceCutoffDow === 0) {
    if (secondsOfDay >= cutoffSeconds) {
      // انتهى موعد هذا الأسبوع الآن: يُغلق اليوم وكل الأيام السابقة وينتقل الموعد للأسبوع القادم
      lastLockedDateISO = todayISO;
      nextCutoffDateISO = addDaysToISO(todayISO, 7);
      secondsUntilNextCutoff = 7 * 86400 - (secondsOfDay - cutoffSeconds);
    } else {
      // ما زال التسجيل مفتوحًا حتى وقت الإغلاق اليوم
      lastLockedDateISO = addDaysToISO(todayISO, -7);
      nextCutoffDateISO = todayISO;
      secondsUntilNextCutoff = cutoffSeconds - secondsOfDay;
    }
  } else {
    lastLockedDateISO = addDaysToISO(todayISO, -daysSinceCutoffDow);
    nextCutoffDateISO = addDaysToISO(todayISO, 7 - daysSinceCutoffDow);
    secondsUntilNextCutoff = (7 - daysSinceCutoffDow) * 86400 + (cutoffSeconds - secondsOfDay);
  }

  const safeSeconds = Math.max(0, Math.floor(secondsUntilNextCutoff));
  const days = Math.floor(safeSeconds / 86400);
  const hours = Math.floor((safeSeconds % 86400) / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  const minutesUntilNextCutoff = Math.ceil(safeSeconds / 60);

  return {
    enabled: safe.enabled,
    todayISO,
    lastLockedDateISO: safe.enabled ? lastLockedDateISO : null,
    openFromDateISO: safe.enabled ? addDaysToISO(lastLockedDateISO, 1) : null,
    nextCutoffDateISO,
    nextCutoffDayLabel: ARABIC_WEEKDAYS[safe.cutoffDayOfWeek],
    nextCutoffTimeLabel: formatTimeArabic12h(safe.cutoffTime),
    isTodayLocked: safe.enabled && todayISO <= lastLockedDateISO,
    minutesUntilNextCutoff,
    secondsUntilNextCutoff: safeSeconds,
    countdown: { days, hours, minutes, seconds },
    remainingLabel: formatRemainingArabic(minutesUntilNextCutoff),
  };
}

export function isDateLockedByDeadline(
  dateISO: string,
  settings: WeeklyDeadlineSettings | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!settings?.enabled) return false;
  const evalResult = evaluateWeeklyDeadline(settings, now);
  return Boolean(evalResult.lastLockedDateISO && dateISO <= evalResult.lastLockedDateISO);
}

export type StudentDateLockReason = 'non-wird-day' | 'deadline' | null;

/**
 * يرجع سبب منع التسجيل للطالب في تاريخ معيّن:
 * - 'non-wird-day': خارج أيام الأحد إلى الأربعاء
 * - 'deadline': انتهت المهلة الأسبوعية لهذا التاريخ
 * - null: متاح للتسجيل
 */
export function getStudentDateLockReason(
  dateISO: string,
  settings: WeeklyDeadlineSettings | null | undefined,
  now: Date = new Date(),
): StudentDateLockReason {
  if (!isAllowedWirdDay(dateISO)) return 'non-wird-day';
  if (isDateLockedByDeadline(dateISO, settings, now)) return 'deadline';
  return null;
}

export function isStudentDateBlocked(
  dateISO: string,
  settings: WeeklyDeadlineSettings | null | undefined,
  now: Date = new Date(),
): boolean {
  return getStudentDateLockReason(dateISO, settings, now) !== null;
}

export type DayRecordingStatus = 'rest' | 'open' | 'missed' | 'registered';

export interface DayStatusOptions {
  isRegistered?: boolean;
  hasLateException?: boolean;
  /** إعدادات الإغلاق الأسبوعي (افتراضيًا الخميس 4:00 م بتوقيت الرياض) */
  cutoffDayOfWeek?: number;
  cutoffTime?: string;
  timeZone?: string;
}

/**
 * يرجع تاريخ الأحد لبداية أسبوع التاريخ المحدد بصيغة YYYY-MM-DD (بحساب UTC نقي).
 */
export function getWeekSundayISO(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0=الأحد .. 6=السبت
  return addDaysToISO(dateISO, -dow);
}

/**
 * يرجع أيام التسجيل الأربعة لأسبوع معيّن (الأحد، الإثنين، الثلاثاء، الأربعاء).
 */
export function getWeekAllowedDates(weekSundayISO: string): string[] {
  return [0, 1, 2, 3].map((offset) => addDaysToISO(weekSundayISO, offset));
}

/**
 * يرجع جميع أيام الأسبوع السبعة (الأحد إلى السبت).
 */
export function getWeekAllDates(weekSundayISO: string): string[] {
  return [0, 1, 2, 3, 4, 5, 6].map((offset) => addDaysToISO(weekSundayISO, offset));
}

/**
 * يتحقق مما إذا كان وقت الآن (بتوقيت الرياض) قد تجاوز موعد إغلاق أسبوع تاريخ معيّن
 * (الخميس 4:00 م بتوقيت الرياض افتراضيًا).
 */
export function isWeekClosedForDate(
  dateISO: string,
  now: Date = new Date(),
  cutoffDayOfWeek: number = 4,
  cutoffTime: string = '16:00',
  timeZone: string = 'Asia/Riyadh',
): boolean {
  const weekSunday = getWeekSundayISO(dateISO);
  const cutoffDateISO = addDaysToISO(weekSunday, cutoffDayOfWeek);
  const { dateISO: todayISO, secondsOfDay } = getNowPartsInTimeZone(now, timeZone);
  if (todayISO > cutoffDateISO) return true;
  if (todayISO < cutoffDateISO) return false;
  const safeTime = isValidTimeHHMM(cutoffTime) ? cutoffTime : '16:00';
  const [h, m] = safeTime.split(':').map(Number);
  return secondsOfDay >= (h * 60 + m) * 60;
}

/**
 * الدالة الموحدة لحالة أي يوم وفق قاعدة أيام التسجيل (الأحد–الأربعاء، وإغلاق الخميس 4:00 م بتوقيت الرياض):
 * - rest: الخميس–السبت
 * - registered: يوم تسجيل تم فيه التسجيل
 * - open: يوم تسجيل قبل الإغلاق ولم يُسجَّل بعد (أو باستثناء مسجَّل)
 * - missed: يوم تسجيل بعد الإغلاق ولم يُسجَّل
 */
export function getDayStatus(
  dateISO: string,
  now: Date = new Date(),
  options: DayStatusOptions = {},
): DayRecordingStatus {
  if (!isAllowedWirdDay(dateISO)) {
    return 'rest';
  }
  if (options.isRegistered) {
    return 'registered';
  }
  if (options.hasLateException) {
    return 'open';
  }
  const closed = isWeekClosedForDate(
    dateISO,
    now,
    options.cutoffDayOfWeek ?? 4,
    options.cutoffTime ?? '16:00',
    options.timeZone ?? 'Asia/Riyadh',
  );
  return closed ? 'missed' : 'open';
}

export type ClosingUrgencyLevel = 'normal' | 'soon' | 'critical' | 'closed';

export interface WeekClosingSummary {
  todayISO: string;
  isTodayRestDay: boolean;
  currentWeekSundayISO: string;
  currentWeekAllowedDates: string[];
  /** أيام التسجيل المطلوبة التي حان وقتها في هذا الأسبوع (تستبعد أيام الراحة والمستقبل) */
  requiredDatesSoFar: string[];
  /** اليوم الافتراضي لمحدد اليوم: اليوم في الأحد–الأربعاء، والأربعاء في الخميس–السبت */
  defaultReferenceDateISO: string;
  isCurrentWeekClosed: boolean;
  /** الثواني المتبقية حتى موعد إغلاق الأسبوع الحالي (0 عند الإغلاق) */
  secondsUntilCutoff: number;
  /** الساعات المتبقية حتى موعد إغلاق الأسبوع الحالي (0 عند الإغلاق) */
  hoursUntilCutoff: number;
  /** صيغة مختصرة للوقت المتبقي بعد كلمة «بعد» */
  shortRemainingLabel: string;
  /** صيغة مقتضبة جداً للشارة مثل «3 س 47 د» و«9 د 42 ث» في آخر 10 دقائق */
  compactTimerLabel: string;
  /** مستوى إلحاح الإغلاق: normal (>24س) | soon (<=24س) | critical (<3س) | closed */
  closingUrgency: ClosingUrgencyLevel;
  cutoffDayLabel: string;
  cutoffTimeLabel: string;
  statusBannerText: string;
}

export function getWeekClosingSummary(
  now: Date = new Date(),
  settings?: WeeklyDeadlineSettings | null,
): WeekClosingSummary {
  const cutoffDow = settings?.cutoffDayOfWeek ?? 4;
  const cutoffTime = isValidTimeHHMM(settings?.cutoffTime ?? '') ? settings!.cutoffTime : '16:00';
  const timeZone = settings?.timeZone || 'Asia/Riyadh';

  const { dateISO: todayISO, secondsOfDay } = getNowPartsInTimeZone(now, timeZone);
  const isTodayRestDay = !isAllowedWirdDay(todayISO);
  const currentWeekSundayISO = getWeekSundayISO(todayISO);
  const currentWeekAllowedDates = getWeekAllowedDates(currentWeekSundayISO);
  const requiredDatesSoFar = currentWeekAllowedDates.filter((d) => d <= todayISO);
  const wednesdayISO = currentWeekAllowedDates[3];
  const defaultReferenceDateISO = isTodayRestDay ? wednesdayISO : todayISO;

  const isCurrentWeekClosed = isWeekClosedForDate(
    currentWeekSundayISO,
    now,
    cutoffDow,
    cutoffTime,
    timeZone,
  );

  // حساب الساعات المتبقية بدقة حتى موعد إغلاق الأسبوع الحالي
  const cutoffDateISO = addDaysToISO(currentWeekSundayISO, cutoffDow);
  const [cutH, cutM] = cutoffTime.split(':').map(Number);
  const cutoffSeconds = (cutH * 60 + cutM) * 60;
  const [ty, tm, td] = todayISO.split('-').map(Number);
  const [cy, cm, cd] = cutoffDateISO.split('-').map(Number);
  const dayDiff = Math.round(
    (Date.UTC(cy, (cm || 1) - 1, cd || 1) - Date.UTC(ty, (tm || 1) - 1, td || 1)) / 86400000,
  );
  const secondsRemaining = Math.max(0, dayDiff * 86400 + (cutoffSeconds - secondsOfDay));
  const secondsUntilCutoff = isCurrentWeekClosed ? 0 : secondsRemaining;
  const hoursUntilCutoff = secondsUntilCutoff / 3600;
  const shortRemainingLabel = isCurrentWeekClosed
    ? ''
    : formatCompactRemainingArabic(secondsUntilCutoff);
  const compactTimerLabel = isCurrentWeekClosed
    ? ''
    : formatAbbreviatedRemainingArabic(secondsUntilCutoff);
  const closingUrgency: ClosingUrgencyLevel = isCurrentWeekClosed
    ? 'closed'
    : secondsUntilCutoff < 3 * 3600
      ? 'critical'
      : hoursUntilCutoff <= 24
        ? 'soon'
        : 'normal';

  const cutoffDayLabel = ARABIC_WEEKDAYS[cutoffDow] ?? 'الخميس';
  const cutoffTimeLabel = formatTimeArabic12h(cutoffTime);
  const statusBannerText = isCurrentWeekClosed
    ? 'التسجيل مغلق · يفتح الأحد'
    : `يُغلق ${cutoffDayLabel} ${cutoffTimeLabel}`;

  return {
    todayISO,
    isTodayRestDay,
    currentWeekSundayISO,
    currentWeekAllowedDates,
    requiredDatesSoFar,
    defaultReferenceDateISO,
    isCurrentWeekClosed,
    secondsUntilCutoff,
    hoursUntilCutoff,
    shortRemainingLabel,
    compactTimerLabel,
    closingUrgency,
    cutoffDayLabel,
    cutoffTimeLabel,
    statusBannerText,
  };
}

export function shiftDateISO(dateISO: string, deltaDays: number): string {
  return addDaysToISO(dateISO, deltaDays);
}

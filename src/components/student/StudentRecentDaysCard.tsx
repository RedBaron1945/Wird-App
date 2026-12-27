/**
 * بطاقة «آخر 7 أيام» للطالب:
 * - ترتيب موحّد في التطبيق (الأقدم يميناً والأحدث يساراً في RTL).
 * - شارة سلسلة عنبرية فاتحة بصيغة عربية سليمة، و«أفضل سلسلة» عند تجاوزها الحالية.
 * - شريط أخضر رفيع خلف الأيام المتتالية المنجزة مع إبراز بداية السلسلة ونهايتها.
 * - رسالة ديناميكية حسب getDayStatus، وحد 2px بلون الهوية لليوم الحالي، وعرض «راحة» لليوم فقط.
 */
import { Check, Edit3 } from 'lucide-react';
import { DailyWirdEntry } from '../../types';
import {
  DayRecordingStatus,
  getDayStatus,
  isAllowedWirdDay,
  shiftDateISO,
  StudentDateLockReason,
} from '../../utils/wirdDeadline';
import {
  formatArabicDateFull,
  formatPages,
  formatWirdCategoryRange,
  getArabicDayName,
  getArabicDayShort,
  getDayNumber,
} from '../../utils/wirdFormat';
import {
  formatRemainingDaysArabic,
  getDailyStreakPhrase,
  getStreakLevelProgress,
} from '../../utils/streakLevels';
import { getEntryTotalPages } from '../../utils/wirdStats';
import { StreakFlame } from '../common/StreakFlame';

interface StudentRecentDaysCardProps {
  todayISO: string;
  last7Dates: string[];
  selectedDay: string;
  selectedDayEntry?: DailyWirdEntry;
  streakDays: number;
  bestStreakDays?: number;
  isNewRecord?: boolean;
  todayDayStatus?: DayRecordingStatus;
  getEntryForDate: (dateStr: string) => DailyWirdEntry | undefined;
  getDateLockReason?: (dateStr: string) => StudentDateLockReason;
  onSelectDay: (dateStr: string) => void;
  onShowAllHistory: () => void;
  onOpenRecordModal: (dateStr?: string) => void;
}

// بطاقة أيام الأسبوع الحالي في الصفحة الرئيسية للطالب
function formatConsecutiveStreakArabic(days: number): string {
  const n = Math.max(0, Math.floor(days));
  if (n === 1) return 'يوم متتالٍ';
  if (n === 2) return 'يومان متتاليان';
  if (n <= 10) return `${n} أيام متتالية`;
  return `${n} يومًا متتاليًا`;
}

function formatBestStreakArabic(days: number): string {
  const n = Math.max(0, Math.floor(days));
  if (n === 1) return 'يوم';
  if (n === 2) return 'يومان';
  if (n <= 10) return `${n} أيام`;
  return `${n} يومًا`;
}

function getNextRecordingDayName(fromDateISO: string): string {
  let cursor = shiftDateISO(fromDateISO, 1);
  for (let i = 0; i < 7; i++) {
    if (isAllowedWirdDay(cursor)) {
      return getArabicDayName(cursor);
    }
    cursor = shiftDateISO(cursor, 1);
  }
  return 'الأحد';
}

export function StudentRecentDaysCard({
  todayISO,
  last7Dates,
  selectedDay,
  selectedDayEntry,
  streakDays,
  bestStreakDays = 0,
  isNewRecord = false,
  todayDayStatus,
  getEntryForDate,
  getDateLockReason,
  onSelectDay,
  onShowAllHistory,
  onOpenRecordModal,
}: StudentRecentDaysCardProps) {
  const selectedLockReason = getDateLockReason
    ? getDateLockReason(selectedDay)
    : !isAllowedWirdDay(selectedDay)
      ? 'non-wird-day'
      : null;

  const hasSelectedEntry = Boolean(selectedDayEntry && getEntryTotalPages(selectedDayEntry) > 0);

  const todayEntry = getEntryForDate(todayISO);
  const isTodayDone = Boolean(todayEntry && getEntryTotalPages(todayEntry) > 0);
  const resolvedTodayStatus: DayRecordingStatus =
    todayDayStatus ?? getDayStatus(todayISO, new Date(), { isRegistered: isTodayDone });

  const nextRecordingDayName = getNextRecordingDayName(todayISO);

  const dynamicMessage = (() => {
    if (resolvedTodayStatus === 'rest') {
      return `راحة اليوم، نكمل ${nextRecordingDayName}`;
    }
    if (resolvedTodayStatus === 'open') {
      return streakDays > 0 ? 'سجّل اليوم لتحافظ على سلسلتك' : 'ابدأ سلسلة جديدة اليوم';
    }
    if (resolvedTodayStatus === 'registered') {
      return 'أنجزت ورد اليوم';
    }
    return streakDays === 0 ? 'ابدأ سلسلة جديدة اليوم' : `نكمل ${nextRecordingDayName}`;
  })();

  const showBestStreak = bestStreakDays > streakDays && bestStreakDays > 0;
  const streakProgress = getStreakLevelProgress(streakDays);
  const streakLevel = streakProgress?.current ?? null;
  const dailyStreakPhrase = streakLevel
    ? getDailyStreakPhrase(streakLevel, streakDays, todayISO)
    : null;

  const doneFlags = last7Dates.map((dateStr) => {
    const entry = getEntryForDate(dateStr);
    return Boolean(entry && getEntryTotalPages(entry) > 0);
  });

  const categoryRows =
    hasSelectedEntry && selectedDayEntry
      ? [
          { label: 'الحفظ', item: selectedDayEntry.hifz },
          { label: 'الضبط', item: selectedDayEntry.dabt },
          { label: 'المراجعة الكبرى', item: selectedDayEntry.majorReview },
          { label: 'المراجعة الصغرى', item: selectedDayEntry.minorReview },
        ]
      : [];

  return (
    <section
      aria-label="آخر 7 أيام"
      className="bg-white border border-neutral-200/90 rounded-3xl p-5 sm:p-6 space-y-4"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
            <h2 className="font-display text-base font-bold text-[#0D1117]">آخر 7 أيام</h2>
            {streakDays > 0 && streakLevel && (
              <span
                title={streakLevel.name}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-xs font-semibold tabular-nums whitespace-nowrap"
                style={{
                  backgroundColor: streakLevel.badgeBg,
                  borderColor: streakLevel.badgeBorder,
                  color: streakLevel.badgeText,
                }}
              >
                <StreakFlame level={streakLevel.id} size="sm" />
                <span>{formatConsecutiveStreakArabic(streakDays)}</span>
              </span>
            )}
            {isNewRecord && streakDays > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#fefce8] border border-[#fde68a] text-[#b45309] text-[11px] font-bold whitespace-nowrap">
                🏆 رقم قياسي جديد!
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onShowAllHistory}
            className="text-xs font-semibold text-[#c2410c] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            عرض الكل
          </button>
        </div>

        {/* العبارة التحفيزية اليومية وشريط التقدم نحو المستوى التالي */}
        {streakDays > 0 && streakLevel && streakProgress && (
          <div className="space-y-1.5">
            {dailyStreakPhrase && (
              <p
                className="text-xs font-semibold leading-snug"
                style={{ color: streakLevel.badgeText }}
              >
                {dailyStreakPhrase}
              </p>
            )}

            {streakProgress.next ? (
              <div className="space-y-1">
                <p className="text-[11px] text-[#6b7280] tabular-nums">
                  باقي {formatRemainingDaysArabic(streakProgress.remainingDays)} على{' '}
                  <span className="font-semibold" style={{ color: streakProgress.next.badgeText }}>
                    {streakProgress.next.name}
                  </span>
                </p>
                <div
                  className="w-full h-1 rounded-full bg-[#f3f4f6] overflow-hidden"
                  role="progressbar"
                  aria-valuenow={streakProgress.progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`التقدم نحو ${streakProgress.next.name}`}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${Math.max(4, streakProgress.progressPercent)}%`,
                      backgroundColor: streakProgress.next.progressColor,
                    }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-[11px] font-semibold text-[#b45309]">أنت في أعلى مستوى 🏅</p>
            )}
          </div>
        )}

        <p className="text-xs text-[#4b5563] tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span>{dynamicMessage}</span>
          {showBestStreak && (
            <>
              <span className="text-neutral-300" aria-hidden="true">
                ·
              </span>
              <span className="text-neutral-500">
                أفضل سلسلة: {formatBestStreakArabic(bestStreakDays)}
              </span>
            </>
          )}
        </p>
      </div>

      {/* ترتيب موحّد: الأقدم يميناً والأحدث (اليوم) يساراً في RTL */}
      <div className="grid grid-cols-7 gap-1.5">
        {last7Dates.map((dateStr, index) => {
          const isToday = dateStr === todayISO;
          const isSelected = dateStr === selectedDay;
          const isRestDay = !isAllowedWirdDay(dateStr);
          const isDone = doneFlags[index];

          // شريط الاتصال الأخضر بين الأيام المتتالية المنجزة (مع إبراز أول وآخر يوم في السلسلة)
          const hasPrevDone = isDone && index > 0 && doneFlags[index - 1];
          const hasNextDone = isDone && index < last7Dates.length - 1 && doneFlags[index + 1];
          const inStreakRun = hasPrevDone || hasNextDone;
          const isRunEndpoint = inStreakRun && (!hasPrevDone || !hasNextDone);

          const lockReason = getDateLockReason
            ? getDateLockReason(dateStr)
            : isRestDay
              ? 'non-wird-day'
              : null;
          const isMissedRecordable = !isDone && lockReason === null && dateStr < todayISO;
          const isTodayOpen = !isDone && lockReason === null && isToday;
          const isInteractive = isDone || isMissedRecordable || isTodayOpen;

          const handleDayClick = () => {
            if (isMissedRecordable || isTodayOpen) {
              onSelectDay(dateStr);
              onOpenRecordModal(dateStr);
              return;
            }
            if (isDone) {
              onSelectDay(dateStr);
            }
          };

          const cellSurfaceClass = isToday
            ? `${isDone ? 'bg-[#ecfdf5]' : 'bg-white'} text-[#0D1117] border-2 border-[#E65300] ${
                isInteractive ? 'cursor-pointer' : 'cursor-default'
              }`
            : isDone && isSelected
              ? 'bg-[#e6f9ef] text-[#0D1117] border-2 border-emerald-700 cursor-pointer'
              : isDone && isRunEndpoint
                ? 'bg-[#e6f9ef] text-[#0D1117] border-[1.5px] border-emerald-500 shadow-[0_1px_4px_rgba(16,185,129,0.16)] hover:border-emerald-600 cursor-pointer'
                : isDone
                  ? 'bg-[#f0fdf4] text-[#0D1117] border border-emerald-300/90 hover:border-emerald-500 cursor-pointer'
                  : isMissedRecordable
                    ? 'bg-amber-50 text-amber-950 border border-amber-300 hover:border-amber-500 cursor-pointer'
                    : 'bg-neutral-50 text-neutral-400 border border-neutral-200/70 cursor-default';

          return (
            <div key={dateStr} className="relative flex">
              {hasPrevDone && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 right-[-6px] left-1/2 h-[3px] bg-emerald-400/90 z-0"
                />
              )}
              {hasNextDone && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-[-6px] right-1/2 h-[3px] bg-emerald-400/90 z-0"
                />
              )}

              <button
                type="button"
                disabled={!isInteractive}
                onClick={handleDayClick}
                title={
                  isMissedRecordable
                    ? `${formatArabicDateFull(dateStr)} — يوم فائت، اضغط للتسجيل`
                    : isRestDay
                      ? `${formatArabicDateFull(dateStr)} — يوم راحة`
                      : formatArabicDateFull(dateStr)
                }
                className={`relative z-10 w-full min-w-0 min-h-[72px] py-2 px-1 rounded-xl flex flex-col items-center justify-center transition-colors ${cellSurfaceClass}`}
              >
                <span
                  className={`text-[10px] leading-tight ${
                    isToday
                      ? 'text-[#E65300] font-bold'
                      : isMissedRecordable
                        ? 'text-amber-900 font-medium'
                        : isDone
                          ? isRunEndpoint
                            ? 'text-emerald-800 font-semibold'
                            : 'text-neutral-600 font-medium'
                          : 'text-neutral-400'
                  }`}
                >
                  {isToday ? 'اليوم' : getArabicDayShort(dateStr)}
                </span>

                <span
                  className={`text-sm font-bold tabular-nums leading-tight mt-0.5 ${
                    isRestDay && !isToday && !isDone ? 'text-neutral-400' : 'text-[#0D1117]'
                  }`}
                >
                  {getDayNumber(dateStr)}
                </span>

                <span className="mt-1.5 h-5 flex items-center justify-center leading-none">
                  {isDone ? (
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-[0_1px_2px_rgba(5,150,105,0.22)]">
                      <Check size={13} strokeWidth={3} aria-hidden="true" />
                    </span>
                  ) : isMissedRecordable ? (
                    <span className="text-[10px] font-bold text-amber-800">فائت</span>
                  ) : isRestDay && isToday ? (
                    <span className="text-[10px] font-medium text-neutral-500">راحة</span>
                  ) : isTodayOpen ? (
                    <span className="text-sm font-bold text-[#E65300]">+</span>
                  ) : (
                    <span className="text-xs text-neutral-400 font-normal">—</span>
                  )}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {hasSelectedEntry && selectedDayEntry && (
        <div className="pt-4 border-t border-neutral-100">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div>
              <div className="text-sm font-bold text-[#0D1117]">
                {formatArabicDateFull(selectedDay)}
              </div>
              <div className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                إجمالي المنجز: {formatPages(getEntryTotalPages(selectedDayEntry))} صفحة
              </div>
            </div>
            {selectedLockReason === null && (
              <button
                type="button"
                onClick={() => onOpenRecordModal(selectedDay)}
                className="min-h-[36px] px-3 rounded-xl border border-neutral-200 hover:border-[#E65300] hover:text-[#E65300] text-xs font-semibold text-[#0D1117] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              >
                <Edit3 size={13} />
                <span>تعديل</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-neutral-100">
            {categoryRows.map((row) => (
              <div key={row.label} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                      row.item.completed
                        ? 'bg-emerald-700 text-white'
                        : 'bg-neutral-100 text-neutral-400'
                    }`}
                  >
                    {row.item.completed ? (
                      <Check size={12} strokeWidth={2.75} />
                    ) : (
                      <span className="text-[10px]">—</span>
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-medium text-[#0D1117]">{row.label}</div>
                    {formatWirdCategoryRange(row.item) && (
                      <div className="text-xs text-emerald-800 font-medium truncate">
                        {formatWirdCategoryRange(row.item)}
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold tabular-nums shrink-0 ${
                    row.item.completed ? 'text-[#0D1117]' : 'text-neutral-400'
                  }`}
                >
                  {row.item.completed ? `${formatPages(row.item.pages)} صفحة` : 'غير مسجل'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

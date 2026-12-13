/**
 * بطاقة الترحيب (مع سطر الأيام الفائتة المباشر) وبطاقة «إنجاز اليوم»
 * بدعم كامل لأيام الراحة، وصف ثلاثي متوازن لمربعات الأهداف، وسطر ملخص مستقل بلا كسر عبارات.
 */
import { useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Edit3,
  Plus,
} from 'lucide-react';
import { DailyWirdEntry, StudentProfile, StudentStats, WirdCategoryKey } from '../../types';
import { isAllowedWirdDay, StudentDateLockReason } from '../../utils/wirdDeadline';
import {
  formatArabicDateFull,
  formatArabicDateShort,
  formatArabicPagesPhrase,
  formatPages,
  getArabicDayName,
} from '../../utils/wirdFormat';
import {
  getDailyCombinedGoal,
  getEntryTotalPages,
  getTargetReviewTotal,
  hasSplitReviewTarget,
} from '../../utils/wirdStats';
import { ProgressBar } from '../common/ProgressIndicators';

interface StudentWelcomeCardProps {
  student: StudentProfile;
  todayISO: string;
  todayEntry?: DailyWirdEntry;
  todayLockReason: StudentDateLockReason;
  missedRecordableDays: string[];
  onOpenRecordModal: (
    dateStr?: string,
    category?: WirdCategoryKey | null,
    useMissedQueue?: boolean,
  ) => void;
}

// نص مختصر بالأيام التي لم يسجّل فيها الطالب
function buildMissedDaysLabel(dates: string[]): string {
  const count = dates.length;
  const names = dates.map((d) => getArabicDayName(d));
  if (count === 1) return `فاتك ${names[0]}`;
  if (count === 2) return `فاتك ${names[0]} و${names[1]}`;
  if (count === 3) return `فاتك ${names[0]} و${names[1]} و${names[2]}`;
  return `فاتتك ${count} أيام`;
}

// بطاقة الترحيب: التحية والسلسلة والأيام الفائتة
export function StudentWelcomeCard({
  student,
  todayISO,
  todayEntry,
  todayLockReason,
  missedRecordableDays,
  onOpenRecordModal,
}: StudentWelcomeCardProps) {
  const isTodayLogged = Boolean(todayEntry && getEntryTotalPages(todayEntry) > 0);
  const isTodayAllowed = isAllowedWirdDay(todayISO);
  const missedCount = missedRecordableDays.length;
  const firstMissedDay = missedRecordableDays[0];
  const missedLabel = missedCount > 0 ? buildMissedDaysLabel(missedRecordableDays) : null;

  return (
    <section
      className={`rounded-3xl border p-5 sm:p-6 transition-colors ${
        isTodayLogged ? 'bg-emerald-50/60 border-emerald-200/90' : 'bg-white border-neutral-200/90'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0D1117]">
            حيّاك الله، {student.name}
          </h1>
          <p className="text-xs font-medium text-[#4b5563] mt-1">
            {student.circle
              ? `${student.circle} · ${formatArabicDateFull(todayISO)}`
              : formatArabicDateFull(todayISO)}
          </p>
        </div>
      </div>

      {isTodayLogged && todayEntry ? (
        <div className="mt-4 pt-3.5 border-t border-emerald-200/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 size={19} className="text-emerald-700 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-bold text-emerald-900">
                تم تسجيل وردك اليوم ✓
              </p>
              <p className="text-xs text-emerald-800/80 tabular-nums mt-0.5">
                المنجز اليوم: {formatPages(getEntryTotalPages(todayEntry))} صفحة
              </p>
            </div>
          </div>

          {todayLockReason === null && (
            <button
              type="button"
              onClick={() => onOpenRecordModal(todayISO)}
              className="min-h-[40px] px-3.5 rounded-xl bg-white border border-emerald-300/90 hover:border-emerald-500 text-xs font-semibold text-emerald-900 inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              <Edit3 size={14} />
              <span>تعديل</span>
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4">
          {!isTodayAllowed && (
            <p className="text-[13px] font-medium text-[#374151] leading-snug mb-3">
              اليوم راحة · أكمل أيام الأسبوع قبل الإغلاق
            </p>
          )}
          <button
            type="button"
            onClick={() =>
              onOpenRecordModal(!isTodayAllowed && firstMissedDay ? firstMissedDay : undefined)
            }
            className="w-full min-h-[50px] px-5 rounded-2xl bg-[#E65300] hover:bg-[#CC4900] active:scale-[0.99] text-white font-display font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Plus size={19} />
            <span>{isTodayAllowed ? 'تسجيل ورد اليوم' : 'تسجيل ورد أيام الأسبوع'}</span>
          </button>
        </div>
      )}

      {missedLabel && firstMissedDay && (
        <div className="mt-3 pt-3 border-t border-neutral-200/70 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarClock size={16} className="text-[#c2410c] shrink-0" aria-hidden="true" />
            <p className="text-[13px] font-semibold text-[#7c2d12] truncate">{missedLabel}</p>
          </div>

          <button
            type="button"
            onClick={() => onOpenRecordModal(firstMissedDay, null, true)}
            className="min-h-[38px] px-3 rounded-xl bg-[#fff4ec] hover:bg-[#ffe8d6] text-[#9a3412] text-xs font-bold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
          >
            <span>سجّلها ({missedCount})</span>
            <ChevronLeft size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}

// مربع هدف واحد (المنجز من الهدف)
interface GoalTileItem {
  key: WirdCategoryKey;
  label: string;
  done: number;
  goal: number;
}

interface StudentAchievementCardProps {
  student: StudentProfile;
  stats: StudentStats;
  todayISO: string;
  selectedDay: string;
  missedRecordableDays: string[];
  onOpenGoalModal: (category: WirdCategoryKey, dateStr?: string) => void;
}

// بطاقة الإنجاز الأسبوعي مقارنة بالأهداف
export function StudentAchievementCard({
  student,
  stats,
  todayISO,
  selectedDay,
  missedRecordableDays,
  onOpenGoalModal,
}: StudentAchievementCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  const isToday = selectedDay === todayISO;
  const isTodayRest = isToday && !isAllowedWirdDay(todayISO);
  const firstMissedDay = missedRecordableDays[0];
  const showMissedGoalsOnRestDay = isTodayRest && missedRecordableDays.length > 0;

  const hifzGoal = Math.max(0, student.target.totalHifzPages);
  const dabtGoal = Math.max(0, student.target.dabtPages ?? 0);
  const majorGoal = Math.max(0, student.target.majorReviewPages ?? 0);
  const minorGoal = Math.max(0, student.target.minorReviewPages ?? 0);
  const reviewGoalTotal = getTargetReviewTotal(student.target);
  const combinedGoal = getDailyCombinedGoal(student.target);
  const splitReview = hasSplitReviewTarget(student.target);

  // عرض الأهداف التي قيمتها أكبر من صفر فقط
  const goalTiles: GoalTileItem[] = [];
  if (hifzGoal > 0) {
    goalTiles.push({
      key: 'hifz',
      label: 'الحفظ',
      done: showMissedGoalsOnRestDay ? 0 : stats.selectedDayHifzPages,
      goal: hifzGoal,
    });
  }
  if (splitReview) {
    if (dabtGoal > 0) {
      goalTiles.push({
        key: 'dabt',
        label: 'الضبط',
        done: showMissedGoalsOnRestDay ? 0 : stats.selectedDayDabtPages,
        goal: dabtGoal,
      });
    }
    if (majorGoal > 0) {
      goalTiles.push({
        key: 'majorReview',
        label: 'الكبرى',
        done: showMissedGoalsOnRestDay ? 0 : stats.selectedDayMajorReviewPages,
        goal: majorGoal,
      });
    }
    if (minorGoal > 0) {
      goalTiles.push({
        key: 'minorReview',
        label: 'الصغرى',
        done: showMissedGoalsOnRestDay ? 0 : stats.selectedDayMinorReviewPages,
        goal: minorGoal,
      });
    }
  } else if (reviewGoalTotal > 0) {
    goalTiles.push({
      key: 'majorReview',
      label: 'المراجعة',
      done: showMissedGoalsOnRestDay ? 0 : stats.selectedDayReviewPages,
      goal: reviewGoalTotal,
    });
  }

  const allGoalsCompleted =
    !isTodayRest && goalTiles.length > 0 && goalTiles.every((tile) => tile.done >= tile.goal);

  const summaryParts: string[] = [];
  if (hifzGoal > 0) {
    summaryParts.push(`حفظ ${formatArabicPagesPhrase(hifzGoal)}`);
  }
  if (reviewGoalTotal > 0) {
    summaryParts.push(`مراجعة ${formatArabicPagesPhrase(reviewGoalTotal)}`);
  }

  const tileGridClass =
    goalTiles.length === 1 ? 'grid-cols-1' : goalTiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2';

  const cardHeading = showMissedGoalsOnRestDay
    ? 'أهداف الأيام الفائتة'
    : isToday
      ? 'مطلوب منك اليوم'
      : `المطلوب في ${formatArabicDateShort(selectedDay)}`;

  // حالة يوم الراحة دون أيام فائتة: استبدال البطاقة بسطر هادئ مع الإبقاء على قسم التفاصيل المطوي
  if (isTodayRest && !showMissedGoalsOnRestDay) {
    return (
      <section
        aria-label="إنجاز اليوم"
        className="rounded-3xl border bg-white border-neutral-200/90 p-5 sm:p-6 space-y-3"
      >
        <p className="font-display text-sm sm:text-base font-bold text-[#374151]">
          اليوم راحة، لا مطلوب منك اليوم
        </p>

        <div className="border-t border-neutral-100 pt-2">
          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            aria-expanded={detailsOpen}
            className="w-full min-h-[40px] flex items-center justify-between text-xs font-semibold text-[#4b5563] hover:text-[#0D1117] transition-colors cursor-pointer"
          >
            <span>التفاصيل</span>
            {detailsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {detailsOpen && (
            <div className="mt-2 pt-2.5 border-t border-neutral-200/70 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-700">الإجمالي التراكمي المُنجز</span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  {formatPages(stats.totalPages)} صفحة
                </span>
              </div>
              <div className="divide-y divide-neutral-200/60">
                <div className="py-1.5 flex items-center justify-between gap-2 text-[#4b5563]">
                  <span>إجمالي الحفظ</span>
                  <span className="font-semibold text-[#0D1117] tabular-nums">
                    {formatPages(stats.hifzPages)} صفحة
                  </span>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-2 text-[#4b5563]">
                  <span>إجمالي الضبط</span>
                  <span className="font-semibold text-[#0D1117] tabular-nums">
                    {formatPages(stats.dabtPages)} صفحة
                  </span>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-2 text-[#4b5563]">
                  <span>إجمالي الكبرى</span>
                  <span className="font-semibold text-[#0D1117] tabular-nums">
                    {formatPages(stats.majorReviewPages)} صفحة
                  </span>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-2 text-[#4b5563]">
                  <span>إجمالي الصغرى</span>
                  <span className="font-semibold text-[#0D1117] tabular-nums">
                    {formatPages(stats.minorReviewPages)} صفحة
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={showMissedGoalsOnRestDay ? 'أهداف الأيام الفائتة' : 'إنجاز اليوم'}
      className={`rounded-3xl border p-5 sm:p-6 space-y-4 transition-colors ${
        allGoalsCompleted
          ? 'bg-emerald-50/55 border-emerald-200/90'
          : 'bg-white border-neutral-200/90'
      }`}
    >
      {/* تنويه يوم الراحة الهادئ قبل عرض أهداف الأيام الفائتة */}
      {showMissedGoalsOnRestDay && (
        <p className="text-[13px] font-medium text-[#4b5563] pb-3 border-b border-neutral-100">
          اليوم راحة، لا مطلوب منك اليوم
        </p>
      )}

      {/* العنوان -> الجملة في سطر مستقل دون كسر عبارة -> المنجز والشريط والنسبة في سطر مستقل */}
      <div className="space-y-2">
        {allGoalsCompleted ? (
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 size={19} className="text-emerald-700 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-base sm:text-lg font-bold text-emerald-900 leading-snug">
              {isToday
                ? 'أحسنت، أتممت وردك اليوم ✓'
                : `أحسنت، أتممت ورد ${formatArabicDateShort(selectedDay)} ✓`}
            </h2>
          </div>
        ) : (
          <div className="space-y-1">
            <h2 className="font-display text-[15px] sm:text-base font-bold text-[#0D1117] leading-snug">
              {cardHeading}
            </h2>
            {summaryParts.length > 0 && (
              <p className="text-[13px] sm:text-sm font-medium text-[#374151] leading-relaxed">
                {summaryParts.map((part, idx) => (
                  <span key={part} className="whitespace-nowrap">
                    {idx > 0 ? `، و${part}` : part}
                  </span>
                ))}
                {showMissedGoalsOnRestDay && (
                  <span className="text-[#4b5563] whitespace-nowrap"> · لليوم الواحد</span>
                )}
              </p>
            )}
          </div>
        )}

        {!showMissedGoalsOnRestDay && (
          <div className="flex items-center gap-2.5 pt-1">
            <span className="text-xs sm:text-[13px] font-bold text-[#374151] tabular-nums whitespace-nowrap shrink-0">
              {formatPages(stats.selectedDayTotalPages)} من {formatPages(combinedGoal)} صفحة
            </span>
            <div className="flex-1 min-w-0">
              <ProgressBar
                percent={stats.goalCompletionPercent}
                trackClassName={`h-2.5 w-full rounded-full overflow-hidden ${
                  allGoalsCompleted ? 'bg-emerald-200/70' : 'bg-neutral-100'
                }`}
                fillClassName={
                  allGoalsCompleted
                    ? 'bg-emerald-600'
                    : stats.goalCompletionPercent > 0
                      ? 'bg-[#ea580c]'
                      : 'bg-neutral-300'
                }
              />
            </div>
            <span
              className={`font-display text-xs font-bold tabular-nums shrink-0 ${
                allGoalsCompleted ? 'text-emerald-800' : 'text-[#374151]'
              }`}
            >
              {stats.goalCompletionPercent}%
            </span>
          </div>
        )}
      </div>

      {/* شبكة مربعات الأهداف: ثلاثة في صف واحد، أو كامل الصف للأخير عند العدد الفردي الأكبر من 3 */}
      {goalTiles.length > 0 && (
        <div className={`grid gap-2 sm:gap-2.5 ${tileGridClass}`}>
          {goalTiles.map((tile, idx) => {
            const tilePercent =
              tile.goal > 0 ? Math.min(100, Math.round((tile.done / tile.goal) * 100)) : 0;
            const status: 'idle' | 'partial' | 'done' =
              tile.done >= tile.goal ? 'done' : tile.done > 0 ? 'partial' : 'idle';

            const tileStyles =
              status === 'done'
                ? {
                    card: 'bg-emerald-50/90 border-emerald-200 hover:border-emerald-400',
                    title: 'text-emerald-900',
                    value: 'text-emerald-800',
                    track: 'bg-emerald-200/75',
                    fill: 'bg-emerald-600',
                  }
                : status === 'partial'
                  ? {
                      card: 'bg-[#fff4ec] border-[#f6d5bd] hover:border-[#ea580c]',
                      title: 'text-[#7c2d12]',
                      value: 'text-[#c2410c]',
                      track: 'bg-[#fde2cc]',
                      fill: 'bg-[#ea580c]',
                    }
                  : {
                      card: 'bg-[#f8f9fa] border-neutral-200/90 hover:border-neutral-300',
                      title: 'text-[#4b5563]',
                      value: 'text-[#1f2937]',
                      track: 'bg-neutral-200/80',
                      fill: 'bg-neutral-400',
                    };

            const isOddTrailing =
              goalTiles.length > 3 && goalTiles.length % 2 === 1 && idx === goalTiles.length - 1;

            return (
              <button
                key={tile.key}
                type="button"
                onClick={() =>
                  onOpenGoalModal(tile.key, showMissedGoalsOnRestDay ? firstMissedDay : selectedDay)
                }
                className={`min-w-0 overflow-hidden rounded-[14px] border ${
                  goalTiles.length === 3 ? 'p-2.5 sm:p-3.5' : 'p-3 sm:p-3.5'
                } text-right flex flex-col justify-between transition-all active:scale-[0.98] cursor-pointer ${
                  tileStyles.card
                } ${isOddTrailing ? 'col-span-2' : ''}`}
              >
                <div className="flex items-center justify-between gap-1.5 w-full min-w-0">
                  <span
                    className={`text-[13px] font-medium leading-snug truncate ${tileStyles.title}`}
                  >
                    {tile.label}
                  </span>
                  {status === 'done' && (
                    <span
                      aria-label="مكتمل"
                      className="w-5 h-5 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0"
                    >
                      <Check size={12} strokeWidth={2.75} />
                    </span>
                  )}
                </div>

                <div
                  className={`font-display ${
                    goalTiles.length === 3
                      ? 'text-[clamp(13px,3.5vw,19px)] sm:text-[20px]'
                      : 'text-[clamp(16px,4.4vw,20px)]'
                  } font-extrabold tabular-nums leading-tight mt-2 flex flex-wrap items-baseline gap-x-1 gap-y-0.5 max-w-full ${
                    tileStyles.value
                  }`}
                >
                  <span>{formatPages(tile.done)}</span>
                  <span className="text-[0.82em] font-bold opacity-85 whitespace-nowrap">
                    من {formatPages(tile.goal)}
                  </span>
                </div>

                <div className="mt-2.5 w-full">
                  <ProgressBar
                    percent={tilePercent}
                    trackClassName={`h-1.5 w-full rounded-full overflow-hidden ${tileStyles.track}`}
                    fillClassName={tileStyles.fill}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* قسم التفاصيل والإجمالي التراكمي المطوي أسفل البطاقة */}
      <div
        className={`border-t pt-2 ${
          allGoalsCompleted ? 'border-emerald-200/80' : 'border-neutral-100'
        }`}
      >
        <button
          type="button"
          onClick={() => setDetailsOpen((v) => !v)}
          aria-expanded={detailsOpen}
          className="w-full min-h-[40px] flex items-center justify-between text-xs font-semibold text-[#4b5563] hover:text-[#0D1117] transition-colors cursor-pointer"
        >
          <span>التفاصيل</span>
          {detailsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {detailsOpen && (
          <div className="mt-2 pt-2.5 border-t border-neutral-200/70 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-emerald-700">الإجمالي التراكمي المُنجز</span>
              <span className="font-bold text-emerald-700 tabular-nums">
                {formatPages(stats.totalPages)} صفحة
              </span>
            </div>

            <div className="divide-y divide-neutral-200/60">
              <div className="py-1.5 flex items-center justify-between gap-2 text-[#4b5563]">
                <span>إجمالي الحفظ</span>
                <span className="font-semibold text-[#0D1117] tabular-nums">
                  {formatPages(stats.hifzPages)} صفحة
                </span>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2 text-[#4b5563]">
                <span>إجمالي الضبط</span>
                <span className="font-semibold text-[#0D1117] tabular-nums">
                  {formatPages(stats.dabtPages)} صفحة
                </span>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2 text-[#4b5563]">
                <span>إجمالي الكبرى</span>
                <span className="font-semibold text-[#0D1117] tabular-nums">
                  {formatPages(stats.majorReviewPages)} صفحة
                </span>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2 text-[#4b5563]">
                <span>إجمالي الصغرى</span>
                <span className="font-semibold text-[#0D1117] tabular-nums">
                  {formatPages(stats.minorReviewPages)} صفحة
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

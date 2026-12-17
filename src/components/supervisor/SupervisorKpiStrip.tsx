/**
 * ترويسة لوحة المشرف مع محدد اليوم (أسهم ‹ › + اليوم + شارة الإغلاق/الراحة)،
 * وبطاقات الملخص الثلاث في تبويب «الترتيب» فقط، وشريط سطر واحد موجز في بقية التبويبات.
 */
/**
 * ترويسة لوحة المشرف مع محدد اليوم (أسهم ‹ › + اليوم + شارة الإغلاق/الراحة)،
 * وبطاقات الملخص الثلاث في تبويب «الترتيب» فقط، وشريط سطر واحد موجز في بقية التبويبات.
 */
/**
 * ترويسة لوحة المشرف ومؤشرات الأداء الأربعة (إجمالي الطلاب، الملتزمين، المتأخرين، وإجمالي الصفحات مع تفصيله عند النقر).
 */
import { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import { SupervisorProfile } from '../../types';
import {
  DayRecordingStatus,
  getWeekSundayISO,
  shiftDateISO,
  WeekClosingSummary,
} from '../../utils/wirdDeadline';
import {
  formatArabicDateFull,
  formatArabicDateShort,
  formatArabicStudents,
  formatArabicWeekRange,
  formatPagesOneDecimal,
  getArabicDayShort,
} from '../../utils/wirdFormat';
import { SupervisorPeriod } from '../../utils/supervisorStats';
import { getAchievementTone, PercentValue } from '../common/PercentValue';

// مجموع صفحات حلقة واحدة موزّعة حسب نوع الورد
export interface CirclePagesBreakdown {
  hifz: number;
  dabt: number;
  majorReview: number;
  minorReview: number;
  review: number;
  total: number;
}

interface SupervisorKpiStripProps {
  supervisor: SupervisorProfile;
  showCards: boolean;
  navigationMode?: 'day' | 'week';
  referenceDate: string;
  referenceDayStatus: DayRecordingStatus;
  weekSummary: WeekClosingSummary;
  period: SupervisorPeriod;
  totalStudents: number;
  submittedTodayCount: number;
  missingTodayCount: number;
  weekActiveStudentsCount: number;
  weeklyCommitmentPercent: number;
  circlePagesBreakdown: CirclePagesBreakdown;
  onChangeReferenceDate: (date: string) => void;
  onOpenMissingTab: () => void;
  onCopyWeeklySummary?: () => Promise<boolean> | boolean | void;
}

const PRODUCTIVITY_TITLE: Record<SupervisorPeriod, string> = {
  day: 'إنتاجية اليوم',
  week: 'إنتاجية هذا الأسبوع',
  all: 'إجمالي الإنتاجية',
};

// شريط المؤشرات الرئيسية أعلى لوحة المشرف (عدد الطلاب، المسجّلون، مجموع الصفحات...)
export function SupervisorKpiStrip({
  supervisor,
  showCards,
  navigationMode = 'day',
  referenceDate,
  referenceDayStatus,
  weekSummary,
  period,
  totalStudents,
  submittedTodayCount,
  missingTodayCount,
  weekActiveStudentsCount,
  weeklyCommitmentPercent,
  circlePagesBreakdown,
  onChangeReferenceDate,
  onOpenMissingTab,
  onCopyWeeklySummary,
}: SupervisorKpiStripProps) {
  const [pagesBreakdownOpen, setPagesBreakdownOpen] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);

  const handleCopySummaryClick = async () => {
    if (!onCopyWeeklySummary) return;
    const result = await onCopyWeeklySummary();
    if (result !== false) {
      setSummaryCopied(true);
      window.setTimeout(() => setSummaryCopied(false), 2200);
    }
  };

  const isWeekNav = navigationMode === 'week';
  const selectedWeekSunday = getWeekSundayISO(referenceDate);
  const selectedWeekWednesday = shiftDateISO(selectedWeekSunday, 3);
  const currentWeekSunday = weekSummary.currentWeekSundayISO;
  const isCurrentWeek = selectedWeekSunday >= currentWeekSunday;

  const isAtToday = referenceDate >= weekSummary.todayISO;
  const isViewingAnotherDay = referenceDate !== weekSummary.todayISO;
  const isRestDay = isWeekNav
    ? isCurrentWeek && referenceDayStatus === 'rest'
    : referenceDayStatus === 'rest';

  const dayCompliancePercent =
    totalStudents > 0 ? Math.round((submittedTodayCount / totalStudents) * 100) : 0;
  const weekActivePercent =
    totalStudents > 0 ? Math.round((weekActiveStudentsCount / totalStudents) * 100) : 0;

  const primaryBarPercent = isRestDay ? weekActivePercent : dayCompliancePercent;
  const primaryTone = getAchievementTone(primaryBarPercent);
  const commitmentTone = getAchievementTone(weeklyCommitmentPercent);

  const handlePrevDay = () => {
    onChangeReferenceDate(shiftDateISO(referenceDate, -1));
  };

  const handleNextDay = () => {
    if (isAtToday) return;
    const next = shiftDateISO(referenceDate, 1);
    onChangeReferenceDate(next > weekSummary.todayISO ? weekSummary.todayISO : next);
  };

  const handleJumpToday = () => {
    onChangeReferenceDate(weekSummary.todayISO);
  };

  const handlePrevWeek = () => {
    const prevSunday = shiftDateISO(selectedWeekSunday, -7);
    onChangeReferenceDate(shiftDateISO(prevSunday, 3));
  };

  const handleNextWeek = () => {
    if (isCurrentWeek) return;
    const nextSunday = shiftDateISO(selectedWeekSunday, 7);
    if (nextSunday >= currentWeekSunday) {
      onChangeReferenceDate(weekSummary.defaultReferenceDateISO);
      return;
    }
    onChangeReferenceDate(shiftDateISO(nextSunday, 3));
  };

  const handleJumpCurrentWeek = () => {
    onChangeReferenceDate(weekSummary.defaultReferenceDateISO);
  };

  const breakdownItems = [
    { label: 'حفظ', pages: circlePagesBreakdown.hifz },
    { label: 'ضبط', pages: circlePagesBreakdown.dabt },
    { label: 'كبرى', pages: circlePagesBreakdown.majorReview },
    { label: 'صغرى', pages: circlePagesBreakdown.minorReview },
  ].filter((item) => item.pages > 0);

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* الترويسة ومحدد اليوم */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0D1117] truncate">
              {supervisor.name}
            </h1>
            {supervisor.circle && (
              <span className="text-xs font-medium text-neutral-500">· {supervisor.circle}</span>
            )}
          </div>
          {/* شريط حالة الأسبوع في أيام الخميس–السبت أو عند الإغلاق */}
          {(weekSummary.isTodayRestDay || weekSummary.isCurrentWeekClosed) && (
            <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600">
              {weekSummary.isCurrentWeekClosed ? (
                <Lock size={12} className="text-neutral-500 shrink-0" />
              ) : (
                <Clock size={12} className="text-[#E65300] shrink-0" />
              )}
              <span>{weekSummary.statusBannerText}</span>
              {weekSummary.isTodayRestDay && <span className="text-neutral-400">· اليوم راحة</span>}
            </div>
          )}
        </div>

        {/* محدد الأيام (في الترتيب) أو الأسابيع (في لم يسجلوا) + زر نسخ ملخص الأسبوع */}
        <div className="flex flex-wrap items-center gap-1.5 self-start md:self-auto">
          {onCopyWeeklySummary && (
            <button
              type="button"
              onClick={handleCopySummaryClick}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                summaryCopied
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-neutral-200 hover:border-[#E65300] bg-white text-[#0D1117] hover:text-[#E65300]'
              }`}
            >
              {summaryCopied ? (
                <>
                  <Check size={14} className="shrink-0" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy size={14} className="shrink-0" />
                  <span>نسخ ملخص الأسبوع</span>
                </>
              )}
            </button>
          )}

          {isWeekNav ? (
            <>
              <div className="inline-flex items-center bg-white border border-neutral-200 rounded-xl p-1 gap-1">
                <button
                  type="button"
                  onClick={handlePrevWeek}
                  aria-label="الأسبوع السابق"
                  className="w-9 h-9 rounded-lg hover:bg-[#F7F8FA] text-[#0D1117] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight size={17} />
                </button>

                <div className="px-2.5 text-center min-w-[132px] sm:min-w-[155px]">
                  <div className="text-xs sm:text-sm font-bold text-[#0D1117] leading-tight whitespace-nowrap tabular-nums">
                    {formatArabicWeekRange(selectedWeekSunday, selectedWeekWednesday)}
                  </div>
                  <div className="text-[10px] font-medium text-neutral-400 leading-tight mt-0.5 whitespace-nowrap">
                    {isCurrentWeek ? 'الأسبوع الحالي' : 'أسبوع سابق'}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isCurrentWeek}
                  onClick={handleNextWeek}
                  aria-label="الأسبوع التالي"
                  className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                    isCurrentWeek
                      ? 'text-neutral-300 bg-neutral-50 cursor-not-allowed'
                      : 'hover:bg-[#F7F8FA] text-[#0D1117] cursor-pointer'
                  }`}
                >
                  <ChevronLeft size={17} />
                </button>
              </div>

              {!isCurrentWeek && (
                <button
                  type="button"
                  onClick={handleJumpCurrentWeek}
                  className="min-h-[44px] px-3 rounded-xl border border-neutral-200 hover:border-[#E65300] bg-white text-xs font-semibold text-[#0D1117] hover:text-[#E65300] transition-colors cursor-pointer whitespace-nowrap"
                >
                  الأسبوع الحالي
                </button>
              )}
            </>
          ) : (
            <>
              <div className="inline-flex items-center bg-white border border-neutral-200 rounded-xl p-1 gap-1">
                <button
                  type="button"
                  onClick={handlePrevDay}
                  aria-label="اليوم السابق"
                  className="w-9 h-9 rounded-lg hover:bg-[#F7F8FA] text-[#0D1117] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight size={17} />
                </button>

                <div className="px-2 text-center min-w-[126px] sm:min-w-[155px]">
                  <div className="text-xs sm:text-sm font-bold text-[#0D1117] leading-tight whitespace-nowrap flex items-center justify-center gap-1.5">
                    <span className="sm:hidden">
                      {formatArabicDateShort(referenceDate)} ({getArabicDayShort(referenceDate)})
                    </span>
                    <span className="hidden sm:inline">{formatArabicDateFull(referenceDate)}</span>
                    {isRestDay && (
                      <span className="px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-500 text-[10px] font-semibold leading-none">
                        راحة
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isAtToday}
                  onClick={handleNextDay}
                  aria-label="اليوم التالي"
                  className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                    isAtToday
                      ? 'text-neutral-300 bg-neutral-50 cursor-not-allowed'
                      : 'hover:bg-[#F7F8FA] text-[#0D1117] cursor-pointer'
                  }`}
                >
                  <ChevronLeft size={17} />
                </button>
              </div>

              {isViewingAnotherDay && (
                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="min-h-[44px] px-3 rounded-xl border border-neutral-200 hover:border-[#E65300] bg-white text-xs font-semibold text-[#0D1117] hover:text-[#E65300] transition-colors cursor-pointer whitespace-nowrap"
                >
                  اليوم
                </button>
              )}
            </>
          )}
        </div>
      </section>

      {/* في بقية التبويبات: شريط سطر واحد فقط */}
      {!showCards ? (
        <div
          aria-label="ملخص سريع للحلقة"
          className="px-4 py-2.5 rounded-2xl bg-white border border-neutral-200/90 text-xs text-neutral-600 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1"
        >
          <strong className="text-[#0D1117] font-bold">
            {formatArabicStudents(totalStudents)}
          </strong>
          <span className="text-neutral-300" aria-hidden="true">
            ·
          </span>
          {!isCurrentWeek ? (
            <span className="text-emerald-700 font-semibold">
              سجّلوا في هذا الأسبوع {weekActiveStudentsCount}
            </span>
          ) : isRestDay ? (
            <>
              <span className="text-neutral-500 font-medium">اليوم راحة</span>
              <span className="text-neutral-300" aria-hidden="true">
                ·
              </span>
              <span className="text-emerald-700 font-semibold">
                سجّلوا هذا الأسبوع {weekActiveStudentsCount}
              </span>
            </>
          ) : (
            <>
              <span
                className={
                  submittedTodayCount > 0 ? 'text-emerald-700 font-semibold' : 'text-neutral-400'
                }
              >
                {submittedTodayCount} سجّلوا اليوم
              </span>
              <span className="text-neutral-300" aria-hidden="true">
                ·
              </span>
              <span
                className={
                  missingTodayCount > 0 ? 'text-[#E65300] font-semibold' : 'text-neutral-400'
                }
              >
                {missingTodayCount} لم يسجلوا اليوم
              </span>
            </>
          )}
        </div>
      ) : (
        <>
          {/* بطاقات الملخص الثلاث في تبويب «الترتيب» فقط */}
          <section
            aria-label="ملخص الحلقة"
            className={`grid grid-cols-1 sm:grid-cols-3 gap-3 ${
              pagesBreakdownOpen ? 'sm:items-start' : ''
            }`}
          >
            {/* البطاقة 1: سجّلوا اليوم / اليوم راحة + المقياس الأسبوعي */}
            <div className="bg-white border border-neutral-200/90 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                <span>{isRestDay ? 'اليوم راحة' : 'سجّلوا اليوم'}</span>
                {isRestDay ? (
                  <Sparkles size={15} className="text-neutral-400 shrink-0" />
                ) : (
                  <CheckCircle2
                    size={15}
                    className={
                      submittedTodayCount > 0
                        ? 'text-emerald-700 shrink-0'
                        : 'text-neutral-400 shrink-0'
                    }
                  />
                )}
              </div>

              {isRestDay ? (
                <div>
                  <div className="font-display text-lg font-bold text-[#0D1117] tabular-nums">
                    سجّلوا هذا الأسبوع{' '}
                    <span className={primaryTone.text}>{weekActiveStudentsCount}</span>{' '}
                    <span className="text-sm font-medium text-neutral-500">
                      من {formatArabicStudents(totalStudents, 'gen')}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                    سجّلوا يوماً على الأقل: {weekActiveStudentsCount}
                  </p>
                </div>
              ) : (
                <div>
                  <div className="font-display text-xl sm:text-2xl font-bold tabular-nums text-[#0D1117] flex items-baseline justify-between gap-2">
                    <span>
                      <span className={primaryTone.text}>{submittedTodayCount}</span>{' '}
                      <span className="text-sm font-medium text-neutral-500">
                        من {totalStudents}
                      </span>
                    </span>
                    <PercentValue
                      value={dayCompliancePercent}
                      className={`text-xs font-bold ${primaryTone.text}`}
                    />
                  </div>
                  <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                    هذا الأسبوع: {weekActiveStudentsCount} من{' '}
                    {formatArabicStudents(totalStudents, 'gen')}
                  </p>
                </div>
              )}

              <div className="h-2 w-full rounded-full bg-neutral-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${primaryTone.bar}`}
                  style={{ width: `${Math.min(100, primaryBarPercent)}%` }}
                />
              </div>
            </div>

            {/* البطاقة 2: إنتاجية الفترة مع مربع التفاصيل أسفلها مباشرة */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => breakdownItems.length > 0 && setPagesBreakdownOpen((v) => !v)}
                aria-expanded={pagesBreakdownOpen}
                className={`w-full flex-1 bg-white rounded-2xl p-4 text-right transition-colors border space-y-1.5 ${
                  breakdownItems.length > 0 ? 'cursor-pointer' : 'cursor-default'
                } ${
                  pagesBreakdownOpen
                    ? 'border-[#0D1117]'
                    : 'border-neutral-200/90 hover:border-[#E65300]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                  <span>{PRODUCTIVITY_TITLE[period]}</span>
                  <BookOpen size={15} className="text-neutral-400 shrink-0" />
                </div>

                <div
                  className={`font-display text-xl sm:text-2xl font-bold tabular-nums ${
                    circlePagesBreakdown.total > 0 ? 'text-[#0D1117]' : 'text-neutral-400'
                  }`}
                >
                  {circlePagesBreakdown.total > 0
                    ? `${formatPagesOneDecimal(circlePagesBreakdown.total)} صفحة`
                    : '0 صفحة'}
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 tabular-nums pt-0.5">
                  <span>
                    حفظ{' '}
                    <strong
                      className={
                        circlePagesBreakdown.hifz > 0
                          ? 'text-[#0D1117]'
                          : 'text-neutral-400 font-normal'
                      }
                    >
                      {formatPagesOneDecimal(circlePagesBreakdown.hifz)}
                    </strong>{' '}
                    · مراجعة{' '}
                    <strong
                      className={
                        circlePagesBreakdown.review > 0
                          ? 'text-[#0D1117]'
                          : 'text-neutral-400 font-normal'
                      }
                    >
                      {formatPagesOneDecimal(circlePagesBreakdown.review)}
                    </strong>
                  </span>
                  {breakdownItems.length > 0 &&
                    (pagesBreakdownOpen ? (
                      <ChevronUp size={14} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={14} aria-hidden="true" />
                    ))}
                </div>
              </button>

              {pagesBreakdownOpen && breakdownItems.length > 0 && (
                <div
                  aria-label="تفصيل الإنتاجية"
                  className="bg-white border border-neutral-200/90 rounded-2xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xs sm:text-sm font-bold text-[#0D1117]">
                      تفاصيل {PRODUCTIVITY_TITLE[period]}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setPagesBreakdownOpen(false)}
                      aria-label="إغلاق تفاصيل الإنتاجية"
                      className="w-7 h-7 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] flex items-center justify-center cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {breakdownItems.map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl bg-[#F7F8FA] border border-neutral-200/70 px-3 py-2 flex items-baseline justify-between gap-2"
                      >
                        <span className="text-xs font-semibold text-neutral-600">{item.label}</span>
                        <span className="font-display text-sm font-bold text-[#0D1117] tabular-nums whitespace-nowrap">
                          {formatPagesOneDecimal(item.pages)} صفحة
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* البطاقة 3: حالة اليوم والالتزام الأسبوعي */}
            <button
              type="button"
              onClick={onOpenMissingTab}
              className="bg-white border border-neutral-200/90 hover:border-[#E65300] rounded-2xl p-4 text-right transition-colors cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                <span>حالة اليوم</span>
                <CalendarDays size={15} className="text-[#E65300] shrink-0" />
              </div>

              <div className="font-display text-lg sm:text-xl font-bold text-[#0D1117] leading-snug">
                {isRestDay
                  ? 'راحة'
                  : weekSummary.isCurrentWeekClosed
                    ? 'الأسبوع أُغلق'
                    : missingTodayCount === 0
                      ? 'الجميع سجّلوا ✓'
                      : 'مفتوح للتسجيل'}
              </div>

              <div className="text-xs text-neutral-500 tabular-nums flex items-center justify-between gap-2 pt-0.5">
                <span>
                  التزام الأسبوع:{' '}
                  <PercentValue
                    value={weeklyCommitmentPercent}
                    className={`font-bold ${commitmentTone.text}`}
                  />
                </span>
                <span className="text-[11px] text-neutral-400 whitespace-nowrap">
                  {weekSummary.statusBannerText}
                </span>
              </div>
            </button>
          </section>
        </>
      )}
    </div>
  );
}

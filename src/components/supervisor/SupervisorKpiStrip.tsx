/**
 * بطاقة هوية المشرف (أفاتار + الاسم + البرنامج/قائمة التبديل + شارتا المؤقت ويوم الراحة)،
 * وزر «نسخ ملخص الأسبوع» الدائم بعرض كامل تحت بطاقة الهوية في جميع التبويبات،
 * ومحدد التاريخ/الأسبوع وبطاقات الملخص في تبويبي «الترتيب» و«لم يسجلوا» فقط.
 */
import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  FileText,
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
  getArabicDayName,
  getArabicDayShort,
} from '../../utils/wirdFormat';
import { SupervisorPeriod } from '../../utils/supervisorStats';
import { HeaderCopyStatus } from '../common/DashboardHeader';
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
  activeCircle: string;
  availableCircles: string[];
  onChangeCircle?: (circle: string) => void;
  copyStatus: HeaderCopyStatus;
  onCopyWeeklySummary: () => void;
  onOpenManualSummary: () => void;
  showDateAndBar: boolean;
  showCards: boolean;
  navigationMode?: 'day' | 'week';
  referenceDate: string;
  referenceDayStatus: DayRecordingStatus;
  weekSummary: WeekClosingSummary;
  isSelectedWeekClosed: boolean;
  period: SupervisorPeriod;
  totalStudents: number;
  submittedTodayCount: number;
  missingTodayCount: number;
  weekActiveStudentsCount: number;
  weekZeroStudentsCount: number;
  weekCompletedAllCount: number;
  weeklyIncompleteCount: number;
  circlePagesBreakdown: CirclePagesBreakdown;
  onChangeReferenceDate: (date: string) => void;
  onOpenMissingTab: () => void;
}

// شريط المؤشرات الرئيسية أعلى لوحة المشرف (عدد الطلاب، المسجّلون، مجموع الصفحات...)
export function SupervisorKpiStrip({
  supervisor,
  activeCircle,
  availableCircles,
  onChangeCircle,
  copyStatus,
  onCopyWeeklySummary,
  onOpenManualSummary,
  showDateAndBar,
  showCards,
  navigationMode = 'day',
  referenceDate,
  referenceDayStatus,
  weekSummary,
  isSelectedWeekClosed,
  period,
  totalStudents,
  submittedTodayCount,
  missingTodayCount,
  weekActiveStudentsCount,
  weekZeroStudentsCount,
  weekCompletedAllCount,
  weeklyIncompleteCount,
  circlePagesBreakdown,
  onChangeReferenceDate,
  onOpenMissingTab,
}: SupervisorKpiStripProps) {
  const [pagesBreakdownOpen, setPagesBreakdownOpen] = useState(false);

  const hasMultipleCircles = availableCircles.length > 1 && Boolean(onChangeCircle);

  const isWeekNav = navigationMode === 'week';
  const selectedWeekSunday = getWeekSundayISO(referenceDate);
  const selectedWeekWednesday = shiftDateISO(selectedWeekSunday, 3);
  const currentWeekSunday = weekSummary.currentWeekSundayISO;
  const isCurrentWeek = selectedWeekSunday >= currentWeekSunday;

  const isAtToday = referenceDate >= weekSummary.todayISO;
  const isReferenceToday = referenceDate === weekSummary.todayISO;
  const isViewingAnotherDay = !isReferenceToday;
  const isRestDay = isWeekNav ? false : referenceDayStatus === 'rest';

  const selectedDayName = getArabicDayName(referenceDate);
  const selectedDayLabel = isReferenceToday ? 'اليوم' : selectedDayName;

  const dayCompliancePercent =
    totalStudents > 0 ? Math.round((submittedTodayCount / totalStudents) * 100) : 0;
  const weekActivePercent =
    totalStudents > 0 ? Math.round((weekActiveStudentsCount / totalStudents) * 100) : 0;

  const primaryBarPercent = isRestDay ? weekActivePercent : dayCompliancePercent;
  const primaryTone = getAchievementTone(primaryBarPercent);

  // ألوان الأرقام الناقصة: محايد في الوضع المعتاد، عنبري قبل الإغلاق بـ24 ساعة، أحمر قبل 3 ساعات
  const missingToneClass =
    isCurrentWeek && !isSelectedWeekClosed && weekSummary.closingUrgency === 'critical'
      ? 'text-red-700 font-semibold'
      : isCurrentWeek && !isSelectedWeekClosed && weekSummary.closingUrgency === 'soon'
        ? 'text-amber-700 font-semibold'
        : 'text-neutral-600 font-medium';

  const primaryPercentClass =
    primaryBarPercent <= 0
      ? 'text-neutral-400'
      : primaryBarPercent >= 100
        ? 'text-emerald-700'
        : 'text-neutral-700';

  // شارة مؤقت الإغلاق: محايدة في الوضع المعتاد، وتتدرج عنبري ثم أحمر مع اقتراب الإغلاق
  const timerBadgeToneClass =
    weekSummary.closingUrgency === 'critical'
      ? 'bg-red-50 text-red-700 border-red-200'
      : weekSummary.closingUrgency === 'soon'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-[#F7F8FA] text-neutral-600 border-neutral-200/90';

  const productivityTitle =
    period === 'day'
      ? `إنتاجية ${selectedDayLabel}`
      : period === 'week'
        ? isCurrentWeek
          ? 'إنتاجية هذا الأسبوع'
          : 'إنتاجية الأسبوع'
        : 'إجمالي الإنتاجية';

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
    { label: 'مراجعة كبرى', pages: circlePagesBreakdown.majorReview },
    { label: 'مراجعة صغرى', pages: circlePagesBreakdown.minorReview },
  ].filter((item) => item.pages > 0);

  // حالة التسجيل الواضحة بدون أي تعارض مع شارة «يوم راحة»
  const statusCardLabel = isRestDay
    ? `حالة ${selectedDayLabel}`
    : isReferenceToday
      ? 'حالة اليوم'
      : 'حالة الأسبوع';

  const statusCardHeadline = isRestDay
    ? 'يوم راحة'
    : isSelectedWeekClosed
      ? 'التسجيل مغلق'
      : missingTodayCount === 0
        ? 'الجميع سجّلوا ✓'
        : weekSummary.isTodayRestDay
          ? 'التعويض مفتوح'
          : 'مفتوح للتسجيل';

  return (
    <div className="space-y-3 sm:space-y-3.5">
      {/* بطاقة هوية المشرف (للهوية ومؤقت الإغلاق فقط — دون قص اسم المشرف أبداً) */}
      <section
        aria-label="بطاقة هوية المشرف"
        className="bg-white border border-neutral-200/75 rounded-[20px] p-4 shadow-[0_2px_12px_-2px_rgba(13,17,23,0.06)]"
      >
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-neutral-400 leading-tight mb-0.5">حيّاك الله</p>

          <h1 className="font-display text-[20px] font-bold text-[#0D1117] leading-snug break-words">
            <bdi>{supervisor.name}</bdi>
          </h1>

          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-medium text-neutral-500 tabular-nums min-w-0">
            {hasMultipleCircles ? (
              <div className="relative inline-flex items-center min-w-0">
                <select
                  aria-label="تبديل البرنامج"
                  value={activeCircle}
                  onChange={(e) => onChangeCircle?.(e.target.value)}
                  className="appearance-none bg-transparent pr-0 pl-4 py-0 text-xs font-medium text-neutral-500 hover:text-[#0D1117] focus:text-[#E65300] cursor-pointer outline-none max-w-full"
                >
                  {availableCircles.map((circle) => (
                    <option key={circle} value={circle}>
                      {circle}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={12}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 text-neutral-400"
                />
              </div>
            ) : activeCircle ? (
              <span>
                <bdi>{activeCircle}</bdi>
              </span>
            ) : null}

            {activeCircle && (
              <span className="text-neutral-300 shrink-0" aria-hidden="true">
                ·
              </span>
            )}
            <span className="whitespace-nowrap shrink-0">
              {formatArabicStudents(totalStudents)}
            </span>
          </div>
        </div>

        {/* شارة مؤقت الإغلاق بمسافة 12px تحت سطر البرنامج */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] tabular-nums leading-tight ${timerBadgeToneClass}`}
          >
            {weekSummary.isCurrentWeekClosed ? (
              <>
                <Lock size={12} className="shrink-0 opacity-80" />
                <span className="font-semibold">التسجيل مغلق · يفتح الأحد</span>
              </>
            ) : (
              <>
                <Clock size={12} className="shrink-0 opacity-80" />
                <span className="font-medium">
                  يُغلق بعد{' '}
                  <strong className="font-bold">
                    <bdi>{weekSummary.compactTimerLabel}</bdi>
                  </strong>
                  <span className="font-normal opacity-75">
                    {' '}
                    · {weekSummary.cutoffDayLabel} {weekSummary.cutoffTimeLabel}
                  </span>
                </span>
              </>
            )}
          </span>
        </div>
      </section>

      {/* زر «نسخ ملخص الأسبوع» الدائم بعرض كامل تحت بطاقة الهوية مباشرة وفي جميع التبويبات */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={copyStatus === 'failed' ? onOpenManualSummary : onCopyWeeklySummary}
          className={`w-full min-h-[44px] px-4 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.99] ${
            copyStatus === 'copied'
              ? 'bg-emerald-600 text-white'
              : copyStatus === 'failed'
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-[#E65300] hover:bg-[#CC4900] text-white'
          }`}
        >
          {copyStatus === 'copied' ? (
            <span>✓ تم النسخ</span>
          ) : copyStatus === 'failed' ? (
            <>
              <AlertCircle size={16} />
              <span>تعذّر النسخ</span>
            </>
          ) : (
            <>
              <Copy size={16} />
              <span>نسخ ملخص الأسبوع</span>
            </>
          )}
        </button>

        {copyStatus === 'failed' && (
          <button
            type="button"
            onClick={onOpenManualSummary}
            className="w-full min-h-[40px] px-3.5 rounded-xl bg-white border border-neutral-200 hover:border-[#E65300] text-xs font-semibold text-[#0D1117] hover:text-[#E65300] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileText size={14} />
            <span>فتح الملخص للتحديد اليدوي</span>
          </button>
        )}
      </div>

      {/* محدد التاريخ/الأسبوع وحالة اليوم (يظهر فقط في تبويبي الترتيب ولم يسجلوا) */}
      {showDateAndBar && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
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
                          {formatArabicDateShort(referenceDate)} ({getArabicDayShort(referenceDate)}
                          )
                        </span>
                        <span className="hidden sm:inline">
                          {formatArabicDateFull(referenceDate)}
                        </span>
                        {isRestDay && (
                          <span className="text-[11px] font-medium text-neutral-400">· راحة</span>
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

            {weekSummary.isTodayRestDay && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-lg border border-neutral-200/80 bg-neutral-100 text-neutral-600 text-[11px] font-semibold leading-tight whitespace-nowrap shrink-0">
                اليوم: راحة
              </span>
            )}
          </div>

          {!isWeekNav && isViewingAnotherDay && (
            <p className="text-[11px] font-medium text-neutral-500 px-0.5">
              {weekSummary.isTodayRestDay && referenceDate === weekSummary.defaultReferenceDateISO
                ? `يعرض آخر يوم رصد · ${selectedDayName}`
                : isRestDay
                  ? `يعرض يوم راحة · ${selectedDayName}`
                  : `يعرض يوم ${selectedDayName}`}
            </p>
          )}
        </div>
      )}

      {/* شريط الملخص الموجز في تبويب «لم يسجلوا» فقط (لا يظهر في الطالب أو الأهداف) */}
      {showDateAndBar && !showCards && (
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
          <span className="text-emerald-700 font-semibold">
            {weekCompletedAllCount} أكملوا الأسبوع
          </span>
          <span className="text-neutral-300" aria-hidden="true">
            ·
          </span>
          <span className={weeklyIncompleteCount > 0 ? missingToneClass : 'text-neutral-400'}>
            {weeklyIncompleteCount} لم يكملوا الأسبوع
          </span>
        </div>
      )}

      {/* بطاقات الملخص الثلاث في تبويب «الترتيب» فقط */}
      {showDateAndBar && showCards && (
        <section
          aria-label="ملخص الحلقة"
          className={`grid grid-cols-1 sm:grid-cols-3 gap-3 ${
            pagesBreakdownOpen ? 'sm:items-start' : ''
          }`}
        >
          {/* البطاقة 1: سجّلوا اليوم المحدد أو ملخص الأسبوع في يوم الراحة */}
          {/* البطاقة 1: سجّلوا اليوم / اليوم راحة + المقياس الأسبوعي */}
          <div className="bg-white border border-neutral-200/90 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
              <span>
                {isRestDay
                  ? `سجّلوا هذا الأسبوع (${selectedDayName} راحة)`
                  : `سجّلوا ${selectedDayLabel}`}
              </span>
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
                <div className="font-display text-xl sm:text-2xl font-bold tabular-nums text-[#0D1117] flex items-baseline justify-between gap-2">
                  <span>
                    <span
                      className={
                        weekActiveStudentsCount > 0 ? 'text-[#0D1117]' : 'text-neutral-400'
                      }
                    >
                      {weekActiveStudentsCount}
                    </span>{' '}
                    <span className="text-sm font-medium text-neutral-500">من {totalStudents}</span>
                  </span>
                  <PercentValue
                    value={weekActivePercent}
                    className={`text-xs font-bold ${primaryPercentClass}`}
                  />
                </div>
                <p className="text-[11px] text-neutral-500 mt-1 tabular-nums">
                  <span
                    className={weekZeroStudentsCount > 0 ? missingToneClass : 'text-neutral-400'}
                  >
                    {weekZeroStudentsCount} لم يسجلوا أي يوم
                  </span>
                </p>
              </div>
            ) : (
              <div>
                <div className="font-display text-xl sm:text-2xl font-bold tabular-nums text-[#0D1117] flex items-baseline justify-between gap-2">
                  <span>
                    <span
                      className={submittedTodayCount > 0 ? 'text-[#0D1117]' : 'text-neutral-400'}
                    >
                      {submittedTodayCount}
                    </span>{' '}
                    <span className="text-sm font-medium text-neutral-500">من {totalStudents}</span>
                  </span>
                  <PercentValue
                    value={dayCompliancePercent}
                    className={`text-xs font-bold ${primaryPercentClass}`}
                  />
                </div>
                <p className="text-[11px] text-neutral-500 mt-1 tabular-nums flex flex-wrap items-center gap-x-1.5">
                  <span className={missingTodayCount > 0 ? missingToneClass : 'text-neutral-400'}>
                    {missingTodayCount} لم يسجلوا {selectedDayLabel}
                  </span>
                  <span className="text-neutral-300" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    الأسبوع: {weekActiveStudentsCount} من {totalStudents}
                  </span>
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
                  ? 'border-[#E65300]'
                  : 'border-neutral-200/90 hover:border-neutral-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                <span>{productivityTitle}</span>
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
                    تفاصيل {productivityTitle}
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

          {/* البطاقة 3: حالة التسجيل + عدد من لم يكملوا الأسبوع (بلا تعارض مع «يوم راحة» وبلا تكرار للمؤقت) */}
          {/* البطاقة 3: حالة اليوم والالتزام الأسبوعي */}
          <button
            type="button"
            onClick={onOpenMissingTab}
            className="bg-white border border-neutral-200/90 hover:border-neutral-300 rounded-2xl p-4 text-right transition-colors cursor-pointer space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
              <span>{statusCardLabel}</span>
              <CalendarDays size={15} className="text-neutral-400 shrink-0" />
            </div>

            <div className="font-display text-lg sm:text-xl font-bold text-[#0D1117] leading-snug">
              {statusCardHeadline}
            </div>

            <div className="text-xs text-neutral-500 tabular-nums flex items-center justify-between gap-2 pt-0.5">
              <span>
                لم يكملوا الأسبوع:{' '}
                <strong
                  className={
                    weeklyIncompleteCount > 0 ? missingToneClass : 'text-emerald-700 font-semibold'
                  }
                >
                  {weeklyIncompleteCount}
                </strong>
              </span>
              <span className="text-[11px] text-emerald-700 font-semibold whitespace-nowrap">
                أكملوا: {weekCompletedAllCount}
              </span>
            </div>
          </button>
        </section>
      )}
    </div>
  );
}

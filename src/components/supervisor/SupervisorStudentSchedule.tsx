/**
 * شاشة تفاصيل الطالب: بطاقة مقاييس بصف لكل مقياس (الهدف اليومي، المنجز هذا الأسبوع، أيام التسجيل)،
 * وجدول/بطاقات الأيام المعتمدة على getDayStatus مع دمج الأيام الفارغة المتتالية وإخفاء الراحة في عرض الأسبوع.
 */
import { ArrowRight, CheckCircle2, Target } from 'lucide-react';
import { DailyWirdEntry, StudentProfile, WeeklyDeadlineSettings } from '../../types';
import { DayRecordingStatus, getDayStatus, WeekClosingSummary } from '../../utils/wirdDeadline';
import {
  formatArabicDateFull,
  formatArabicDateShort,
  formatArabicDays,
  formatPagesOneDecimal,
  formatWirdCategoryRange,
  getArabicDayShort,
} from '../../utils/wirdFormat';
import {
  computeDayGoalPercent,
  getDailyCombinedGoal,
  getEntryReviewPages,
  getEntryTotalPages,
} from '../../utils/wirdStats';
import { SupervisorStudentRow } from '../../utils/supervisorStats';
import { getStudentEffectiveTargetForDate } from '../../utils/circleTargetMemory';
import { getAchievementTone, PercentValue } from '../common/PercentValue';

export type InquiryRange = 'week' | '14' | '30';

interface SupervisorStudentScheduleProps {
  inspectedRow: SupervisorStudentRow;
  inquiryDates: string[];
  historyRange: InquiryRange;
  weekSummary: WeekClosingSummary;
  now: Date;
  deadlineSettings: WeeklyDeadlineSettings;
  hasLateException: (studentId: string, dateISO: string) => boolean;
  getEntryForDate: (studentId: string, date: string) => DailyWirdEntry | undefined;
  onChangeHistoryRange: (range: InquiryRange) => void;
  onEditTarget: (student: StudentProfile) => void;
  onBackToList?: () => void;
  subSupervisors?: readonly string[];
  onChangeSubSupervisor?: (studentId: string, subSupervisor: string) => void;
}

type ScheduleDisplayRow =
  | {
      kind: 'day';
      dateISO: string;
      status: DayRecordingStatus;
      entry?: DailyWirdEntry;
    }
  | {
      kind: 'merged';
      key: string;
      status: 'open' | 'missed' | 'rest';
      startDateISO: string; // الأقدم
      endDateISO: string; // الأحدث
      count: number;
    };

function formatDateSpanArabic(olderISO: string, newerISO: string): string {
  if (olderISO === newerISO) return formatArabicDateShort(olderISO);
  const [y1, m1, d1] = olderISO.split('-').map(Number);
  const [y2, m2, d2] = newerISO.split('-').map(Number);
  if (y1 === y2 && m1 === m2) {
    const newerFull = formatArabicDateShort(newerISO); // e.g. "12 ديسمبر"
    const monthPart = newerFull.replace(/^\d+\s*/, '');
    return `${d1}–${d2} ${monthPart}`;
  }
  return `${formatArabicDateShort(olderISO)} – ${formatArabicDateShort(newerISO)}`;
}

function getReviewSubItems(entry?: DailyWirdEntry) {
  if (!entry) return [];
  return [
    { label: 'ضبط', item: entry.dabt },
    { label: 'كبرى', item: entry.majorReview },
    { label: 'صغرى', item: entry.minorReview },
  ].filter((x) => x.item.completed && x.item.pages > 0);
}

// جدول أسبوعي لطالب واحد يعرضه المشرف: ما سجّله الطالب في كل يوم من أيام التسجيل
export function SupervisorStudentSchedule({
  inspectedRow,
  inquiryDates,
  historyRange,
  weekSummary,
  now,
  deadlineSettings,
  hasLateException,
  getEntryForDate,
  onChangeHistoryRange,
  onEditTarget,
  onBackToList,
  subSupervisors,
  onChangeSubSupervisor,
}: SupervisorStudentScheduleProps) {
  const { student, stats, weekMetrics } = inspectedRow;
  const dailyGoal = getDailyCombinedGoal(student.target);
  const weekTone = getAchievementTone(weekMetrics.goalPercent);
  const requiredDaysCount = Math.max(1, weekSummary.requiredDatesSoFar.length);

  const hasMajorReview = (student.target.majorReviewPages ?? 0) > 0;
  const nonZeroTargetParts = [
    student.target.totalHifzPages > 0
      ? `حفظ ${formatPagesOneDecimal(student.target.totalHifzPages)}`
      : null,
    (student.target.dabtPages ?? 0) > 0
      ? `ضبط ${formatPagesOneDecimal(student.target.dabtPages ?? 0)}`
      : null,
    hasMajorReview
      ? `مراجعة كبرى ${formatPagesOneDecimal(student.target.majorReviewPages ?? 0)}`
      : null,
    (student.target.minorReviewPages ?? 0) > 0
      ? `${hasMajorReview ? 'صغرى' : 'مراجعة صغرى'} ${formatPagesOneDecimal(
          student.target.minorReviewPages ?? 0,
        )}`
      : null,
  ].filter(Boolean) as string[];

  // بناء صفوف الجدول باستخدام getDayStatus مع دمج الأيام الفارغة أو الراحة المتتالية
  const displayRows: ScheduleDisplayRow[] = [];
  const cutoffDow = deadlineSettings.cutoffDayOfWeek ?? 4;
  const cutoffTime = deadlineSettings.cutoffTime || '16:00';
  const timeZone = deadlineSettings.timeZone || 'Asia/Riyadh';

  for (const dateISO of inquiryDates) {
    const entry = getEntryForDate(student.id, dateISO);
    const total = entry ? getEntryTotalPages(entry) : 0;
    const status = getDayStatus(dateISO, now, {
      isRegistered: total > 0,
      hasLateException: hasLateException(student.id, dateISO),
      cutoffDayOfWeek: cutoffDow,
      cutoffTime,
      timeZone,
    });

    // في عرض الأسبوع: تُخفى أيام الراحة
    if (historyRange === 'week' && status === 'rest') {
      continue;
    }

    if (status === 'registered') {
      displayRows.push({ kind: 'day', dateISO, status, entry });
      continue;
    }

    const last = displayRows[displayRows.length - 1];
    if (last && last.kind === 'merged' && last.status === status) {
      // inquiryDates مرتبة تنازليًا (الأحدث أولاً)، لذا dateISO هو الأقدم
      last.startDateISO = dateISO;
      last.count += 1;
    } else if (last && last.kind === 'day' && last.status === status) {
      displayRows[displayRows.length - 1] = {
        kind: 'merged',
        key: `${status}_${dateISO}_${last.dateISO}`,
        status,
        startDateISO: dateISO,
        endDateISO: last.dateISO,
        count: 2,
      };
    } else {
      displayRows.push({ kind: 'day', dateISO, status });
    }
  }

  const getStatusLabel = (status: DayRecordingStatus) => {
    if (status === 'rest') return 'راحة';
    if (status === 'missed') return 'فائت';
    if (status === 'registered') return 'مسجّل';
    return 'لم يسجل بعد';
  };

  const rangeOptions: { key: InquiryRange; label: string }[] = [
    { key: 'week', label: 'الأسبوع' },
    { key: '14', label: '14 يوماً' },
    { key: '30', label: '30 يوماً' },
  ];

  return (
    <div className="lg:col-span-8 space-y-4">
      {/* زر العودة للقائمة على الهاتف */}
      {onBackToList && (
        <button
          type="button"
          onClick={onBackToList}
          className="lg:hidden inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-white border border-neutral-200 text-xs font-bold text-[#0D1117] hover:border-[#E65300] cursor-pointer"
        >
          <ArrowRight size={15} />
          <span>قائمة الطلاب</span>
        </button>
      )}

      {/* بطاقة تفاصيل الطالب بصف لكل مقياس (مع إخفاء البريد) */}
      <div className="bg-white border border-neutral-200/90 rounded-3xl overflow-x-clip">
        <div className="p-4 sm:p-5 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0D1117] truncate">
              {student.name}
            </h2>
            {student.circle && <p className="text-xs text-neutral-500 mt-0.5">{student.circle}</p>}
          </div>

          <button
            type="button"
            onClick={() => onEditTarget(student)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#FFF3EC] hover:bg-[#FFE4D4] text-[#E65300] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Target size={15} />
            <span>تعديل الهدف</span>
          </button>
        </div>

        <div className="divide-y divide-neutral-100">
          {/* المشرف المسؤول (يظهر فقط في واجهة المشرف العام) */}
          {subSupervisors && subSupervisors.length > 0 && onChangeSubSupervisor && (
            <div className="px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label
                htmlFor={`sub-supervisor-select-${student.id}`}
                className="text-xs font-medium text-neutral-500"
              >
                المشرف المسؤول
              </label>
              <select
                id={`sub-supervisor-select-${student.id}`}
                value={(student.subSupervisor || '').trim()}
                onChange={(e) => onChangeSubSupervisor(student.id, e.target.value)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-xs font-bold text-[#0D1117] focus:bg-white focus:border-[#E65300] cursor-pointer"
              >
                <option value="">بدون مشرف</option>
                {subSupervisors.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* الصف 1: الهدف اليومي */}
          <div className="px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <span className="text-xs font-medium text-neutral-500">الهدف اليومي</span>
            <div className="text-right sm:text-left">
              <div className="text-sm font-bold text-[#0D1117] tabular-nums">
                {formatPagesOneDecimal(dailyGoal)} صفحة
              </div>
              {nonZeroTargetParts.length > 0 && (
                <div className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
                  {nonZeroTargetParts.join(' · ')}
                </div>
              )}
            </div>
          </div>

          {/* الصف 2: المنجز هذا الأسبوع + نسبة الأسبوع */}
          <div className="px-4 py-3.5 sm:px-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-neutral-500">المنجز هذا الأسبوع</span>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="text-sm font-bold text-[#0D1117]">
                  {formatPagesOneDecimal(weekMetrics.total)} من{' '}
                  {formatPagesOneDecimal(weekMetrics.goalPages)} صفحة
                </span>
                <PercentValue
                  value={weekMetrics.goalPercent}
                  className={`text-xs font-bold px-2 py-0.5 rounded-md ${weekTone.badgeBg}`}
                />
              </div>
            </div>
            <div className="h-2 w-full rounded-full bg-neutral-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${weekTone.bar}`}
                style={{ width: `${Math.min(100, weekMetrics.goalPercent)}%` }}
              />
            </div>
          </div>

          {/* الصف 3: أيام التسجيل */}
          <div className="px-4 py-3.5 sm:px-5 flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-neutral-500">أيام التسجيل</span>
            <div className="tabular-nums text-left">
              <strong className="text-sm text-[#0D1117]">
                {weekMetrics.loggedDays} من {requiredDaysCount}
              </strong>{' '}
              <span className="text-neutral-400">هذا الأسبوع</span>
              <span className="mx-1.5 text-neutral-300" aria-hidden="true">
                ·
              </span>
              <span className="text-neutral-600">
                الإجمالي {formatArabicDays(stats.daysLogged)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* جدول / بطاقات الأيام */}
      <div className="bg-white border border-neutral-200/90 rounded-3xl overflow-x-clip">
        <div className="p-4 sm:p-5 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold text-[#0D1117]">سجل الأيام</h3>

          <div className="flex items-center gap-1 p-1 bg-[#F7F8FA] border border-neutral-200 rounded-xl">
            {rangeOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => onChangeHistoryRange(opt.key)}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  historyRange === opt.key
                    ? 'bg-[#E65300] text-white'
                    : 'text-neutral-600 hover:text-[#0D1117]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* جدول سطح المكتب (دمج المراجعة لمنع الزحام والتمرير الأفقي) */}
        <div className="hidden sm:block">
          <table className="w-full text-right border-collapse table-auto">
            <thead>
              <tr className="border-b border-neutral-200 bg-[#F7F8FA] text-xs font-semibold text-neutral-600">
                <th className="py-3 px-4">اليوم والتاريخ</th>
                <th className="py-3 px-3">الحفظ</th>
                <th className="py-3 px-3">المراجعة</th>
                <th className="py-3 px-4">الإجمالي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-sm">
              {displayRows.map((item) => {
                if (item.kind === 'merged') {
                  const spanLabel = formatDateSpanArabic(item.startDateISO, item.endDateISO);
                  return (
                    <tr key={item.key} className="bg-neutral-50/50">
                      <td colSpan={4} className="py-3 px-4 text-xs text-neutral-500 tabular-nums">
                        <span
                          className={`font-semibold ${
                            item.status === 'rest' ? 'text-neutral-400' : 'text-neutral-500'
                          }`}
                        >
                          {item.status === 'rest'
                            ? `راحة: ${spanLabel}`
                            : item.status === 'missed'
                              ? `فائت: ${spanLabel}`
                              : `لم يسجل: ${spanLabel}`}
                        </span>
                      </td>
                    </tr>
                  );
                }

                if (item.status !== 'registered' || !item.entry) {
                  return (
                    <tr
                      key={item.dateISO}
                      className={item.status === 'rest' ? 'bg-neutral-50/40' : 'bg-white'}
                    >
                      <td className="py-3 px-4 text-xs font-medium text-neutral-500 whitespace-nowrap">
                        {formatArabicDateFull(item.dateISO)}
                      </td>
                      <td colSpan={2} className="py-3 px-3 text-xs text-neutral-300">
                        —
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-neutral-400 whitespace-nowrap">
                        {getStatusLabel(item.status)}
                      </td>
                    </tr>
                  );
                }

                const entry = item.entry;
                const total = getEntryTotalPages(entry);
                const reviewTotal = getEntryReviewPages(entry);
                const reviewParts = getReviewSubItems(entry);
                const pct = computeDayGoalPercent(
                  entry,
                  getStudentEffectiveTargetForDate(student, item.dateISO),
                );
                const tone = getAchievementTone(pct);
                const hifzRange = formatWirdCategoryRange(entry.hifz);

                return (
                  <tr
                    key={item.dateISO}
                    className="hover:bg-[#F7F8FA]/80 transition-colors align-top"
                  >
                    <td className="py-3.5 px-4 font-medium text-[#0D1117] whitespace-nowrap">
                      {formatArabicDateFull(item.dateISO)}
                    </td>
                    <td className="py-3.5 px-3 text-xs">
                      {entry.hifz.completed && entry.hifz.pages > 0 ? (
                        <div className="space-y-0.5">
                          <div className="font-semibold text-[#0D1117] tabular-nums">
                            {formatPagesOneDecimal(entry.hifz.pages)} صفحة
                          </div>
                          {hifzRange && (
                            <div className="text-[11px] text-neutral-500 leading-snug">
                              {hifzRange}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-neutral-300">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-xs">
                      {reviewTotal > 0 ? (
                        <div className="space-y-1">
                          <div className="font-semibold text-[#0D1117] tabular-nums">
                            {formatPagesOneDecimal(reviewTotal)} صفحة
                          </div>
                          <div className="text-[11px] text-neutral-500 space-y-0.5">
                            {reviewParts.map((part) => (
                              <div key={part.label} className="leading-snug">
                                <span className="font-medium text-neutral-700">
                                  {part.label} ({formatPagesOneDecimal(part.item.pages)}):
                                </span>{' '}
                                {formatWirdCategoryRange(part.item) || 'تم التسجيل'}
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <span className="text-neutral-300">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="space-y-0.5">
                        <span className="inline-flex items-center gap-1 font-bold tabular-nums text-[#0D1117]">
                          <CheckCircle2 size={14} className="text-emerald-700 shrink-0" />
                          <span>{formatPagesOneDecimal(total)} صفحة</span>
                        </span>
                        <div>
                          <PercentValue
                            value={pct}
                            className={`text-[11px] font-bold ${tone.text}`}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* بطاقات الأيام للهاتف */}
        {/* قائمة الهاتف */}
        <div className="sm:hidden divide-y divide-neutral-100">
          {displayRows.map((item) => {
            if (item.kind === 'merged') {
              const spanLabel = formatDateSpanArabic(item.startDateISO, item.endDateISO);
              return (
                <div
                  key={item.key}
                  className="px-4 py-3 bg-neutral-50/50 text-xs font-medium text-neutral-500 tabular-nums"
                >
                  {item.status === 'rest'
                    ? `راحة: ${spanLabel}`
                    : item.status === 'missed'
                      ? `فائت: ${spanLabel}`
                      : `لم يسجل: ${spanLabel}`}
                </div>
              );
            }

            if (item.status !== 'registered' || !item.entry) {
              return (
                <div
                  key={item.dateISO}
                  className={`px-4 py-3 flex items-center justify-between gap-2 text-xs ${
                    item.status === 'rest' ? 'bg-neutral-50/40' : 'bg-white'
                  }`}
                >
                  <span className="font-medium text-neutral-500">
                    {formatArabicDateShort(item.dateISO)} ({getArabicDayShort(item.dateISO)})
                  </span>
                  <span className="font-semibold text-neutral-400">
                    {getStatusLabel(item.status)}
                  </span>
                </div>
              );
            }

            const entry = item.entry;
            const total = getEntryTotalPages(entry);
            const reviewTotal = getEntryReviewPages(entry);
            const reviewParts = getReviewSubItems(entry);
            const pct = computeDayGoalPercent(
              entry,
              getStudentEffectiveTargetForDate(student, item.dateISO),
            );
            const tone = getAchievementTone(pct);
            const hifzRange = formatWirdCategoryRange(entry.hifz);

            return (
              <div key={item.dateISO} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#0D1117]">
                    {formatArabicDateShort(item.dateISO)} ({getArabicDayShort(item.dateISO)})
                  </span>
                  <div className="flex items-center gap-1.5 tabular-nums">
                    <span className="text-xs font-bold text-[#0D1117]">
                      {formatPagesOneDecimal(total)} صفحة
                    </span>
                    <PercentValue
                      value={pct}
                      className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${tone.badgeBg}`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  {entry.hifz.completed && entry.hifz.pages > 0 && (
                    <div className="p-2.5 rounded-xl bg-[#F7F8FA] border border-neutral-200/70">
                      <div className="flex items-center justify-between font-semibold text-[#0D1117]">
                        <span>الحفظ</span>
                        <span className="tabular-nums">
                          {formatPagesOneDecimal(entry.hifz.pages)} صفحة
                        </span>
                      </div>
                      {hifzRange && (
                        <div className="text-[11px] text-neutral-600 mt-0.5">{hifzRange}</div>
                      )}
                    </div>
                  )}

                  {reviewTotal > 0 && (
                    <div className="p-2.5 rounded-xl bg-[#F7F8FA] border border-neutral-200/70 space-y-1">
                      <div className="flex items-center justify-between font-semibold text-[#0D1117]">
                        <span>المراجعة</span>
                        <span className="tabular-nums">
                          {formatPagesOneDecimal(reviewTotal)} صفحة
                        </span>
                      </div>
                      {reviewParts.map((part) => (
                        <div key={part.label} className="text-[11px] text-neutral-600 leading-snug">
                          <span className="font-semibold text-neutral-800">
                            {part.label} ({formatPagesOneDecimal(part.item.pages)}):
                          </span>{' '}
                          {formatWirdCategoryRange(part.item) || 'تم التسجيل'}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

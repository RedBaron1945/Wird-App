/**
 * بطاقة تفاصيل الطالب المختار وجدول إنجازه اليومي (للحاسوب والهاتف) داخل تبويب الاستعلام.
 */
import { CheckCircle2, Target } from 'lucide-react';
import { DailyWirdEntry, StudentProfile } from '../../types';
import {
  formatArabicDateFull,
  formatArabicDateShort,
  formatPages,
  formatWirdCategoryRange,
  getArabicDayShort,
} from '../../utils/wirdFormat';
import {
  computeDayGoalPercent,
  getDailyCombinedGoal,
  getEntryTotalPages,
  getTargetReviewTotal,
  hasSplitReviewTarget,
} from '../../utils/wirdStats';
import { WirdCategoryCell } from '../common/WirdCategoryCell';
import { SupervisorStudentRow } from './SupervisorRankingTab';

interface SupervisorStudentScheduleProps {
  inspectedRow: SupervisorStudentRow;
  inquiryDates: string[];
  historyRange: 7 | 14;
  getEntryForDate: (studentId: string, date: string) => DailyWirdEntry | undefined;
  onChangeHistoryRange: (days: 7 | 14) => void;
  onEditTarget: (student: StudentProfile) => void;
}

// جدول أسبوعي لطالب واحد يعرضه المشرف: ما سجّله الطالب في كل يوم من أيام التسجيل
export function SupervisorStudentSchedule({
  inspectedRow,
  inquiryDates,
  historyRange,
  getEntryForDate,
  onChangeHistoryRange,
  onEditTarget,
}: SupervisorStudentScheduleProps) {
  const { student, stats } = inspectedRow;
  const reviewGoalTotal = getTargetReviewTotal(student.target);
  const combinedGoal = getDailyCombinedGoal(student.target);
  const splitReview = hasSplitReviewTarget(student.target);

  return (
    <div className="lg:col-span-8 space-y-5">
      <div className="bg-white border border-neutral-200/90 rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            {student.email && <p className="text-xs text-neutral-500">{student.email}</p>}
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D1117] mt-1">
              {student.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onEditTarget(student)}
            className="min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Target size={16} />
            <span>تعديل هدف الطالب</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-neutral-100">
          <div className="p-3.5 rounded-2xl bg-[#F7F8FA]">
            <div className="text-xs text-neutral-500">صفحات الحفظ</div>
            <div className="font-display text-xl font-bold tabular-nums text-[#0D1117] mt-1">
              {formatPages(stats.hifzPages)}
            </div>
            <div className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
              الهدف اليومي: {formatPages(student.target.totalHifzPages)} ص
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F7F8FA]">
            <div className="text-xs text-neutral-500">صفحات المراجعة</div>
            <div className="font-display text-xl font-bold tabular-nums text-[#0D1117] mt-1">
              {formatPages(stats.totalReviewPages)}
            </div>
            <div className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
              الهدف اليومي: {formatPages(reviewGoalTotal)} ص
            </div>
            {splitReview && (
              <div className="text-[10px] text-neutral-500 tabular-nums mt-1 leading-relaxed">
                ضبط {formatPages(student.target.dabtPages ?? 0)} · كبرى{' '}
                {formatPages(student.target.majorReviewPages ?? 0)} · صغرى{' '}
                {formatPages(student.target.minorReviewPages ?? 0)}
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F7F8FA]">
            <div className="text-xs text-neutral-500">إجمالي الهدف اليومي</div>
            <div className="font-display text-xl font-bold tabular-nums text-[#0D1117] mt-1">
              {formatPages(combinedGoal)} ص
            </div>
            <div className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
              أيام التسجيل: {stats.daysLogged}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FFF3EC]">
            <div className="text-xs text-[#E65300] font-medium">نسبة الإنجاز اليومي</div>
            <div className="font-display text-xl font-bold tabular-nums text-[#E65300] mt-1">
              {stats.goalCompletionPercent}%
            </div>
            <div className="text-[11px] text-neutral-600 tabular-nums mt-0.5">
              اليوم: {formatPages(stats.selectedDayTotalPages)} من {formatPages(combinedGoal)} ص
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#0D1117]">
              جدول إنجاز الطالب خلال الأيام
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              عدد الصفحات والسور والآيات المحددة في الحفظ والضبط والمراجعتين الكبرى والصغرى
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F7F8FA] border border-neutral-200 rounded-xl">
            {([7, 14] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => onChangeHistoryRange(days)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  historyRange === days
                    ? 'bg-[#0D1117] text-white'
                    : 'text-neutral-600 hover:text-[#0D1117]'
                }`}
              >
                آخر {days} أيام
              </button>
            ))}
          </div>
        </div>

        {/* جدول سطح المكتب */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-[#F7F8FA] text-xs font-semibold text-neutral-600">
                <th className="py-3 px-4">اليوم والتاريخ</th>
                <th className="py-3 px-3">الحفظ</th>
                <th className="py-3 px-3">الضبط</th>
                <th className="py-3 px-3">المراجعة الكبرى</th>
                <th className="py-3 px-3">المراجعة الصغرى</th>
                <th className="py-3 px-4">الإجمالي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-sm">
              {inquiryDates.map((dateStr) => {
                const entry = getEntryForDate(student.id, dateStr);
                const total = entry ? getEntryTotalPages(entry) : 0;

                return (
                  <tr key={dateStr} className="hover:bg-[#F7F8FA]/80 transition-colors align-top">
                    <td className="py-3.5 px-4 font-medium text-[#0D1117] whitespace-nowrap">
                      {formatArabicDateFull(dateStr)}
                    </td>
                    <td className="py-3.5 px-3">
                      <WirdCategoryCell item={entry?.hifz} />
                    </td>
                    <td className="py-3.5 px-3">
                      <WirdCategoryCell item={entry?.dabt} />
                    </td>
                    <td className="py-3.5 px-3">
                      <WirdCategoryCell item={entry?.majorReview} />
                    </td>
                    <td className="py-3.5 px-3">
                      <WirdCategoryCell item={entry?.minorReview} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {total > 0 ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 font-bold tabular-nums text-emerald-800">
                            <CheckCircle2 size={14} className="text-emerald-700 shrink-0" />
                            <span>{formatPages(total)} صفحة</span>
                          </span>
                          <div className="text-[11px] font-semibold text-[#E65300] tabular-nums">
                            الإنجاز: {computeDayGoalPercent(entry, student.target)}%
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-neutral-400">لم يسجّل (0%)</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* قائمة الهاتف */}
        <div className="sm:hidden divide-y divide-neutral-100">
          {inquiryDates.map((dateStr) => {
            const entry = getEntryForDate(student.id, dateStr);
            const total = entry ? getEntryTotalPages(entry) : 0;

            const completedRows = entry
              ? [
                  { label: 'الحفظ', item: entry.hifz },
                  { label: 'الضبط', item: entry.dabt },
                  { label: 'المراجعة الكبرى', item: entry.majorReview },
                  { label: 'المراجعة الصغرى', item: entry.minorReview },
                ].filter((r) => r.item.completed && r.item.pages > 0)
              : [];

            return (
              <div key={dateStr} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#0D1117]">
                    {formatArabicDateShort(dateStr)} ({getArabicDayShort(dateStr)})
                  </span>
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      total > 0 ? 'text-emerald-800' : 'text-neutral-400'
                    }`}
                  >
                    {total > 0
                      ? `${formatPages(total)} صفحة (${computeDayGoalPercent(entry, student.target)}%)`
                      : 'لم يسجّل (0%)'}
                  </span>
                </div>
                {completedRows.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {completedRows.map((row) => (
                      <div
                        key={row.label}
                        className="p-2.5 rounded-xl bg-[#F7F8FA] border border-neutral-200/70 space-y-1"
                      >
                        <div className="text-xs font-bold text-[#0D1117]">{row.label}</div>
                        {formatWirdCategoryRange(row.item) && (
                          <div className="text-xs text-[#0D1117] font-medium">
                            {formatWirdCategoryRange(row.item)}
                          </div>
                        )}
                        <div className="text-xs font-semibold text-emerald-800 tabular-nums">
                          {formatPages(row.item.pages)} صفحة
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * تبويب الترتيب بمبدّل فترة (اليوم · الأسبوع · الكل) وقائمة منسدلة «الترتيب حسب»
 * (الإجمالي · الحفظ · المراجعة · نسبة الهدف)، مع صفوف قابلة للنقر بالكامل وشارات ترتيب متسقة.
 */
import { ArrowUpDown, ChevronDown, ChevronLeft, Inbox } from 'lucide-react';
import { formatPagesOneDecimal } from '../../utils/wirdFormat';
import {
  getPeriodMetrics,
  RankedStudentRow,
  SortMetric,
  SupervisorPeriod,
} from '../../utils/supervisorStats';
import { getAchievementTone, PercentValue } from '../common/PercentValue';
import { RankBadge, SupervisorRankingMobileList } from './SupervisorRankingMobileList';

export type { SortMetric, SupervisorPeriod };

interface SupervisorRankingTabProps {
  rankedStudents: RankedStudentRow[];
  loggedInPeriodCount: number;
  hasDifferentiation: boolean;
  period: SupervisorPeriod;
  sortMetric: SortMetric;
  onChangePeriod: (period: SupervisorPeriod) => void;
  onChangeSortMetric: (metric: SortMetric) => void;
  onOpenSchedule: (studentId: string) => void;
}

const PERIOD_OPTIONS: { key: SupervisorPeriod; label: string }[] = [
  { key: 'day', label: 'اليوم' },
  { key: 'week', label: 'الأسبوع' },
  { key: 'all', label: 'الكل' },
];

const SORT_OPTIONS: { key: SortMetric; label: string }[] = [
  { key: 'total', label: 'الإجمالي' },
  { key: 'hifz', label: 'الحفظ' },
  { key: 'review', label: 'المراجعة' },
  { key: 'goal', label: 'نسبة الهدف' },
];

// تبويب «الترتيب»: جدول الطلاب مرتّبين حسب المعيار المختار
export function SupervisorRankingTab({
  rankedStudents,
  loggedInPeriodCount,
  hasDifferentiation,
  period,
  sortMetric,
  onChangePeriod,
  onChangeSortMetric,
  onOpenSchedule,
}: SupervisorRankingTabProps) {
  const isAllZero = loggedInPeriodCount === 0;

  return (
    <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-x-clip">
      <div className="p-4 sm:p-5 border-b border-neutral-200 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1117]">
              ترتيب الطلاب
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              اضغط على أي طالب لعرض تفاصيله وتعديل هدفه
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* مبدّل الفترة: اليوم · الأسبوع · الكل (بلون المختار الموحّد #E65300) */}
            <div
              role="tablist"
              aria-label="الفترة الزمنية"
              className="inline-flex items-center gap-1 p-1 bg-[#F7F8FA] border border-neutral-200 rounded-xl"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={period === opt.key}
                  onClick={() => onChangePeriod(opt.key)}
                  className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    period === opt.key
                      ? 'bg-[#E65300] text-white'
                      : 'text-neutral-600 hover:text-[#0D1117]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* قائمة منسدلة «الترتيب حسب» */}
            <div className="relative">
              <ArrowUpDown
                size={13}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                aria-hidden="true"
              />
              <select
                aria-label="الترتيب حسب"
                value={sortMetric}
                onChange={(e) => onChangeSortMetric(e.target.value as SortMetric)}
                className="min-h-[42px] pr-8 pl-8 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-xs font-semibold text-[#0D1117] focus:bg-white focus:border-[#E65300] appearance-none cursor-pointer transition-colors"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    الترتيب حسب: {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </div>

      {/* حالة فارغة عند عدم وجود أي تسجيل في الفترة */}
      {isAllZero ? (
        <div className="p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#F7F8FA] text-neutral-400 flex items-center justify-center mx-auto">
            <Inbox size={24} />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#0D1117]">
              لم يسجل أحد هذه الفترة
            </h3>
            <p className="text-xs text-neutral-500 mt-1">
              يمكنك التبديل إلى فترة أخرى لعرض الإنجازات السابقة.
            </p>
          </div>
          {period !== 'all' && (
            <div className="flex items-center justify-center gap-2 pt-1">
              {period === 'day' && (
                <button
                  type="button"
                  onClick={() => onChangePeriod('week')}
                  className="min-h-[38px] px-4 rounded-xl bg-[#E65300] text-white text-xs font-bold hover:bg-[#CC4900] transition-colors cursor-pointer"
                >
                  عرض هذا الأسبوع
                </button>
              )}
              <button
                type="button"
                onClick={() => onChangePeriod('all')}
                className="min-h-[38px] px-4 rounded-xl border border-neutral-200 bg-white text-[#0D1117] text-xs font-semibold hover:border-[#E65300] transition-colors cursor-pointer"
              >
                عرض الكل
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* جدول سطح المكتب بدون تمرير داخلي — الصف كله قابل للنقر */}
          <div className="hidden md:block">
            <table className="w-full text-right border-collapse table-auto">
              <thead>
                <tr className="border-b border-neutral-200 bg-[#F7F8FA] text-xs font-semibold text-neutral-600">
                  <th className="py-3 px-4 w-16">المركز</th>
                  <th className="py-3 px-3">الطالب</th>
                  <th className="py-3 px-3">الحفظ</th>
                  <th className="py-3 px-3">المراجعة</th>
                  <th className="py-3 px-3">الإجمالي</th>
                  <th className="py-3 px-3 w-40">
                    تحقيق الهدف (
                    {period === 'day' ? 'اليوم' : period === 'week' ? 'الأسبوع' : 'الكل'})
                  </th>
                  <th className="py-3 px-3">إنجاز الأسبوع</th>
                  <th className="py-3 px-3 w-10" aria-hidden="true" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {rankedStudents.map((row) => {
                  const m = getPeriodMetrics(row, period);
                  const tone = getAchievementTone(m.goalPercent);

                  return (
                    <tr
                      key={row.student.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenSchedule(row.student.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenSchedule(row.student.id);
                        }
                      }}
                      className="hover:bg-[#F7F8FA]/90 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4">
                        <RankBadge row={row} hasDifferentiation={hasDifferentiation} />
                      </td>

                      <td className="py-3.5 px-3 font-semibold text-[#0D1117]">
                        {row.student.name}
                      </td>

                      <td
                        className={`py-3.5 px-3 tabular-nums ${
                          m.hifz > 0 ? 'text-[#0D1117] font-medium' : 'text-neutral-400'
                        }`}
                      >
                        {m.hifz > 0 ? `${formatPagesOneDecimal(m.hifz)} صفحة` : '—'}
                      </td>

                      <td
                        className={`py-3.5 px-3 tabular-nums ${
                          m.review > 0 ? 'text-[#0D1117] font-medium' : 'text-neutral-400'
                        }`}
                      >
                        {m.review > 0 ? `${formatPagesOneDecimal(m.review)} صفحة` : '—'}
                      </td>

                      <td
                        className={`py-3.5 px-3 tabular-nums ${
                          m.total > 0 ? 'font-bold text-[#0D1117]' : 'text-neutral-400'
                        }`}
                      >
                        {m.total > 0 ? `${formatPagesOneDecimal(m.total)} صفحة` : '—'}
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${tone.bar}`}
                              style={{
                                width: `${Math.min(100, m.goalPercent)}%`,
                              }}
                            />
                          </div>
                          <PercentValue
                            value={m.goalPercent}
                            className={`text-xs font-bold w-10 text-left ${
                              m.goalPercent <= 0
                                ? 'text-neutral-400'
                                : m.goalPercent >= 100
                                  ? 'text-emerald-700'
                                  : 'text-neutral-700'
                            }`}
                          />
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-xs tabular-nums">
                        {row.weekMetrics.loggedDays > 0 ? (
                          <div className="space-y-0.5">
                            <span className="font-semibold text-[#0D1117]">
                              {row.weekMetrics.loggedDays} من 4 أيام
                            </span>
                            <div className="text-[11px] text-neutral-500">
                              {formatPagesOneDecimal(row.weekMetrics.total)} من{' '}
                              {formatPagesOneDecimal(row.weekMetrics.goalPages)} صفحة
                            </div>
                          </div>
                        ) : (
                          <span className="text-neutral-400">0 من 4 أيام</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-left">
                        <ChevronLeft
                          size={16}
                          className="text-neutral-300 inline-block"
                          aria-hidden="true"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <SupervisorRankingMobileList
            rankedStudents={rankedStudents}
            period={period}
            hasDifferentiation={hasDifferentiation}
            onOpenSchedule={onOpenSchedule}
          />
        </>
      )}
    </section>
  );
}

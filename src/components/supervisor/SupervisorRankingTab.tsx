/**
 * تبويب «ترتيب الطلاب»: جدول (حاسوب) أو قائمة (هاتف) بالطلاب مرتّبين حسب المعيار المختار
 * (الإجمالي / الحفظ / المراجعة / نسبة الهدف)، مع تفاصيل ما سجّله كل طالب في اليوم المرجعي.
 */
import { CheckCircle2, Clock } from 'lucide-react';
import { StudentProfile } from '../../types';
import {
  formatArabicDateShort,
  formatPages,
  formatWirdCategoryRange,
} from '../../utils/wirdFormat';
import { getCompletedCategories, getEntryTotalPages } from '../../utils/wirdStats';
import { ProgressBar } from '../common/ProgressIndicators';
import { SupervisorRankingMobileList } from './SupervisorRankingMobileList';
import { getRankBadgeClass, SortMetric, SupervisorStudentRow } from './supervisorShared';

/** معايير الترتيب التي يختار منها المشرف */
const SORT_OPTIONS: { key: SortMetric; label: string }[] = [
  { key: 'total', label: 'الإجمالي' },
  { key: 'hifz', label: 'الحفظ' },
  { key: 'review', label: 'المراجعة' },
  { key: 'goal', label: 'نسبة الهدف' },
];

interface SupervisorRankingTabProps {
  rankedStudents: SupervisorStudentRow[];
  referenceDate: string;
  sortMetric: SortMetric;
  onChangeSortMetric: (metric: SortMetric) => void;
  onOpenSchedule: (studentId: string) => void;
  onEditTarget: (student: StudentProfile) => void;
}

export function SupervisorRankingTab({
  rankedStudents,
  referenceDate,
  sortMetric,
  onChangeSortMetric,
  onOpenSchedule,
  onEditTarget,
}: SupervisorRankingTabProps) {
  return (
    <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0D1117]">
            ترتيب الطلاب حسب الإنجاز القرآني
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            اضغط على أي طالب للاستعلام عن جدول إنجازه وتفاصيل السور والآيات التي أنجزها
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F7F8FA] border border-neutral-200 rounded-xl overflow-x-auto">
          {/* أزرار اختيار معيار الترتيب */}
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => onChangeSortMetric(opt.key)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                sortMetric === opt.key
                  ? 'bg-[#0D1117] text-white'
                  : 'text-neutral-600 hover:text-[#0D1117]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* جدول سطح المكتب */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="border-b border-neutral-200 bg-[#F7F8FA] text-xs font-semibold text-neutral-600">
              <th className="py-3.5 px-5 w-16">المركز</th>
              <th className="py-3.5 px-4">الطالب</th>
              <th className="py-3.5 px-4">الحفظ</th>
              <th className="py-3.5 px-4">المراجعة</th>
              <th className="py-3.5 px-4">الإجمالي</th>
              <th className="py-3.5 px-4">تحقيق الهدف</th>
              <th className="py-3.5 px-4">إنجاز يوم {formatArabicDateShort(referenceDate)}</th>
              <th className="py-3.5 px-5 text-left">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 text-sm">
            {rankedStudents.map(({ student, stats, selectedDateEntry }, idx) => {
              // الخانات التي أكملها الطالب في اليوم المرجعي
              const dayRanges = getCompletedCategories(selectedDateEntry);

              return (
                <tr key={student.id} className="hover:bg-[#F7F8FA]/80 transition-colors align-top">
                  <td className="py-4 px-5">
                    <span
                      className={`inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-bold tabular-nums ${getRankBadgeClass(idx)}`}
                    >
                      {idx + 1}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <button
                      type="button"
                      onClick={() => onOpenSchedule(student.id)}
                      className="text-right group cursor-pointer"
                    >
                      <div className="font-semibold text-[#0D1117] group-hover:text-[#E65300] transition-colors">
                        {student.name}
                      </div>
                    </button>
                  </td>
                  <td className="py-4 px-4 tabular-nums font-medium">
                    {formatPages(stats.hifzPages)} ص
                  </td>
                  <td className="py-4 px-4 tabular-nums font-medium">
                    {formatPages(stats.totalReviewPages)} ص
                  </td>
                  <td className="py-4 px-4 tabular-nums font-bold text-[#0D1117]">
                    {formatPages(stats.totalPages)} صفحة
                  </td>
                  <td className="py-4 px-4 min-w-[130px]">
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1">
                        <ProgressBar percent={stats.goalCompletionPercent} />
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-neutral-700 w-9 text-left">
                        {stats.goalCompletionPercent}%
                      </span>
                    </div>
                  </td>
                  <td className="py-4 px-4 min-w-[230px]">
                    {/* عمود «إنجاز اليوم»: الصفحات وتفاصيل كل خانة، أو «لم يسجّل» */}
                    {stats.loggedOnSelectedDate && selectedDateEntry ? (
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                          <CheckCircle2 size={14} className="text-emerald-700 shrink-0" />
                          <span>{formatPages(getEntryTotalPages(selectedDateEntry))} صفحة</span>
                        </div>
                        <div className="space-y-0.5 text-[11px] text-neutral-600">
                          {dayRanges.map((r) => (
                            <div key={r.key} className="leading-snug">
                              <span className="font-semibold text-[#0D1117]">
                                {r.shortName} ({formatPages(r.item.pages)} ص):
                              </span>{' '}
                              <span>{formatWirdCategoryRange(r.item) || 'تم التسجيل'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E65300]">
                        <Clock size={15} />
                        <span>لم يسجّل</span>
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-5 text-left whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenSchedule(student.id)}
                        className="min-h-[36px] px-3 rounded-lg border border-neutral-200 hover:border-[#0D1117] text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer"
                      >
                        الجدول والتفاصيل
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTarget(student)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#FFF3EC] hover:bg-[#FFE4D4] text-xs font-semibold text-[#E65300] transition-colors cursor-pointer"
                      >
                        الهدف
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* قائمة الهاتف (في ملف منفصل) */}
      <SupervisorRankingMobileList
        rankedStudents={rankedStudents}
        onOpenSchedule={onOpenSchedule}
        onEditTarget={onEditTarget}
      />
    </section>
  );
}

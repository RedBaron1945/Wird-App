/**
 * تبويب «الأهداف»: يعرض الهدف اليومي لكل طالب (حفظ + مراجعة) وما أنجزه في اليوم المرجعي،
 * مع زر لفتح نافذة تعديل الهدف.
 */
import { BookOpen, Repeat, SlidersHorizontal } from 'lucide-react';
import { StudentProfile } from '../../types';
import { formatPages } from '../../utils/wirdFormat';
import { getDailyGoal } from '../../utils/wirdStats';
import { ProgressBar } from '../common/ProgressIndicators';
import { SupervisorStudentRow } from './supervisorShared';

interface SupervisorTargetsTabProps {
  rankedStudents: SupervisorStudentRow[];
  onEditTarget: (student: StudentProfile) => void;
}

export function SupervisorTargetsTab({ rankedStudents, onEditTarget }: SupervisorTargetsTabProps) {
  return (
    <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-neutral-200">
        <h2 className="font-display text-lg font-bold text-[#0D1117]">تحديد الأهداف للطلاب</h2>
        <p className="text-xs text-neutral-500 mt-0.5">
          خصص عدد صفحات الحفظ والمراجعة والمعدل اليومي لكل طالب على حدة
        </p>
      </div>

      <div className="divide-y divide-neutral-100">
        {/* لكل طالب: هدفه اليومي وما أنجزه اليوم، ونسبة الإنجاز، وزر التعديل */}
        {rankedStudents.map(({ student, stats }) => (
          <div
            key={student.id}
            className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F7F8FA]/70 transition-colors"
          >
            <div className="min-w-0 space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-bold text-[#0D1117]">
                  {student.name}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <BookOpen size={13} className="text-[#E65300]" />
                  <span>
                    هدف الحفظ اليومي:{' '}
                    <strong className="text-[#0D1117]">
                      {formatPages(student.target.totalHifzPages)}
                    </strong>{' '}
                    ص (أنجز اليوم {formatPages(stats.selectedDayHifzPages)})
                  </span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Repeat size={13} className="text-neutral-500" />
                  <span>
                    هدف المراجعة اليومي:{' '}
                    <strong className="text-[#0D1117]">
                      {formatPages(student.target.totalReviewPages)}
                    </strong>{' '}
                    ص (أنجز اليوم {formatPages(stats.selectedDayReviewPages)})
                  </span>
                </span>
                <span>
                  إجمالي الهدف اليومي:{' '}
                  <strong className="text-[#0D1117]">
                    {formatPages(getDailyGoal(student.target))}
                  </strong>{' '}
                  ص
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {/* نسبة تحقيق الهدف (تظهر على الحاسوب فقط) */}
              <div className="w-24 hidden sm:block">
                <div className="text-left text-xs font-bold tabular-nums text-[#0D1117] mb-1">
                  {stats.goalCompletionPercent}%
                </div>
                <ProgressBar percent={stats.goalCompletionPercent} />
              </div>

              <button
                type="button"
                onClick={() => onEditTarget(student)}
                className="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-[#0D1117] hover:bg-[#1F2733] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal size={14} />
                <span>تعديل الهدف</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

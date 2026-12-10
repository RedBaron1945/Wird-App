/**
 * تبويب إدارة وتحديد الأهداف اليومية لكل طالب على حدة (الحفظ، الضبط، الكبرى، الصغرى).
 */
import { BookOpen, Repeat, SlidersHorizontal } from 'lucide-react';
import { StudentProfile } from '../../types';
import { formatPages } from '../../utils/wirdFormat';
import {
  getDailyCombinedGoal,
  getTargetReviewTotal,
  hasSplitReviewTarget,
} from '../../utils/wirdStats';
import { ProgressBar } from '../common/ProgressIndicators';
import { SupervisorStudentRow } from './SupervisorRankingTab';

interface SupervisorTargetsTabProps {
  rankedStudents: SupervisorStudentRow[];
  onEditTarget: (student: StudentProfile) => void;
}

// تبويب «الأهداف»: قائمة الطلاب وأهدافهم مع زر التعديل
export function SupervisorTargetsTab({ rankedStudents, onEditTarget }: SupervisorTargetsTabProps) {
  return (
    <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-neutral-200">
        <h2 className="font-display text-lg font-bold text-[#0D1117]">تحديد الأهداف للطلاب</h2>
        <p className="text-xs text-neutral-500 mt-0.5">
          خصص أهداف الحفظ والضبط والمراجعة الكبرى والصغرى لكل طالب على حدة
        </p>
      </div>

      <div className="divide-y divide-neutral-100">
        {rankedStudents.map(({ student, stats }) => {
          const splitSet = hasSplitReviewTarget(student.target);
          const combinedGoal = getDailyCombinedGoal(student.target);

          return (
            <div
              key={student.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F7F8FA]/70 transition-colors"
            >
              <div className="min-w-0 space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm sm:text-base font-bold text-[#0D1117]">
                    {student.name}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-600 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <BookOpen size={13} className="text-[#E65300]" />
                    <span>
                      الحفظ:{' '}
                      <strong className="text-[#0D1117]">
                        {formatPages(student.target.totalHifzPages)}
                      </strong>{' '}
                      ص (أنجز {formatPages(stats.selectedDayHifzPages)})
                    </span>
                  </span>

                  {splitSet ? (
                    <>
                      <span className="inline-flex items-center gap-1">
                        <Repeat size={13} className="text-neutral-500" />
                        <span>
                          الضبط:{' '}
                          <strong className="text-[#0D1117]">
                            {formatPages(student.target.dabtPages ?? 0)}
                          </strong>{' '}
                          ص (أنجز {formatPages(stats.selectedDayDabtPages)})
                        </span>
                      </span>
                      <span>
                        الكبرى:{' '}
                        <strong className="text-[#0D1117]">
                          {formatPages(student.target.majorReviewPages ?? 0)}
                        </strong>{' '}
                        ص (أنجز {formatPages(stats.selectedDayMajorReviewPages)})
                      </span>
                      <span>
                        الصغرى:{' '}
                        <strong className="text-[#0D1117]">
                          {formatPages(student.target.minorReviewPages ?? 0)}
                        </strong>{' '}
                        ص (أنجز {formatPages(stats.selectedDayMinorReviewPages)})
                      </span>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Repeat size={13} className="text-neutral-500" />
                      <span>
                        هدف المراجعة اليومي:{' '}
                        <strong className="text-[#0D1117]">
                          {formatPages(getTargetReviewTotal(student.target))}
                        </strong>{' '}
                        ص (أنجز اليوم {formatPages(stats.selectedDayReviewPages)})
                      </span>
                    </span>
                  )}

                  <span>
                    الإجمالي اليومي:{' '}
                    <strong className="text-[#0D1117]">{formatPages(combinedGoal)}</strong> ص
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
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
          );
        })}
      </div>
    </section>
  );
}

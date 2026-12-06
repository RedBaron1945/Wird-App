/**
 * تبويب «لم يسجلوا»: الطلاب الذين لم يسجّلوا وردهم في اليوم المرجعي،
 * مرتّبين بحيث يظهر الأطول انقطاعًا أولًا.
 */
import { CheckCircle2, ChevronLeft, UserX } from 'lucide-react';
import { StudentProfile } from '../../types';
import { formatArabicDateFull, formatArabicDateShort } from '../../utils/wirdFormat';
import { SupervisorStudentRow } from './supervisorShared';

interface SupervisorMissingTabProps {
  missingStudents: SupervisorStudentRow[];
  referenceDate: string;
  onOpenSchedule: (studentId: string) => void;
  onEditTarget: (student: StudentProfile) => void;
}

export function SupervisorMissingTab({
  missingStudents,
  referenceDate,
  onOpenSchedule,
  onEditTarget,
}: SupervisorMissingTabProps) {
  return (
    <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
      {/* العنوان وعدد الطلاب غير المسجلين */}
      <div className="p-5 sm:p-6 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0D1117]">
            الطلاب الذين لم يسجلوا الورد
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            قائمة غير المسجلين ليوم {formatArabicDateFull(referenceDate)} ({missingStudents.length}{' '}
            طلاب)
          </p>
        </div>
      </div>

      {/* إن سجّل الجميع نعرض رسالة تهنئة، وإلا نعرض قائمة المتأخرين */}
      {missingStudents.length === 0 ? (
        <div className="p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 size={24} />
          </div>
          <h3 className="font-display text-base font-bold text-[#0D1117]">
            أتمّ جميع الطلاب تسجيل وردهم
          </h3>
          <p className="text-xs text-neutral-500 mt-1">
            لا يوجد أي طالب متأخر عن تسجيل الورد في {formatArabicDateFull(referenceDate)}.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-100">
          {/* لكل طالب: اسمه وآخر يوم سجّل فيه ونسبة هدفه، مع زر الجدول وزر الهدف */}
          {missingStudents.map(({ student, stats }) => (
            <div
              key={student.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F7F8FA]/70 transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FFF3EC] text-[#E65300] flex items-center justify-center shrink-0 mt-0.5">
                  <UserX size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-bold text-[#0D1117]">
                    {student.name}
                  </div>
                  <div className="text-xs text-neutral-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>
                      آخر تسجيل:{' '}
                      <strong className="text-neutral-700 font-medium">
                        {stats.lastLoggedDate
                          ? formatArabicDateShort(stats.lastLoggedDate)
                          : 'لا يوجد'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">نسبة الهدف: {stats.goalCompletionPercent}%</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenSchedule(student.id)}
                  className="flex-1 sm:flex-initial min-h-[42px] px-4 rounded-xl border border-neutral-200 hover:border-[#0D1117] text-xs font-semibold text-[#0D1117] flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>عرض جدول الإنجاز</span>
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onEditTarget(student)}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#FFF3EC] hover:bg-[#FFE4D4] text-xs font-semibold text-[#E65300] transition-colors cursor-pointer whitespace-nowrap"
                >
                  تحديد الهدف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

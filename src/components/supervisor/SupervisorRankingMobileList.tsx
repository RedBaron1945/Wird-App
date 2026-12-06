/**
 * نسخة الهاتف من تبويب «ترتيب الطلاب» (بطاقات بدل الجدول).
 */
import { CheckCircle2, Clock } from 'lucide-react';
import { StudentProfile } from '../../types';
import { formatPages, formatWirdCategoryRange } from '../../utils/wirdFormat';
import { getCompletedCategories, getEntryTotalPages } from '../../utils/wirdStats';
import { ProgressBar } from '../common/ProgressIndicators';
import { getRankBadgeClass, SupervisorStudentRow } from './supervisorShared';

interface SupervisorRankingMobileListProps {
  rankedStudents: SupervisorStudentRow[];
  onOpenSchedule: (studentId: string) => void;
  onEditTarget: (student: StudentProfile) => void;
}

export function SupervisorRankingMobileList({
  rankedStudents,
  onOpenSchedule,
  onEditTarget,
}: SupervisorRankingMobileListProps) {
  return (
    <div className="md:hidden divide-y divide-neutral-100">
      {rankedStudents.map(({ student, stats, selectedDateEntry }, idx) => {
        // الخانات التي أكملها الطالب في اليوم المرجعي (تُعرض تحت اسمه)
        const dayRanges = getCompletedCategories(selectedDateEntry);

        return (
          <div key={student.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              {/* المركز والاسم والمجاميع — الضغط عليها يفتح جدول إنجاز الطالب */}
              <button
                type="button"
                onClick={() => onOpenSchedule(student.id)}
                className="flex items-center gap-3 text-right min-w-0 flex-1 cursor-pointer"
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${getRankBadgeClass(idx)}`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#0D1117] truncate">{student.name}</div>
                  <div className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                    حفظ {formatPages(stats.hifzPages)}
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    مراجعة {formatPages(stats.totalReviewPages)}
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-semibold text-[#0D1117]">
                      {formatPages(stats.totalPages)} ص
                    </span>
                  </div>
                </div>
              </button>

              <div className="shrink-0 text-left">
                {/* حالة اليوم المرجعي: عدد الصفحات إن سجّل، أو «لم يسجّل» */}
                {stats.loggedOnSelectedDate && selectedDateEntry ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 size={14} className="text-emerald-700" />
                    <span>{formatPages(getEntryTotalPages(selectedDateEntry))} ص</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E65300]">
                    <Clock size={14} />
                    <span>لم يسجّل</span>
                  </span>
                )}
              </div>
            </div>

            {/* تفاصيل كل خانة: اسمها وعدد صفحاتها ونطاق الآيات */}
            {dayRanges.length > 0 && (
              <div className="p-3 rounded-xl bg-[#F7F8FA] border border-neutral-200/70 space-y-1 text-xs">
                {dayRanges.map((r) => (
                  <div key={r.key} className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[#0D1117] shrink-0">
                      {r.shortName} ({formatPages(r.item.pages)} ص):
                    </span>
                    <span className="text-emerald-800 font-medium text-left">
                      {formatWirdCategoryRange(r.item) || 'تم التسجيل'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* شريط نسبة تحقيق الهدف + زر الجدول وزر تحديد الهدف */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex-1 flex items-center gap-2">
                <div className="flex-1">
                  <ProgressBar
                    percent={stats.goalCompletionPercent}
                    trackClassName="h-1.5 rounded-full bg-neutral-100 overflow-hidden"
                  />
                </div>
                <span className="text-[11px] font-semibold tabular-nums text-neutral-600">
                  {stats.goalCompletionPercent}%
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenSchedule(student.id)}
                  className="min-h-[36px] px-3 rounded-lg border border-neutral-200 text-xs font-semibold text-[#0D1117] cursor-pointer"
                >
                  الجدول
                </button>
                <button
                  type="button"
                  onClick={() => onEditTarget(student)}
                  className="min-h-[36px] px-3 rounded-lg bg-[#FFF3EC] text-xs font-semibold text-[#E65300] cursor-pointer"
                >
                  تحديد الهدف
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

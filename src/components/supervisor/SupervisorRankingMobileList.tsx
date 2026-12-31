/**
 * بطاقات الترتيب للهاتف بسطرين واضحين بدون قطع:
 * - الصف كله قابل للنقر لفتح تفاصيل الطالب (حيث تتاح الإجراءات الثانوية مثل تعديل الهدف).
 * - شارات ترتيب هادئة ومتسقة (ذهبي مع تاج للأول / فضي / برونزي / محايد).
 * - سطر تفاصيل واحد «حفظ · مراجعة» دون قطع.
 */
import { ChevronLeft, Crown } from 'lucide-react';
import { formatPagesOneDecimal } from '../../utils/wirdFormat';
import { getPeriodMetrics, RankedStudentRow, SupervisorPeriod } from '../../utils/supervisorStats';
import { PercentValue } from '../common/PercentValue';

interface SupervisorRankingMobileListProps {
  rankedStudents: RankedStudentRow[];
  period: SupervisorPeriod;
  hasDifferentiation: boolean;
  onOpenSchedule: (studentId: string) => void;
}

export function getRankBadgeClasses(row: RankedStudentRow, hasDifferentiation: boolean): string {
  if (!hasDifferentiation || row.metricValue <= 0) {
    return 'bg-[#F7F8FA] text-neutral-500 border border-neutral-200';
  }
  if (row.rank === 1) {
    return 'bg-amber-50 text-amber-800 border border-amber-300/80';
  }
  if (row.rank === 2) {
    return 'bg-slate-100 text-slate-700 border border-slate-300/80';
  }
  if (row.rank === 3) {
    return 'bg-[#FBF3EC] text-[#8C4A27] border border-[#E5C7B0]';
  }
  return 'bg-[#F7F8FA] text-neutral-600 border border-neutral-200';
}

export function RankBadge({
  row,
  hasDifferentiation,
}: {
  row: RankedStudentRow;
  hasDifferentiation: boolean;
}) {
  const showCrown = hasDifferentiation && row.metricValue > 0 && row.rank === 1;

  return (
    <span
      className={`min-w-[34px] h-8 px-1.5 rounded-xl inline-flex items-center justify-center gap-0.5 text-xs font-bold tabular-nums shrink-0 ${getRankBadgeClasses(
        row,
        hasDifferentiation,
      )}`}
    >
      {showCrown && <Crown size={11} className="shrink-0" aria-hidden="true" />}
      <span>{row.rankLabel}</span>
    </span>
  );
}

// نسخة الجوال من جدول الترتيب (بطاقات بدل الجدول)
export function SupervisorRankingMobileList({
  rankedStudents,
  period,
  hasDifferentiation,
  onOpenSchedule,
}: SupervisorRankingMobileListProps) {
  return (
    <div className="md:hidden divide-y divide-neutral-100">
      {rankedStudents.map((row) => {
        const m = getPeriodMetrics(row, period);
        const isZero = m.total <= 0;

        return (
          <button
            key={row.student.id}
            type="button"
            onClick={() => onOpenSchedule(row.student.id)}
            className="w-full min-h-[62px] px-4 py-3 text-right hover:bg-[#F7F8FA]/80 active:bg-[#F7F8FA] transition-colors cursor-pointer flex items-center gap-3"
          >
            <RankBadge row={row} hasDifferentiation={hasDifferentiation} />

            {/* سطران واضحان بدون قص */}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#0D1117] truncate">
                  {row.student.name}
                </span>
                <span
                  className={`text-xs font-bold tabular-nums shrink-0 whitespace-nowrap ${
                    isZero ? 'text-neutral-400 font-medium' : 'text-[#0D1117]'
                  }`}
                >
                  {isZero ? '—' : `${formatPagesOneDecimal(m.total)} صفحة`}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 tabular-nums">
                {isZero ? (
                  <span className="text-neutral-400">لم يسجل في هذه الفترة</span>
                ) : (
                  <span className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className={m.hifz > 0 ? 'text-neutral-700' : 'text-neutral-400'}>
                      حفظ {formatPagesOneDecimal(m.hifz)}
                    </span>
                    <span className="text-neutral-300" aria-hidden="true">
                      ·
                    </span>
                    <span className={m.review > 0 ? 'text-neutral-700' : 'text-neutral-400'}>
                      مراجعة {formatPagesOneDecimal(m.review)}
                    </span>
                  </span>
                )}

                <PercentValue
                  value={m.goalPercent}
                  className={`text-xs font-bold shrink-0 ${
                    m.goalPercent <= 0
                      ? 'text-neutral-400'
                      : m.goalPercent >= 100
                        ? 'text-emerald-700'
                        : 'text-neutral-700'
                  }`}
                />
              </div>
            </div>

            <ChevronLeft size={16} className="text-neutral-300 shrink-0" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

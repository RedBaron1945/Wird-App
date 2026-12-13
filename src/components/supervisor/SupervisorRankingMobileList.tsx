/**
 * بطاقات الترتيب للهاتف بسطرين مضغوطين (المرتبة + الاسم + الإنجاز + قائمة ⋮ / تفصيل الحفظ والمراجعة ونسبة الهدف).
 */
import { useEffect, useRef, useState } from 'react';
import { MoreVertical, Target, User } from 'lucide-react';
import { StudentProfile } from '../../types';
import { formatPagesOneDecimal } from '../../utils/wirdFormat';
import { getPeriodMetrics, RankedStudentRow, SupervisorPeriod } from '../../utils/supervisorStats';
import { getAchievementTone, PercentValue } from '../common/PercentValue';

interface SupervisorRankingMobileListProps {
  rankedStudents: RankedStudentRow[];
  period: SupervisorPeriod;
  hasDifferentiation: boolean;
  onOpenSchedule: (studentId: string) => void;
  onEditTarget: (student: StudentProfile) => void;
}

export function getRankBadgeClasses(row: RankedStudentRow, hasDifferentiation: boolean): string {
  if (!hasDifferentiation || row.metricValue <= 0) {
    return 'bg-[#F7F8FA] text-neutral-500 border border-neutral-200';
  }
  if (row.rank === 1) return 'bg-[#E65300] text-white';
  if (row.rank === 2) return 'bg-[#0D1117] text-white';
  if (row.rank === 3) return 'bg-amber-100 text-amber-900 border border-amber-200';
  return 'bg-[#F7F8FA] text-neutral-600 border border-neutral-200';
}

// نسخة الجوال من جدول الترتيب (بطاقات بدل الجدول)
export function SupervisorRankingMobileList({
  rankedStudents,
  period,
  hasDifferentiation,
  onOpenSchedule,
  onEditTarget,
}: SupervisorRankingMobileListProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [openMenuId]);

  return (
    <div ref={menuContainerRef} className="md:hidden divide-y divide-neutral-100">
      {rankedStudents.map((row) => {
        const m = getPeriodMetrics(row, period);
        const tone = getAchievementTone(m.goalPercent);
        const isZero = m.total <= 0;
        const isMenuOpen = openMenuId === row.student.id;

        return (
          <div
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
            className="px-4 py-3 hover:bg-[#F7F8FA]/80 active:bg-[#F7F8FA] transition-colors cursor-pointer flex items-center gap-3"
          >
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${getRankBadgeClasses(
                row,
                hasDifferentiation,
              )}`}
            >
              {row.rankLabel}
            </span>

            {/* سطران مضغوطان فقط */}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#0D1117] truncate">
                  {row.student.name}
                </span>
                <span
                  className={`text-xs font-bold tabular-nums shrink-0 ${
                    isZero ? 'text-neutral-400 font-medium' : 'text-[#0D1117]'
                  }`}
                >
                  {isZero ? '—' : `${formatPagesOneDecimal(m.total)} صفحة`}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500 tabular-nums">
                <span className="truncate">
                  {isZero ? (
                    <span className="text-neutral-400">
                      الأسبوع {row.weekMetrics.loggedDays} من 4
                    </span>
                  ) : (
                    <>
                      <span className={m.hifz > 0 ? 'text-neutral-700' : 'text-neutral-400'}>
                        حفظ {formatPagesOneDecimal(m.hifz)}
                      </span>
                      <span className="mx-1 text-neutral-300" aria-hidden="true">
                        ·
                      </span>
                      <span className={m.review > 0 ? 'text-neutral-700' : 'text-neutral-400'}>
                        مراجعة {formatPagesOneDecimal(m.review)}
                      </span>
                      <span className="mx-1 text-neutral-300" aria-hidden="true">
                        ·
                      </span>
                      <span>الأسبوع {row.weekMetrics.loggedDays}/4</span>
                    </>
                  )}
                </span>

                <PercentValue value={m.goalPercent} className={`font-bold shrink-0 ${tone.text}`} />
              </div>
            </div>

            {/* قائمة ⋮ للهدف والتفاصيل */}
            <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                aria-label={`خيارات ${row.student.name}`}
                aria-expanded={isMenuOpen}
                onClick={() => setOpenMenuId(isMenuOpen ? null : row.student.id)}
                className="w-9 h-9 rounded-lg text-neutral-400 hover:text-[#0D1117] hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
              >
                <MoreVertical size={16} />
              </button>

              {isMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full mt-1 w-40 rounded-xl bg-white border border-neutral-200 shadow-lg p-1 z-30"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenuId(null);
                      onOpenSchedule(row.student.id);
                    }}
                    className="w-full min-h-[38px] px-2.5 rounded-lg text-right text-xs font-semibold text-[#0D1117] hover:bg-[#F7F8FA] flex items-center gap-2 cursor-pointer"
                  >
                    <User size={14} className="text-neutral-500" />
                    <span>تفاصيل الطالب</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenuId(null);
                      onEditTarget(row.student);
                    }}
                    className="w-full min-h-[38px] px-2.5 rounded-lg text-right text-xs font-semibold text-[#E65300] hover:bg-[#FFF3EC] flex items-center gap-2 cursor-pointer"
                  >
                    <Target size={14} />
                    <span>تعديل الهدف</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

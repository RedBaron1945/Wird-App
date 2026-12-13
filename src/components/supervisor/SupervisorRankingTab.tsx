/**
 * تبويب الترتيب بمبدّل فترة (اليوم · الأسبوع · الكل) يحكم كل الأعمدة،
 * وترتيب حسب (الإجمالي · الحفظ · المراجعة · نسبة الهدف)، ومعالجة التعادل (2=) والحالة الفارغة.
 */
import { useEffect, useRef, useState } from 'react';
import { Inbox, MoreVertical, Target, User } from 'lucide-react';
import { StudentProfile } from '../../types';
import { formatPagesOneDecimal } from '../../utils/wirdFormat';
import {
  getPeriodMetrics,
  RankedStudentRow,
  SortMetric,
  SupervisorPeriod,
} from '../../utils/supervisorStats';
import { getAchievementTone, PercentValue } from '../common/PercentValue';
import { getRankBadgeClasses, SupervisorRankingMobileList } from './SupervisorRankingMobileList';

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
  onEditTarget: (student: StudentProfile) => void;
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
  onEditTarget,
}: SupervisorRankingTabProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const desktopMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (desktopMenuRef.current && !desktopMenuRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [openMenuId]);

  const isAllZero = loggedInPeriodCount === 0;

  return (
    <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-x-clip">
      <div className="p-4 sm:p-5 border-b border-neutral-200 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1117]">
              ترتيب الطلاب
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">اضغط على أي طالب لعرض تفاصيل إنجازه</p>
          </div>

          {/* مبدّل الفترة: اليوم · الأسبوع · الكل */}
          <div
            role="tablist"
            aria-label="الفترة الزمنية"
            className="inline-flex items-center gap-1 p-1 bg-[#F7F8FA] border border-neutral-200 rounded-xl self-start sm:self-auto"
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
        </div>

        {/* تبويبات داخلية مسمّاة «ترتيب حسب» */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-neutral-500 shrink-0">ترتيب حسب:</span>
          <div className="flex items-center gap-1 flex-wrap">
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => onChangeSortMetric(opt.key)}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                  sortMetric === opt.key
                    ? 'bg-[#0D1117] text-white border-[#0D1117]'
                    : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300 hover:text-[#0D1117]'
                }`}
              >
                {opt.label}
              </button>
            ))}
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
                  className="min-h-[38px] px-4 rounded-xl bg-[#FFF3EC] text-[#E65300] text-xs font-bold hover:bg-[#FFE4D4] transition-colors cursor-pointer"
                >
                  عرض هذا الأسبوع
                </button>
              )}
              <button
                type="button"
                onClick={() => onChangePeriod('all')}
                className="min-h-[38px] px-4 rounded-xl border border-neutral-200 bg-white text-[#0D1117] text-xs font-semibold hover:border-[#0D1117] transition-colors cursor-pointer"
              >
                عرض الكل
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* جدول سطح المكتب بدون تمرير داخلي */}
          <div ref={desktopMenuRef} className="hidden md:block">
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
                  <th className="py-3 px-3 w-12 text-left">
                    <span className="sr-only">خيارات</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {rankedStudents.map((row) => {
                  const m = getPeriodMetrics(row, period);
                  const tone = getAchievementTone(m.goalPercent);
                  const isMenuOpen = openMenuId === row.student.id;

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
                        <span
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-bold tabular-nums ${getRankBadgeClasses(
                            row,
                            hasDifferentiation,
                          )}`}
                        >
                          {row.rankLabel}
                        </span>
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
                            className={`text-xs font-bold w-10 text-left ${tone.text}`}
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

                      <td className="py-3.5 px-3 text-left" onClick={(e) => e.stopPropagation()}>
                        <div className="relative inline-block">
                          <button
                            type="button"
                            aria-label={`خيارات ${row.student.name}`}
                            aria-expanded={isMenuOpen}
                            onClick={() => setOpenMenuId(isMenuOpen ? null : row.student.id)}
                            className="w-8 h-8 rounded-lg text-neutral-400 hover:text-[#0D1117] hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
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
                                className="w-full min-h-[36px] px-2.5 rounded-lg text-right text-xs font-semibold text-[#0D1117] hover:bg-[#F7F8FA] flex items-center gap-2 cursor-pointer"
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
                                className="w-full min-h-[36px] px-2.5 rounded-lg text-right text-xs font-semibold text-[#E65300] hover:bg-[#FFF3EC] flex items-center gap-2 cursor-pointer"
                              >
                                <Target size={14} />
                                <span>تعديل الهدف</span>
                              </button>
                            </div>
                          )}
                        </div>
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
            onEditTarget={onEditTarget}
          />
        </>
      )}
    </section>
  );
}

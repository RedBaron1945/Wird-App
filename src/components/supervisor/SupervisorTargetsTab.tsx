/**
 * تبويب الأهداف المبسّط:
 * - قائمة موحدة بعنوان «الأهداف (N)» لجميع الطلاب بلا بطاقة افتراضي أو وسم «مخصص».
 * - زر «تعديل للجميع» في الرأس، بحث وفرز (بالاسم / بالمجموع تنازلياً / تصاعدياً)، وخانة اختيار + «تحديد الكل».
 * - النقر على الصف يفتح تعديل الطالب مباشرة، والسطر يعرض المقاييس > 0 فقط والمجموع في الطرف الآخر.
 */
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  Search,
  SlidersHorizontal,
  Target,
  X,
} from 'lucide-react';
import { StudentProfile, StudentTarget } from '../../types';
import { getStudentDisplayTarget } from '../../utils/circleTargetMemory';
import { formatArabicStudents, formatPagesOneDecimal } from '../../utils/wirdFormat';
import { getDailyCombinedGoal } from '../../utils/wirdStats';
import { SupervisorStudentRow } from '../../utils/supervisorStats';

type TargetSortMode = 'name' | 'total-desc' | 'total-asc';

interface SupervisorTargetsTabProps {
  studentRows: SupervisorStudentRow[];
  onEditSingleTarget: (student: StudentProfile) => void;
  onEditSelectedTargets: (students: StudentProfile[]) => void;
  onEditAllTargets: () => void;
}

function getNonZeroTargetParts(target: StudentTarget): string[] {
  const parts: string[] = [];
  const hasMajor = (target.majorReviewPages ?? 0) > 0;
  if (target.totalHifzPages > 0) {
    parts.push(`حفظ ${formatPagesOneDecimal(target.totalHifzPages)}`);
  }
  if ((target.dabtPages ?? 0) > 0) {
    parts.push(`ضبط ${formatPagesOneDecimal(target.dabtPages ?? 0)}`);
  }
  if (hasMajor) {
    parts.push(`مراجعة كبرى ${formatPagesOneDecimal(target.majorReviewPages ?? 0)}`);
  }
  if ((target.minorReviewPages ?? 0) > 0) {
    parts.push(
      `${hasMajor ? 'صغرى' : 'مراجعة صغرى'} ${formatPagesOneDecimal(target.minorReviewPages ?? 0)}`,
    );
  }
  return parts;
}

export function SupervisorTargetsTab({
  studentRows,
  onEditSingleTarget,
  onEditSelectedTargets,
  onEditAllTargets,
}: SupervisorTargetsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<TargetSortMode>('name');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmEditAllOpen, setConfirmEditAllOpen] = useState(false);

  const filteredAndSortedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? studentRows.filter((row) => row.student.name.toLowerCase().includes(q))
      : [...studentRows];

    list.sort((a, b) => {
      const totalA = getDailyCombinedGoal(getStudentDisplayTarget(a.student));
      const totalB = getDailyCombinedGoal(getStudentDisplayTarget(b.student));
      if (sortMode === 'total-desc') {
        if (totalB !== totalA) return totalB - totalA;
        return a.student.name.localeCompare(b.student.name, 'ar');
      }
      if (sortMode === 'total-asc') {
        if (totalA !== totalB) return totalA - totalB;
        return a.student.name.localeCompare(b.student.name, 'ar');
      }
      return a.student.name.localeCompare(b.student.name, 'ar');
    });

    return list;
  }, [studentRows, searchQuery, sortMode]);

  const selectedStudents = useMemo(
    () => studentRows.filter((r) => selectedIds.has(r.student.id)).map((r) => r.student),
    [studentRows, selectedIds],
  );

  const allVisibleSelected =
    filteredAndSortedRows.length > 0 &&
    filteredAndSortedRows.every((r) => selectedIds.has(r.student.id));

  const toggleSelect = (studentId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const row of filteredAndSortedRows) {
          next.delete(row.student.id);
        }
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const row of filteredAndSortedRows) {
          next.add(row.student.id);
        }
        return next;
      });
    }
  };

  return (
    <div className={selectedStudents.length > 0 ? 'pb-20' : ''}>
      <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-x-clip">
        <div className="p-4 sm:p-5 border-b border-neutral-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1117] tabular-nums">
                الأهداف ({studentRows.length})
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">اضغط على أي طالب لتعديل هدفه اليومي</p>
            </div>

            <div className="flex items-center gap-2">
              {filteredAndSortedRows.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllVisible}
                  className="min-h-[38px] px-3 rounded-xl border border-neutral-200 hover:border-[#E65300] bg-[#F7F8FA] text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {allVisibleSelected ? 'إلغاء التحديد' : 'تحديد الكل'}
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmEditAllOpen(true)}
                disabled={studentRows.length === 0}
                className="min-h-[38px] px-3.5 rounded-xl border border-neutral-200 hover:border-[#E65300] hover:text-[#E65300] bg-white disabled:opacity-50 text-[#0D1117] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal size={14} />
                <span>تعديل للجميع</span>
              </button>
            </div>
          </div>

          {/* شريط البحث والفرز */}
          {studentRows.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث باسم الطالب..."
                  className="w-full min-h-[42px] pr-10 pl-3.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-sm text-[#0D1117] placeholder:text-neutral-400 focus:bg-white focus:border-[#E65300]"
                />
              </div>

              <div className="relative sm:w-52 shrink-0">
                <ArrowUpDown
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
                <select
                  aria-label="فرز قائمة الأهداف"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as TargetSortMode)}
                  className="w-full min-h-[42px] pr-9 pl-3 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-xs font-semibold text-[#0D1117] focus:bg-white focus:border-[#E65300] cursor-pointer"
                >
                  <option value="name">فرز: بالاسم</option>
                  <option value="total-desc">فرز: المجموع (الأعلى أولاً)</option>
                  <option value="total-asc">فرز: المجموع (الأقل أولاً)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {studentRows.length === 0 ? (
          <div className="p-10 text-center text-xs text-neutral-500">
            لا يوجد طلاب في الحلقة حالياً.
          </div>
        ) : filteredAndSortedRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            لا توجد نتائج مطابقة للبحث.
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {filteredAndSortedRows.map((row) => {
              const { student } = row;
              const isChecked = selectedIds.has(student.id);
              const displayTarget = getStudentDisplayTarget(student);
              const parts = getNonZeroTargetParts(displayTarget);
              const combined = getDailyCombinedGoal(displayTarget);

              return (
                <div
                  key={student.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onEditSingleTarget(student)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onEditSingleTarget(student);
                    }
                  }}
                  className="px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3 hover:bg-[#F7F8FA]/80 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isChecked}
                      aria-label={`تحديد ${student.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelect(student.id);
                      }}
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        isChecked
                          ? 'bg-[#E65300] border-[#E65300] text-white'
                          : 'bg-white border-neutral-300 hover:border-[#E65300]'
                      }`}
                    >
                      {isChecked && <Check size={13} strokeWidth={3} />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-[#0D1117] truncate">
                        {student.name}
                      </div>
                      <div className="text-xs text-neutral-500 mt-0.5 tabular-nums truncate">
                        {parts.length > 0 ? parts.join(' · ') : '—'}
                      </div>
                    </div>
                  </div>

                  {/* المجموع في الطرف الآخر */}
                  <div className="text-left shrink-0 tabular-nums">
                    <div className="text-sm font-bold text-[#0D1117]">
                      {formatPagesOneDecimal(combined)} صفحة
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* شريط سفلي ثابت لتعديل المحدّدين */}
      {selectedStudents.length > 0 && (
        <div className="fixed left-0 right-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-4 z-30 px-4">
          <div className="max-w-2xl mx-auto rounded-2xl bg-[#0D1117] text-white shadow-xl px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-semibold tabular-nums truncate">
              تم تحديد {formatArabicStudents(selectedStudents.length)}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-neutral-200 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  onEditSelectedTargets(selectedStudents);
                  setSelectedIds(new Set());
                }}
                className="min-h-[38px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Target size={14} />
                <span>تعديل المحدّدين ({selectedStudents.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* نافذة تأكيد قبل فتح تعديل الهدف لجميع الطلاب */}
      {confirmEditAllOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-edit-all-title"
          onClick={() => setConfirmEditAllOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl border border-neutral-200 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <h3
                  id="confirm-edit-all-title"
                  className="font-display text-base font-bold text-[#0D1117]"
                >
                  تعديل الهدف لجميع الطلاب
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setConfirmEditAllOpen(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed tabular-nums">
              أنت على وشك تعديل الهدف اليومي لجميع طلاب الحلقة (
              <strong className="text-[#0D1117]">{formatArabicStudents(studentRows.length)}</strong>
              ) دفعة واحدة، وسيحل الهدف الجديد محل الأهداف الفردية الحالية.
            </p>

            <div className="flex items-center gap-2.5 pt-1 pb-safe">
              <button
                type="button"
                onClick={() => {
                  setConfirmEditAllOpen(false);
                  onEditAllTargets();
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                متابعة ({formatArabicStudents(studentRows.length)})
              </button>
              <button
                type="button"
                onClick={() => setConfirmEditAllOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-white border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

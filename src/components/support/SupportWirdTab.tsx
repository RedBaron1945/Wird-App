/**
 * تبويب مراجعة وتعديل وحذف سجلات الورد القرآني لأي طالب في لوحة الدعم الفني.
 */
import { useMemo, useState } from 'react';
import { BookOpenCheck, Edit3, Plus, Trash2 } from 'lucide-react';
import { DailyWirdEntry, StudentProfile } from '../../types';
import { formatArabicDateFull, formatPages, getTodayISO } from '../../utils/wirdFormat';
import { getEntryTotalPages } from '../../utils/wirdStats';
import { WirdCategoryCell } from '../common/WirdCategoryCell';

interface SupportWirdTabProps {
  students: StudentProfile[];
  entries: DailyWirdEntry[];
  loadingEntries?: boolean;
  hasMoreEntries?: boolean;
  onLoadMore?: () => void;
  onFilterFetch?: (filter: { studentId?: string; date?: string }) => void;
  onEditWird: (student: StudentProfile, date: string) => void;
  onDeleteWird: (entry: DailyWirdEntry, studentName: string) => void;
}

// تبويب سجلات الورد للدعم الفني: عرض السجلات وتعديلها وتحميل المزيد
export function SupportWirdTab({
  students,
  entries,
  loadingEntries = false,
  hasMoreEntries = false,
  onLoadMore,
  onFilterFetch,
  onEditWird,
  onDeleteWird,
}: SupportWirdTabProps) {
  const [selectedStudentId, setSelectedStudentId] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [quickStudentId, setQuickStudentId] = useState<string>('');

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (selectedStudentId !== 'all' && entry.studentId !== selectedStudentId) {
        return false;
      }
      if (dateFilter && entry.date !== dateFilter) return false;
      return true;
    });
  }, [entries, selectedStudentId, dateFilter]);

  const targetStudentForNew =
    studentMap.get(quickStudentId) ||
    (selectedStudentId !== 'all' ? studentMap.get(selectedStudentId) : undefined) ||
    students[0];

  return (
    <section className="bg-white rounded-3xl border border-neutral-200/90 overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-neutral-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0D1117]">سجلات الورد القرآني</h2>
          <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
            إجمالي السجلات المعروضة: {filteredEntries.length} سجل · يمكنك التعديل من المصحف مباشرة
            أو الحذف النهائي
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {students.length > 0 && (
            <>
              <select
                aria-label="اختيار الطالب لتسجيل ورد جديد"
                value={quickStudentId || targetStudentForNew?.id || ''}
                onChange={(e) => setQuickStudentId(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#0D1117] cursor-pointer"
              >
                {students.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {stu.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (targetStudentForNew) {
                    onEditWird(targetStudentForNew, dateFilter || getTodayISO());
                  }
                }}
                className="min-h-[40px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus size={15} />
                <span>تسجيل / تعديل ورد</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="px-5 sm:px-6 py-3.5 border-b border-neutral-200/80 bg-neutral-50/70 flex flex-wrap items-center gap-3">
        <select
          aria-label="تصفية السجلات حسب الطالب"
          value={selectedStudentId}
          onChange={(e) => {
            const val = e.target.value;
            setSelectedStudentId(val);
            if (val !== 'all' && onFilterFetch) {
              onFilterFetch({ studentId: val, date: dateFilter || undefined });
            }
          }}
          className="min-h-[40px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#0D1117] cursor-pointer"
        >
          <option value="all">جميع الطلاب ({students.length})</option>
          {students.map((stu) => (
            <option key={stu.id} value={stu.id}>
              {stu.name} {stu.circle ? `— ${stu.circle}` : ''}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="تصفية حسب التاريخ"
            value={dateFilter}
            onChange={(e) => {
              const val = e.target.value;
              setDateFilter(val);
              if (val && onFilterFetch) {
                onFilterFetch({
                  studentId: selectedStudentId !== 'all' ? selectedStudentId : undefined,
                  date: val,
                });
              }
            }}
            className="min-h-[40px] px-3 rounded-xl border border-neutral-200 bg-white text-xs text-[#0D1117] outline-none focus:border-[#0D1117]"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="min-h-[40px] px-3 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-600 cursor-pointer"
            >
              مسح التاريخ
            </button>
          )}
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <BookOpenCheck size={28} className="mx-auto text-neutral-300" />
          <p className="text-sm text-neutral-500">لا توجد سجلات ورد مطابقة للتصفية الحالية.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-neutral-200/80 text-[11px] font-semibold text-neutral-500 bg-neutral-50/40">
                <th className="py-3 px-4">الطالب والتاريخ</th>
                <th className="py-3 px-3">الحفظ</th>
                <th className="py-3 px-3">الضبط</th>
                <th className="py-3 px-3">الكبرى</th>
                <th className="py-3 px-3">الصغرى</th>
                <th className="py-3 px-3">المجموع</th>
                <th className="py-3 px-4 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200/70 text-xs">
              {filteredEntries.map((entry) => {
                const student = studentMap.get(entry.studentId);
                const studentName = student?.name || entry.studentId;
                const total = getEntryTotalPages(entry);
                return (
                  <tr key={entry.id} className="hover:bg-neutral-50/70 transition-colors align-top">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0D1117] text-sm">{studentName}</div>
                      <div className="text-[11px] text-neutral-500 mt-0.5">
                        {formatArabicDateFull(entry.date)}
                        {student?.circle ? ` · ${student.circle}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <WirdCategoryCell item={entry.hifz} />
                    </td>
                    <td className="py-3.5 px-3">
                      <WirdCategoryCell item={entry.dabt} />
                    </td>
                    <td className="py-3.5 px-3">
                      <WirdCategoryCell item={entry.majorReview} />
                    </td>
                    <td className="py-3.5 px-3">
                      <WirdCategoryCell item={entry.minorReview} />
                    </td>
                    <td className="py-3.5 px-3 font-bold text-[#0D1117] tabular-nums whitespace-nowrap">
                      {formatPages(total)} ص
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {student && (
                          <button
                            type="button"
                            onClick={() => onEditWird(student, entry.date)}
                            className="min-h-[36px] px-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Edit3 size={13} />
                            <span>تعديل</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteWird(entry, studentName)}
                          className="min-h-[36px] px-2.5 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                          <span>حذف</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {hasMoreEntries && onLoadMore && (
        <div className="p-4 border-t border-neutral-200/80 bg-neutral-50/70 flex justify-center">
          <button
            type="button"
            disabled={loadingEntries}
            onClick={onLoadMore}
            className="min-h-[40px] px-5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-60 text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer"
          >
            {loadingEntries ? 'جاري تحميل المزيد...' : 'تحميل 30 سجلًا أقدم'}
          </button>
        </div>
      )}
    </section>
  );
}

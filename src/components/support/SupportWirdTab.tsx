/**
 * تبويب «السجلات» المستقل لمراجعة وتعديل وحذف سجلات الورد القرآني.
 * يتضمن منتقي تاريخ مخصص، تجميع الصفوف حسب اليوم، ترقيم صفحات، وقائمة ⋮ للحذف.
 */
import { useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, ChevronLeft, ChevronRight, Edit3, Plus, Trash2 } from 'lucide-react';
import { DailyWirdEntry, StudentProfile } from '../../types';
import { getEntryTotalPages } from '../../utils/wirdStats';
import { WirdCategoryCell } from '../common/WirdCategoryCell';
import { SupportDatePicker } from './SupportDatePicker';
import { SupportRowMenu } from './SupportRowMenu';
import { formatDateFullLatin, formatPagesUnit, toLatinDigits } from './supportUtils';

const PAGE_SIZE = 15;

interface SupportWirdTabProps {
  students: StudentProfile[];
  entries: DailyWirdEntry[];
  loadingEntries?: boolean;
  hasMoreEntries?: boolean;
  onLoadMore?: () => void;
  onFilterFetch?: (filter: { studentId?: string; date?: string }) => void;
  onOpenRecordPicker: (presetDate?: string, presetStudentId?: string) => void;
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
  onOpenRecordPicker,
  onEditWird,
  onDeleteWird,
}: SupportWirdTabProps) {
  const [selectedStudentId, setSelectedStudentId] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);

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

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [selectedStudentId, dateFilter]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pageEntries = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredEntries.slice(start, start + PAGE_SIZE);
  }, [filteredEntries, page]);

  const groupedByDay = useMemo(() => {
    const groups: Array<{ date: string; items: DailyWirdEntry[] }> = [];
    for (const entry of pageEntries) {
      const last = groups[groups.length - 1];
      if (last && last.date === entry.date) {
        last.items.push(entry);
      } else {
        groups.push({ date: entry.date, items: [entry] });
      }
    }
    return groups;
  }, [pageEntries]);

  const rangeStart = filteredEntries.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, filteredEntries.length);

  return (
    <section className="bg-white rounded-3xl border border-neutral-200/90 overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-neutral-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0D1117]">سجلات الورد القرآني</h2>
          <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
            {toLatinDigits(`إجمالي السجلات المعروضة: ${filteredEntries.length} سجل`)}
          </p>
        </div>

        {students.length > 0 && (
          <button
            type="button"
            onClick={() =>
              onOpenRecordPicker(
                dateFilter || undefined,
                selectedStudentId !== 'all' ? selectedStudentId : undefined,
              )
            }
            className="min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 w-fit transition-colors cursor-pointer"
          >
            <Plus size={15} />
            <span>تسجيل / تعديل ورد</span>
          </button>
        )}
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
          className="min-h-[40px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#E65300] cursor-pointer"
        >
          <option value="all">{toLatinDigits(`جميع الطلاب (${students.length})`)}</option>
          {students.map((stu) => (
            <option key={stu.id} value={stu.id}>
              {stu.name}
            </option>
          ))}
        </select>

        <SupportDatePicker
          value={dateFilter}
          onChange={(val) => {
            setDateFilter(val);
            if (val && onFilterFetch) {
              onFilterFetch({
                studentId: selectedStudentId !== 'all' ? selectedStudentId : undefined,
                date: val,
              });
            }
          }}
          placeholder="تصفية حسب التاريخ"
          ariaLabel="تصفية حسب التاريخ"
          className="min-w-[200px]"
        />
      </div>

      {filteredEntries.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <BookOpenCheck size={28} className="mx-auto text-neutral-300" />
          <p className="text-sm text-neutral-500">
            {loadingEntries ? 'جاري تحميل السجلات...' : 'لا توجد سجلات ورد مطابقة للتصفية الحالية.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-200/80">
          {groupedByDay.map((group) => (
            <div key={group.date}>
              <div className="px-5 sm:px-6 py-2.5 bg-[#F7F8FA] border-b border-neutral-200/70 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#0D1117] tabular-nums">
                  {formatDateFullLatin(group.date)}
                </h3>
                <span className="text-[11px] font-semibold text-neutral-500 tabular-nums">
                  {toLatinDigits(`${group.items.length} سجل`)}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse min-w-[740px]">
                  <thead>
                    <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400">
                      <th className="py-2.5 px-5 w-48">الطالب</th>
                      <th className="py-2.5 px-3">الحفظ</th>
                      <th className="py-2.5 px-3">الضبط</th>
                      <th className="py-2.5 px-3">الكبرى</th>
                      <th className="py-2.5 px-3">الصغرى</th>
                      <th className="py-2.5 px-3">المجموع</th>
                      <th className="py-2.5 px-5 text-left w-32">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-xs">
                    {group.items.map((entry) => {
                      const student = studentMap.get(entry.studentId);
                      const studentName = student?.name || entry.studentId;
                      const total = getEntryTotalPages(entry);
                      return (
                        <tr
                          key={entry.id}
                          className="hover:bg-neutral-50/70 transition-colors align-top"
                        >
                          <td className="py-3.5 px-5">
                            <div className="font-semibold text-[#0D1117] text-sm">
                              {studentName}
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
                            {formatPagesUnit(total)}
                          </td>
                          <td className="py-3.5 px-5">
                            <div className="flex items-center justify-end gap-1.5">
                              {student && (
                                <button
                                  type="button"
                                  onClick={() => onEditWird(student, entry.date)}
                                  className="min-h-[34px] px-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                                >
                                  <Edit3 size={13} />
                                  <span>تعديل</span>
                                </button>
                              )}

                              <SupportRowMenu
                                ariaLabel={`خيارات سجل ${studentName}`}
                                items={[
                                  {
                                    id: 'delete-wird',
                                    label: 'حذف السجل نهائيًا',
                                    icon: <Trash2 size={14} />,
                                    tone: 'danger',
                                    onClick: () => onDeleteWird(entry, studentName),
                                  },
                                ]}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {(filteredEntries.length > PAGE_SIZE || hasMoreEntries) && (
        <div className="px-5 sm:px-6 py-3.5 border-t border-neutral-200/80 bg-neutral-50/70 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-neutral-500 tabular-nums">
            {toLatinDigits(`عرض ${rangeStart}–${rangeEnd} من ${filteredEntries.length} سجل`)}
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            {totalPages > 1 && (
              <>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[36px] px-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-40 text-xs font-semibold text-[#0D1117] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronRight size={14} />
                  <span>السابق</span>
                </button>

                <span className="px-2.5 text-xs font-semibold text-neutral-600 tabular-nums">
                  {toLatinDigits(`${page} / ${totalPages}`)}
                </span>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="min-h-[36px] px-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-40 text-xs font-semibold text-[#0D1117] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>التالي</span>
                  <ChevronLeft size={14} />
                </button>
              </>
            )}

            {hasMoreEntries && onLoadMore && page === totalPages && (
              <button
                type="button"
                disabled={loadingEntries}
                onClick={onLoadMore}
                className="min-h-[36px] px-3.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-60 text-xs font-semibold text-[#E65300] transition-colors cursor-pointer whitespace-nowrap"
              >
                {loadingEntries ? 'جاري التحميل...' : 'تحميل 30 سجلًا أقدم'}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

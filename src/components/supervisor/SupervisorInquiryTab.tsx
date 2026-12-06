/**
 * تبويب «الاستعلام»: قائمة جانبية للبحث عن طالب واختياره،
 * وبجانبها تفاصيله وجدول إنجازه (SupervisorStudentSchedule).
 */
import { ChevronLeft, Search } from 'lucide-react';
import { DailyWirdEntry, StudentProfile } from '../../types';
import { formatPages } from '../../utils/wirdFormat';
import { SupervisorStudentRow } from './supervisorShared';
import { SupervisorStudentSchedule } from './SupervisorStudentSchedule';

interface SupervisorInquiryTabProps {
  searchQuery: string;
  filteredInquiryStudents: SupervisorStudentRow[];
  inspectedRow?: SupervisorStudentRow;
  inquiryDates: string[];
  historyRange: 7 | 14;
  getEntryForDate: (studentId: string, date: string) => DailyWirdEntry | undefined;
  onChangeSearchQuery: (query: string) => void;
  onSelectStudent: (studentId: string) => void;
  onChangeHistoryRange: (days: 7 | 14) => void;
  onEditTarget: (student: StudentProfile) => void;
}

export function SupervisorInquiryTab({
  searchQuery,
  filteredInquiryStudents,
  inspectedRow,
  inquiryDates,
  historyRange,
  getEntryForDate,
  onChangeSearchQuery,
  onSelectStudent,
  onChangeHistoryRange,
  onEditTarget,
}: SupervisorInquiryTabProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* العمود الجانبي: البحث وقائمة الطلاب */}
      <aside className="lg:col-span-4 bg-white border border-neutral-200/90 rounded-3xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#0D1117]">الاستعلام عن طالب</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            ابحث بالاسم لعرض تفاصيل جدول إنجازه والسور والآيات المنجزة
          </p>
        </div>

        {/* حقل البحث بالاسم (التصفية نفسها تتم في SupervisorDashboard) */}
        <div className="relative">
          <Search
            size={17}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder="ابحث باسم الطالب..."
            className="w-full min-h-[44px] pr-10 pl-3.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-sm text-[#0D1117] placeholder:text-neutral-400 focus:bg-white focus:border-[#E65300] focus:outline-none focus:ring-2 focus:ring-[#E65300]/15"
          />
        </div>

        <div className="space-y-1.5 max-h-[340px] lg:max-h-[480px] overflow-y-auto">
          {filteredInquiryStudents.length === 0 ? (
            <p className="py-6 text-center text-xs text-neutral-500">لا توجد نتائج مطابقة للبحث.</p>
          ) : (
            filteredInquiryStudents.map(({ student, stats }) => {
              // الطالب المختار حاليًا يظهر بخلفية داكنة
              const isSelected = inspectedRow?.student.id === student.id;
              return (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => onSelectStudent(student.id)}
                  className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-xl text-right flex items-center justify-between gap-3 transition-colors cursor-pointer border ${
                    isSelected
                      ? 'bg-[#0D1117] text-white border-[#0D1117]'
                      : 'bg-white hover:bg-[#F7F8FA] text-[#0D1117] border-neutral-100'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{student.name}</div>
                    <div
                      className={`text-xs truncate mt-0.5 tabular-nums ${
                        isSelected ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                    >
                      {formatPages(stats.totalPages)} صفحة · الهدف {stats.goalCompletionPercent}%
                    </div>
                  </div>
                  <ChevronLeft
                    size={16}
                    className={isSelected ? 'text-[#FF8C52]' : 'text-neutral-400'}
                  />
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* العمود الرئيسي: تفاصيل الطالب المختار وجدول إنجازه */}
      {inspectedRow && (
        <SupervisorStudentSchedule
          inspectedRow={inspectedRow}
          inquiryDates={inquiryDates}
          historyRange={historyRange}
          getEntryForDate={getEntryForDate}
          onChangeHistoryRange={onChangeHistoryRange}
          onEditTarget={onEditTarget}
        />
      )}
    </div>
  );
}

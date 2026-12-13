/**
 * تبويب تفاصيل الطالب: تمرير واحد بدون صناديق تمرير داخلية؛
 * على الهاتف: شاشة قائمة طلاب (تعرض «الأسبوع: N من M») ثم شاشة تفاصيل الطالب.
 */
/**
 * تبويب تفاصيل الطالب: تمرير واحد بدون صناديق تمرير داخلية؛
 * على الهاتف: شاشة قائمة طلاب (تعرض «الأسبوع: N من M») ثم شاشة تفاصيل الطالب.
 */
/**
 * تبويب الاستعلام عن طالب؛ يجمع شريط البحث الجانبي وبطاقة جدول الإنجاز.
 */
import { ChevronLeft, Search } from 'lucide-react';
import { DailyWirdEntry, StudentProfile, WeeklyDeadlineSettings } from '../../types';
import { WeekClosingSummary } from '../../utils/wirdDeadline';
import { formatPagesOneDecimal } from '../../utils/wirdFormat';
import { SupervisorStudentRow } from '../../utils/supervisorStats';
import { getAchievementTone, PercentValue } from '../common/PercentValue';
import { InquiryRange, SupervisorStudentSchedule } from './SupervisorStudentSchedule';

interface SupervisorInquiryTabProps {
  searchQuery: string;
  filteredInquiryStudents: SupervisorStudentRow[];
  inspectedRow?: SupervisorStudentRow;
  inquiryDates: string[];
  historyRange: InquiryRange;
  mobileShowDetail: boolean;
  weekSummary: WeekClosingSummary;
  now: Date;
  deadlineSettings: WeeklyDeadlineSettings;
  hasLateException: (studentId: string, dateISO: string) => boolean;
  getEntryForDate: (studentId: string, date: string) => DailyWirdEntry | undefined;
  onChangeSearchQuery: (query: string) => void;
  onSelectStudent: (studentId: string) => void;
  onBackToMobileList: () => void;
  onChangeHistoryRange: (range: InquiryRange) => void;
  onEditTarget: (student: StudentProfile) => void;
}

// تبويب «الاستعلام»: اختيار طالب لعرض جدوله وتفاصيل ورده
export function SupervisorInquiryTab({
  searchQuery,
  filteredInquiryStudents,
  inspectedRow,
  inquiryDates,
  historyRange,
  mobileShowDetail,
  weekSummary,
  now,
  deadlineSettings,
  hasLateException,
  getEntryForDate,
  onChangeSearchQuery,
  onSelectStudent,
  onBackToMobileList,
  onChangeHistoryRange,
  onEditTarget,
}: SupervisorInquiryTabProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* قائمة الطلاب: تظهر دائماً على سطح المكتب، وعلى الهاتف فقط عند عدم اختيار تفاصيل */}
      <aside
        className={`lg:col-span-4 bg-white border border-neutral-200/90 rounded-3xl p-4 sm:p-5 space-y-3.5 ${
          mobileShowDetail ? 'hidden lg:block' : 'block'
        }`}
      >
        <div>
          <h2 className="font-display text-base font-bold text-[#0D1117]">الطلاب</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            اختر طالباً لعرض تفاصيل إنجازه الأسبوعي وسجل أيامه
          </p>
        </div>

        <div className="relative">
          <Search
            size={16}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder="ابحث باسم الطالب..."
            className="w-full min-h-[42px] pr-10 pl-3.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-sm text-[#0D1117] placeholder:text-neutral-400 focus:bg-white focus:border-[#E65300]"
          />
        </div>

        {/* تمرير واحد مع الصفحة (بدون max-h / overflow داخلي) */}
        <div className="divide-y divide-neutral-100 -mx-4 sm:-mx-5">
          {filteredInquiryStudents.length === 0 ? (
            <p className="py-8 text-center text-xs text-neutral-500">لا توجد نتائج مطابقة للبحث.</p>
          ) : (
            filteredInquiryStudents.map((row) => {
              const isSelected = inspectedRow?.student.id === row.student.id;
              const tone = getAchievementTone(row.weekMetrics.goalPercent);

              return (
                <button
                  key={row.student.id}
                  type="button"
                  onClick={() => onSelectStudent(row.student.id)}
                  className={`w-full min-h-[54px] px-4 sm:px-5 py-3 text-right flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'lg:bg-[#FFF3EC] lg:border-r-2 lg:border-[#E65300] bg-white hover:bg-[#F7F8FA]'
                      : 'bg-white hover:bg-[#F7F8FA]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-[#0D1117] truncate">
                      {row.student.name}
                    </div>
                    <div className="text-xs text-neutral-500 mt-0.5 tabular-nums flex items-center gap-1.5">
                      <span>
                        الأسبوع:{' '}
                        <strong
                          className={
                            row.weekMetrics.total > 0
                              ? 'text-[#0D1117]'
                              : 'text-neutral-400 font-normal'
                          }
                        >
                          {formatPagesOneDecimal(row.weekMetrics.total)}
                        </strong>{' '}
                        من {formatPagesOneDecimal(row.weekMetrics.goalPages)} صفحة
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <PercentValue
                      value={row.weekMetrics.goalPercent}
                      className={`text-xs font-bold ${tone.text}`}
                    />
                    <ChevronLeft size={16} className="text-neutral-400" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* تفاصيل الطالب: تظهر على سطح المكتب دائماً، وعلى الهاتف فقط عند اختيار طالب */}
      {inspectedRow && (
        <div className={`lg:col-span-8 ${mobileShowDetail ? 'block' : 'hidden lg:block'}`}>
          <SupervisorStudentSchedule
            inspectedRow={inspectedRow}
            inquiryDates={inquiryDates}
            historyRange={historyRange}
            weekSummary={weekSummary}
            now={now}
            deadlineSettings={deadlineSettings}
            hasLateException={hasLateException}
            getEntryForDate={getEntryForDate}
            onChangeHistoryRange={onChangeHistoryRange}
            onEditTarget={onEditTarget}
            onBackToList={onBackToMobileList}
          />
        </div>
      )}
    </div>
  );
}

/**
 * رأس لوحة المشرف: العنوان واختيار «اليوم المرجعي» (آخر 7 أيام)،
 * ثم أربع بطاقات مؤشرات: عدد الطلاب، من سجّلوا، من لم يسجّلوا، وإجمالي الصفحات.
 */
import { BookOpen, Calendar, CheckCircle2, Clock, Users } from 'lucide-react';
import { SupervisorProfile } from '../../types';
import { formatArabicDateFull, formatArabicDateShort, formatPages } from '../../utils/wirdFormat';

interface SupervisorKpiStripProps {
  supervisor: SupervisorProfile;
  todayISO: string;
  referenceDate: string;
  recentDates: string[];
  totalStudents: number;
  submittedCount: number;
  missingCount: number;
  totalCirclePages: number;
  onChangeReferenceDate: (date: string) => void;
  onOpenMissingTab: () => void;
}

export function SupervisorKpiStrip({
  supervisor,
  todayISO,
  referenceDate,
  recentDates,
  totalStudents,
  submittedCount,
  missingCount,
  totalCirclePages,
  onChangeReferenceDate,
  onOpenMissingTab,
}: SupervisorKpiStripProps) {
  // نسبة الالتزام = من سجّلوا ÷ عدد الطلاب (Math.max لتجنّب القسمة على صفر)
  const compliancePercent = Math.round((submittedCount / Math.max(1, totalStudents)) * 100);

  return (
    <>
      {/* العنوان + قائمة اختيار اليوم المرجعي (آخر 7 أيام) */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-neutral-500">{supervisor.title}</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0D1117] mt-1">
            لوحة المتابعة — {supervisor.name}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Calendar size={16} className="text-[#E65300] shrink-0" />
          <label
            htmlFor="supervisor-date-select"
            className="text-xs text-neutral-600 whitespace-nowrap"
          >
            متابعة يوم:
          </label>
          <select
            id="supervisor-date-select"
            value={referenceDate}
            onChange={(e) => onChangeReferenceDate(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl bg-white border border-neutral-200 text-xs sm:text-sm font-semibold text-[#0D1117] focus:border-[#E65300] focus:outline-none cursor-pointer"
          >
            {recentDates.map((d) => (
              <option key={d} value={d}>
                {d === todayISO ? `اليوم (${formatArabicDateShort(d)})` : formatArabicDateFull(d)}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* بطاقات المؤشرات الأربع */}
      <section aria-label="ملخص الحلقة" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-neutral-200/90 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>إجمالي الطلاب</span>
            <Users size={15} className="text-neutral-400" />
          </div>
          <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#0D1117] mt-2">
            {totalStudents}
          </div>
          <p className="text-xs text-neutral-500 mt-1">مسجلين في الحلقة</p>
        </div>

        <div className="bg-white border border-neutral-200/90 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>سجّلوا ورد اليوم</span>
            <CheckCircle2 size={15} className="text-emerald-700" />
          </div>
          <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-emerald-800 mt-2">
            {submittedCount}
          </div>
          <p className="text-xs text-neutral-500 mt-1 tabular-nums">
            نسبة الالتزام {compliancePercent}%
          </p>
        </div>

        {/* هذه البطاقة زر: تفتح تبويب «لم يسجلوا» */}
        <button
          type="button"
          onClick={onOpenMissingTab}
          className="bg-white border border-neutral-200/90 hover:border-[#E65300] rounded-2xl p-4 sm:p-5 text-right transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>لم يسجلوا بعد</span>
            <Clock size={15} className="text-[#E65300]" />
          </div>
          <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#E65300] mt-2">
            {missingCount}
          </div>
          <p className="text-xs text-neutral-500 mt-1">اضغط لعرض الأسماء</p>
        </button>

        <div className="bg-white border border-neutral-200/90 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>إجمالي الصفحات</span>
            <BookOpen size={15} className="text-neutral-400" />
          </div>
          <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#0D1117] mt-2">
            {formatPages(totalCirclePages)}
          </div>
          <p className="text-xs text-neutral-500 mt-1">حفظ وضبط ومراجعة</p>
        </div>
      </section>
    </>
  );
}

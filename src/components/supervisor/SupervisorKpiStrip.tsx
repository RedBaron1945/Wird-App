/**
 * ترويسة لوحة المشرف ومؤشرات الأداء الأربعة (إجمالي الطلاب، الملتزمين، المتأخرين، وإجمالي الصفحات مع تفصيله عند النقر).
 */
import { useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Users,
  X,
} from 'lucide-react';
import { SupervisorProfile } from '../../types';
import { formatArabicDateFull, formatArabicDateShort, formatPages } from '../../utils/wirdFormat';

// مجموع صفحات حلقة واحدة موزّعة حسب نوع الورد
export interface CirclePagesBreakdown {
  hifz: number;
  dabt: number;
  majorReview: number;
  minorReview: number;
  total: number;
}

interface SupervisorKpiStripProps {
  supervisor: SupervisorProfile;
  todayISO: string;
  referenceDate: string;
  recentDates: string[];
  totalStudents: number;
  submittedCount: number;
  missingCount: number;
  totalCirclePages: number;
  circlePagesBreakdown: CirclePagesBreakdown;
  onChangeReferenceDate: (date: string) => void;
  onOpenMissingTab: () => void;
}

// شريط المؤشرات الرئيسية أعلى لوحة المشرف (عدد الطلاب، المسجّلون، مجموع الصفحات...)
export function SupervisorKpiStrip({
  supervisor,
  todayISO,
  referenceDate,
  recentDates,
  totalStudents,
  submittedCount,
  missingCount,
  totalCirclePages,
  circlePagesBreakdown,
  onChangeReferenceDate,
  onOpenMissingTab,
}: SupervisorKpiStripProps) {
  const [pagesBreakdownOpen, setPagesBreakdownOpen] = useState(false);

  const compliancePercent = Math.round((submittedCount / Math.max(1, totalStudents)) * 100);

  const breakdownItems = [
    { label: 'حفظ', pages: circlePagesBreakdown.hifz },
    { label: 'ضبط', pages: circlePagesBreakdown.dabt },
    { label: 'كبرى', pages: circlePagesBreakdown.majorReview },
    { label: 'صغرى', pages: circlePagesBreakdown.minorReview },
  ];

  return (
    <>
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

        <button
          type="button"
          onClick={() => setPagesBreakdownOpen((v) => !v)}
          aria-expanded={pagesBreakdownOpen}
          className={`bg-white rounded-2xl p-4 sm:p-5 text-right transition-colors cursor-pointer border ${
            pagesBreakdownOpen
              ? 'border-[#0D1117] ring-1 ring-[#0D1117]/10'
              : 'border-neutral-200/90 hover:border-[#E65300]'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>إجمالي الصفحات</span>
            <BookOpen size={15} className="text-neutral-500" />
          </div>
          <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#0D1117] mt-2">
            {formatPages(totalCirclePages)}
          </div>
          <p className="text-xs text-neutral-500 mt-1 inline-flex items-center gap-1">
            <span>حفظ وضبط ومراجعة</span>
            {pagesBreakdownOpen ? (
              <ChevronUp size={13} aria-hidden="true" />
            ) : (
              <ChevronDown size={13} aria-hidden="true" />
            )}
          </p>
        </button>
      </section>

      {pagesBreakdownOpen && (
        <section
          aria-label="تفصيل إجمالي الصفحات"
          className="bg-white border border-neutral-200/90 rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#0D1117]">
              تفصيل إجمالي الصفحات{' '}
              <span className="text-[#4b5563] font-semibold tabular-nums">
                ({formatPages(totalCirclePages)} صفحة)
              </span>
            </h2>
            <button
              type="button"
              onClick={() => setPagesBreakdownOpen(false)}
              aria-label="إغلاق تفصيل الصفحات"
              className="min-w-[36px] min-h-[36px] rounded-xl text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {breakdownItems.map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-[#F7F8FA] border border-neutral-200/80 px-3.5 py-3 flex items-baseline justify-between gap-2"
              >
                <span className="text-xs sm:text-sm font-semibold text-[#4b5563]">
                  {item.label}:
                </span>
                <span className="font-display text-base sm:text-lg font-extrabold text-[#0D1117] tabular-nums">
                  {formatPages(item.pages)}{' '}
                  <span className="text-[11px] font-medium text-neutral-500">صفحة</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

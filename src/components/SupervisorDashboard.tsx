import React, { useMemo, useState } from 'react';
import {
  Trophy,
  UserX,
  Search,
  Target,
  LogOut,
  CheckCircle2,
  Clock,
  Calendar,
  ChevronLeft,
  SlidersHorizontal,
  BookOpen,
  Repeat,
  Users,
} from 'lucide-react';
import { useWird } from '../context/WirdContext';
import {
  computeDayGoalPercent,
  computeStudentStats,
  formatArabicDateFull,
  formatArabicDateShort,
  formatPages,
  formatWirdCategoryRange,
  getArabicDayShort,
  getEntryTotalPages,
  getLastNDates,
  getTodayISO,
} from '../data/mockData';
import {
  StudentProfile,
  SupervisorProfile,
  WIRD_LOGO_URL,
  WirdCategoryItem,
} from '../types';
import { TargetModal } from './TargetModal';
import { FirestoreRulesBanner } from './FirestoreRulesBanner';
import { PWAInstallButton } from './PWAInstallButton';

type SupervisorTab = 'ranking' | 'missing' | 'inquiry' | 'targets';
type SortMetric = 'total' | 'hifz' | 'review' | 'goal';

function CategoryCellContent({ item }: { item?: WirdCategoryItem }) {
  if (!item || !item.completed || item.pages <= 0) {
    return <span className="text-neutral-400">—</span>;
  }
  const rangeText = formatWirdCategoryRange(item);
  return (
    <div className="space-y-0.5">
      {rangeText && (
        <div className="text-xs font-semibold text-[#0D1117] leading-snug">
          {rangeText}
        </div>
      )}
      <div className="text-xs font-semibold text-emerald-800 tabular-nums">
        {formatPages(item.pages)} صفحة
      </div>
    </div>
  );
}

export function SupervisorDashboard({
  supervisor,
}: {
  supervisor: SupervisorProfile;
}) {
  const {
    logout,
    students,
    entries,
    firestoreWarning,
    updateStudentTarget,
    getEntryForDate,
  } = useWird();

  const todayISO = getTodayISO();
  const [activeTab, setActiveTab] = useState<SupervisorTab>('ranking');
  const [referenceDate, setReferenceDate] = useState<string>(todayISO);
  const [sortMetric, setSortMetric] = useState<SortMetric>('total');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    students[0]?.id ?? ''
  );
  const [historyRange, setHistoryRange] = useState<7 | 14>(7);
  const [editingTargetStudent, setEditingTargetStudent] =
    useState<StudentProfile | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  const recentDates = useMemo(() => getLastNDates(7, todayISO), [todayISO]);

  // Compute enriched student rows with stats
  const studentRows = useMemo(() => {
    return students.map((student) => ({
      student,
      stats: computeStudentStats(student, entries, referenceDate),
      selectedDateEntry: getEntryForDate(student.id, referenceDate),
    }));
  }, [students, entries, referenceDate, getEntryForDate]);

  // Sorted ranking list
  const rankedStudents = useMemo(() => {
    const copy = [...studentRows];
    copy.sort((a, b) => {
      if (sortMetric === 'hifz') return b.stats.hifzPages - a.stats.hifzPages;
      if (sortMetric === 'review')
        return b.stats.totalReviewPages - a.stats.totalReviewPages;
      if (sortMetric === 'goal')
        return b.stats.goalCompletionPercent - a.stats.goalCompletionPercent;
      return b.stats.totalPages - a.stats.totalPages;
    });
    return copy;
  }, [studentRows, sortMetric]);

  // Non-submitters for selected referenceDate
  const missingStudents = useMemo(() => {
    return studentRows
      .filter((row) => !row.stats.loggedOnSelectedDate)
      .sort((a, b) => {
        const dateA = a.stats.lastLoggedDate ?? '';
        const dateB = b.stats.lastLoggedDate ?? '';
        return dateA.localeCompare(dateB);
      });
  }, [studentRows]);

  const submittedCount = studentRows.length - missingStudents.length;
  const totalCirclePages = useMemo(
    () => studentRows.reduce((sum, r) => sum + r.stats.totalPages, 0),
    [studentRows]
  );

  // Filtered students for inquiry search
  const filteredInquiryStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rankedStudents;
    return rankedStudents.filter(
      (r) =>
        r.student.name.toLowerCase().includes(q) ||
        r.student.email.toLowerCase().includes(q) ||
        r.student.currentSurah.toLowerCase().includes(q)
    );
  }, [rankedStudents, searchQuery]);

  const inspectedRow = useMemo(() => {
    const direct = studentRows.find((r) => r.student.id === selectedStudentId);
    return direct ?? studentRows[0];
  }, [studentRows, selectedStudentId]);

  const inquiryDates = useMemo(
    () => getLastNDates(historyRange, todayISO),
    [historyRange, todayISO]
  );

  const openStudentSchedule = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveTab('inquiry');
  };

  const handleSaveTarget = (
    studentId: string,
    target: StudentProfile['target']
  ) => {
    const stu = students.find((s) => s.id === studentId);
    updateStudentTarget(studentId, target);
    setToastMsg(
      `تم تحديث هدف الطالب ${stu?.name ?? ''} (${formatPages(target.totalHifzPages)} حفظ · ${formatPages(target.totalReviewPages)} مراجعة).`
    );
    window.setTimeout(() => setToastMsg(null), 4500);
  };

  const editingTargetStats = editingTargetStudent
    ? computeStudentStats(editingTargetStudent, entries, referenceDate)
    : null;

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0D1117] pb-24 md:pb-12">
      {/* Top Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-neutral-200/90">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            {!logoError ? (
              <img
                src={WIRD_LOGO_URL}
                alt="شعار ورد"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-8 w-auto object-contain select-none"
              />
            ) : null}
            <span className="font-display text-lg font-bold text-[#0D1117] whitespace-nowrap shrink-0">
              ورد
            </span>
          </div>

          {/* Zone 2: Desktop Navigation Links */}
          <nav
            aria-label="أقسام لوحة المشرف"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {[
              { id: 'ranking' as const, label: 'ترتيب الطلاب' },
              {
                id: 'missing' as const,
                label: `لم يسجلوا (${missingStudents.length})`,
              },
              { id: 'inquiry' as const, label: 'الاستعلام والجدول' },
              { id: 'targets' as const, label: 'الأهداف' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  activeTab === item.id
                    ? 'text-[#0D1117] border-[#E65300] font-semibold'
                    : 'text-neutral-500 border-transparent hover:text-[#0D1117]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Install & Logout Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={logout}
              className="min-h-[40px] px-3 sm:px-3.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-medium text-neutral-700 hover:text-[#0D1117] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <LogOut size={15} />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6">
        <FirestoreRulesBanner />

        {/* Toast Message */}
        {toastMsg && (
          <div
            role="status"
            className="p-3.5 sm:p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
              <span>{toastMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="text-xs text-emerald-800 hover:underline shrink-0 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* Workspace Header + Reference Date Switcher */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-neutral-500">
              {supervisor.title}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0D1117] mt-1">
              لوحة المتابعة — {supervisor.name}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Calendar size={16} className="text-[#E65300] shrink-0" />
            <label htmlFor="supervisor-date-select" className="text-xs text-neutral-600 whitespace-nowrap">
              متابعة يوم:
            </label>
            <select
              id="supervisor-date-select"
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-white border border-neutral-200 text-xs sm:text-sm font-semibold text-[#0D1117] focus:border-[#E65300] focus:outline-none cursor-pointer"
            >
              {recentDates.map((d) => (
                <option key={d} value={d}>
                  {d === todayISO
                    ? `اليوم (${formatArabicDateShort(d)})`
                    : formatArabicDateFull(d)}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* 4-Column KPI Summary Strip */}
        <section
          aria-label="ملخص الحلقة"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          <div className="bg-white border border-neutral-200/90 rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>إجمالي الطلاب</span>
              <Users size={15} className="text-neutral-400" />
            </div>
            <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#0D1117] mt-2">
              {students.length}
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              مسجلين في الحلقة
            </p>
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
              نسبة الالتزام {Math.round((submittedCount / Math.max(1, students.length)) * 100)}%
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('missing')}
            className="bg-white border border-neutral-200/90 hover:border-[#E65300] rounded-2xl p-4 sm:p-5 text-right transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>لم يسجلوا بعد</span>
              <Clock size={15} className="text-[#E65300]" />
            </div>
            <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#E65300] mt-2">
              {missingStudents.length}
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              اضغط لعرض الأسماء
            </p>
          </button>

          <div className="bg-white border border-neutral-200/90 rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>إجمالي الصفحات</span>
              <BookOpen size={15} className="text-neutral-400" />
            </div>
            <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#0D1117] mt-2">
              {formatPages(totalCirclePages)}
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              حفظ وضبط ومراجعة
            </p>
          </div>
        </section>

        {/* TAB 1: Student Ranking */}
        {activeTab === 'ranking' && (
          <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0D1117]">
                  ترتيب الطلاب حسب الإنجاز القرآني
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  اضغط على أي طالب للاستعلام عن جدول إنجازه وتفاصيل السور والآيات التي أنجزها
                </p>
              </div>

              {/* Interactive Segmented Sort Control */}
              <div className="flex items-center gap-1 p-1 bg-[#F7F8FA] border border-neutral-200 rounded-xl overflow-x-auto">
                {[
                  { key: 'total' as const, label: 'الإجمالي' },
                  { key: 'hifz' as const, label: 'الحفظ' },
                  { key: 'review' as const, label: 'المراجعة' },
                  { key: 'goal' as const, label: 'نسبة الهدف' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSortMetric(opt.key)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      sortMetric === opt.key
                        ? 'bg-[#0D1117] text-white'
                        : 'text-neutral-600 hover:text-[#0D1117]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-[#F7F8FA] text-xs font-semibold text-neutral-600">
                    <th className="py-3.5 px-5 w-16">المركز</th>
                    <th className="py-3.5 px-4">الطالب</th>
                    <th className="py-3.5 px-4">الحفظ</th>
                    <th className="py-3.5 px-4">المراجعة</th>
                    <th className="py-3.5 px-4">الإجمالي</th>
                    <th className="py-3.5 px-4">تحقيق الهدف</th>
                    <th className="py-3.5 px-4">إنجاز يوم {formatArabicDateShort(referenceDate)}</th>
                    <th className="py-3.5 px-5 text-left">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {rankedStudents.map(({ student, stats, selectedDateEntry }, idx) => {
                    const dayRanges = selectedDateEntry
                      ? [
                          { label: 'حفظ', item: selectedDateEntry.hifz },
                          { label: 'ضبط', item: selectedDateEntry.dabt },
                          { label: 'كبرى', item: selectedDateEntry.majorReview },
                          { label: 'صغرى', item: selectedDateEntry.minorReview },
                        ].filter((r) => r.item.completed && r.item.pages > 0)
                      : [];

                    return (
                      <tr
                        key={student.id}
                        className="hover:bg-[#F7F8FA]/80 transition-colors align-top"
                      >
                        <td className="py-4 px-5">
                          <span
                            className={`inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-bold tabular-nums ${
                              idx === 0
                                ? 'bg-[#E65300] text-white'
                                : idx === 1
                                ? 'bg-[#0D1117] text-white'
                                : idx === 2
                                ? 'bg-neutral-200 text-[#0D1117]'
                                : 'bg-[#F7F8FA] text-neutral-600 border border-neutral-200'
                            }`}
                          >
                            {idx + 1}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <button
                            type="button"
                            onClick={() => openStudentSchedule(student.id)}
                            className="text-right group cursor-pointer"
                          >
                            <div className="font-semibold text-[#0D1117] group-hover:text-[#E65300] transition-colors">
                              {student.name}
                            </div>
                          </button>
                        </td>
                        <td className="py-4 px-4 tabular-nums font-medium">
                          {formatPages(stats.hifzPages)} ص
                        </td>
                        <td className="py-4 px-4 tabular-nums font-medium">
                          {formatPages(stats.totalReviewPages)} ص
                        </td>
                        <td className="py-4 px-4 tabular-nums font-bold text-[#0D1117]">
                          {formatPages(stats.totalPages)} صفحة
                        </td>
                        <td className="py-4 px-4 min-w-[130px]">
                          <div className="flex items-center gap-2.5">
                            <div className="flex-1 h-2 rounded-full bg-neutral-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#E65300]"
                                style={{ width: `${stats.goalCompletionPercent}%` }}
                              />
                            </div>
                            <span className="text-xs font-semibold tabular-nums text-neutral-700 w-9 text-left">
                              {stats.goalCompletionPercent}%
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-4 min-w-[230px]">
                          {stats.loggedOnSelectedDate && selectedDateEntry ? (
                            <div className="space-y-1">
                              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                                <CheckCircle2 size={14} className="text-emerald-700 shrink-0" />
                                <span>
                                  {formatPages(getEntryTotalPages(selectedDateEntry))} صفحة
                                </span>
                              </div>
                              <div className="space-y-0.5 text-[11px] text-neutral-600">
                                {dayRanges.map((r) => (
                                  <div key={r.label} className="leading-snug">
                                    <span className="font-semibold text-[#0D1117]">
                                      {r.label} ({formatPages(r.item.pages)} ص):
                                    </span>{' '}
                                    <span>
                                      {formatWirdCategoryRange(r.item) || 'تم التسجيل'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E65300]">
                              <Clock size={15} />
                              <span>لم يسجّل</span>
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-5 text-left whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openStudentSchedule(student.id)}
                              className="min-h-[36px] px-3 rounded-lg border border-neutral-200 hover:border-[#0D1117] text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer"
                            >
                              الجدول والتفاصيل
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTargetStudent(student)}
                              className="min-h-[36px] px-3 rounded-lg bg-[#FFF3EC] hover:bg-[#FFE4D4] text-xs font-semibold text-[#E65300] transition-colors cursor-pointer"
                            >
                              الهدف
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Ranking Rows */}
            <div className="md:hidden divide-y divide-neutral-100">
              {rankedStudents.map(({ student, stats, selectedDateEntry }, idx) => {
                const dayRanges = selectedDateEntry
                  ? [
                      { label: 'حفظ', item: selectedDateEntry.hifz },
                      { label: 'ضبط', item: selectedDateEntry.dabt },
                      { label: 'كبرى', item: selectedDateEntry.majorReview },
                      { label: 'صغرى', item: selectedDateEntry.minorReview },
                    ].filter((r) => r.item.completed && r.item.pages > 0)
                  : [];

                return (
                  <div key={student.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => openStudentSchedule(student.id)}
                        className="flex items-center gap-3 text-right min-w-0 flex-1 cursor-pointer"
                      >
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                            idx === 0
                              ? 'bg-[#E65300] text-white'
                              : idx === 1
                              ? 'bg-[#0D1117] text-white'
                              : 'bg-[#F7F8FA] text-[#0D1117] border border-neutral-200'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#0D1117] truncate">
                            {student.name}
                          </div>
                          <div className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                            حفظ {formatPages(stats.hifzPages)}
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            مراجعة {formatPages(stats.totalReviewPages)}
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="font-semibold text-[#0D1117]">
                              {formatPages(stats.totalPages)} ص
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="shrink-0 text-left">
                        {stats.loggedOnSelectedDate && selectedDateEntry ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                            <CheckCircle2 size={14} className="text-emerald-700" />
                            <span>
                              {formatPages(getEntryTotalPages(selectedDateEntry))} ص
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E65300]">
                            <Clock size={14} />
                            <span>لم يسجّل</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Show Surah and Ayah ranges recorded for the selected day on mobile */}
                    {dayRanges.length > 0 && (
                      <div className="p-3 rounded-xl bg-[#F7F8FA] border border-neutral-200/70 space-y-1 text-xs">
                        {dayRanges.map((r) => (
                          <div key={r.label} className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-[#0D1117] shrink-0">
                              {r.label} ({formatPages(r.item.pages)} ص):
                            </span>
                            <span className="text-emerald-800 font-medium text-left">
                              {formatWirdCategoryRange(r.item) || 'تم التسجيل'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Goal progress + Quick action buttons */}
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex-1 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#E65300]"
                            style={{ width: `${stats.goalCompletionPercent}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold tabular-nums text-neutral-600">
                          {stats.goalCompletionPercent}%
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openStudentSchedule(student.id)}
                          className="min-h-[36px] px-3 rounded-lg border border-neutral-200 text-xs font-semibold text-[#0D1117] cursor-pointer"
                        >
                          الجدول
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTargetStudent(student)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#FFF3EC] text-xs font-semibold text-[#E65300] cursor-pointer"
                        >
                          تحديد الهدف
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 2: Students Who Have Not Logged */}
        {activeTab === 'missing' && (
          <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0D1117]">
                  الطلاب الذين لم يسجلوا الورد
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  قائمة غير المسجلين ليوم {formatArabicDateFull(referenceDate)} ({missingStudents.length} طلاب)
                </p>
              </div>
            </div>

            {missingStudents.length === 0 ? (
              <div className="p-10 text-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 size={24} />
                </div>
                <h3 className="font-display text-base font-bold text-[#0D1117]">
                  أتمّ جميع الطلاب تسجيل وردهم
                </h3>
                <p className="text-xs text-neutral-500 mt-1">
                  لا يوجد أي طالب متأخر عن تسجيل الورد في {formatArabicDateFull(referenceDate)}.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {missingStudents.map(({ student, stats }) => (
                  <div
                    key={student.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F7F8FA]/70 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#FFF3EC] text-[#E65300] flex items-center justify-center shrink-0 mt-0.5">
                        <UserX size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-bold text-[#0D1117]">
                          {student.name}
                        </div>
                        <div className="text-xs text-neutral-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>
                            آخر تسجيل:{' '}
                            <strong className="text-neutral-700 font-medium">
                              {stats.lastLoggedDate
                                ? formatArabicDateShort(stats.lastLoggedDate)
                                : 'لا يوجد'}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            نسبة الهدف: {stats.goalCompletionPercent}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openStudentSchedule(student.id)}
                        className="flex-1 sm:flex-initial min-h-[42px] px-4 rounded-xl border border-neutral-200 hover:border-[#0D1117] text-xs font-semibold text-[#0D1117] flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>عرض جدول الإنجاز</span>
                        <ChevronLeft size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTargetStudent(student)}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#FFF3EC] hover:bg-[#FFE4D4] text-xs font-semibold text-[#E65300] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        تحديد الهدف
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: Student Inquiry & Daily Achievement Table */}
        {activeTab === 'inquiry' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Search & Student List Selector */}
            <aside className="lg:col-span-4 bg-white border border-neutral-200/90 rounded-3xl p-4 sm:p-5 space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#0D1117]">
                  الاستعلام عن طالب
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  ابحث بالاسم لعرض تفاصيل جدول إنجازه والسور والآيات المنجزة
                </p>
              </div>

              <div className="relative">
                <Search
                  size={17}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث باسم الطالب..."
                  className="w-full min-h-[44px] pr-10 pl-3.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-sm text-[#0D1117] placeholder:text-neutral-400 focus:bg-white focus:border-[#E65300] focus:outline-none focus:ring-2 focus:ring-[#E65300]/15"
                />
              </div>

              <div className="space-y-1.5 max-h-[340px] lg:max-h-[480px] overflow-y-auto">
                {filteredInquiryStudents.length === 0 ? (
                  <p className="py-6 text-center text-xs text-neutral-500">
                    لا توجد نتائج مطابقة للبحث.
                  </p>
                ) : (
                  filteredInquiryStudents.map(({ student, stats }) => {
                    const isSelected = inspectedRow?.student.id === student.id;
                    return (
                      <button
                        key={student.id}
                        type="button"
                        onClick={() => setSelectedStudentId(student.id)}
                        className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-xl text-right flex items-center justify-between gap-3 transition-colors cursor-pointer border ${
                          isSelected
                            ? 'bg-[#0D1117] text-white border-[#0D1117]'
                            : 'bg-white hover:bg-[#F7F8FA] text-[#0D1117] border-neutral-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">
                            {student.name}
                          </div>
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
                          className={
                            isSelected ? 'text-[#FF8C52]' : 'text-neutral-400'
                          }
                        />
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* Selected Student Profile & Daily Schedule Table */}
            {inspectedRow && (
              <div className="lg:col-span-8 space-y-5">
                {/* Student Summary Card */}
                <div className="bg-white border border-neutral-200/90 rounded-3xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      {inspectedRow.student.email && (
                        <p className="text-xs text-neutral-500">
                          {inspectedRow.student.email}
                        </p>
                      )}
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D1117] mt-1">
                        {inspectedRow.student.name}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setEditingTargetStudent(inspectedRow.student)
                      }
                      className="min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Target size={16} />
                      <span>تعديل هدف الطالب</span>
                    </button>
                  </div>

                  {/* Compact Metrics Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-neutral-100">
                    <div className="p-3.5 rounded-2xl bg-[#F7F8FA]">
                      <div className="text-xs text-neutral-500">صفحات الحفظ</div>
                      <div className="font-display text-xl font-bold tabular-nums text-[#0D1117] mt-1">
                        {formatPages(inspectedRow.stats.hifzPages)}
                      </div>
                      <div className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
                        الهدف اليومي: {formatPages(inspectedRow.student.target.totalHifzPages)} ص
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#F7F8FA]">
                      <div className="text-xs text-neutral-500">صفحات المراجعة</div>
                      <div className="font-display text-xl font-bold tabular-nums text-[#0D1117] mt-1">
                        {formatPages(inspectedRow.stats.totalReviewPages)}
                      </div>
                      <div className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
                        الهدف اليومي: {formatPages(inspectedRow.student.target.totalReviewPages)} ص
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#F7F8FA]">
                      <div className="text-xs text-neutral-500">إجمالي الهدف اليومي</div>
                      <div className="font-display text-xl font-bold tabular-nums text-[#0D1117] mt-1">
                        {formatPages(
                          inspectedRow.student.target.totalHifzPages +
                            inspectedRow.student.target.totalReviewPages
                        )}{' '}
                        ص
                      </div>
                      <div className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
                        أيام التسجيل: {inspectedRow.stats.daysLogged}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#FFF3EC]">
                      <div className="text-xs text-[#E65300] font-medium">
                        نسبة الإنجاز اليومي
                      </div>
                      <div className="font-display text-xl font-bold tabular-nums text-[#E65300] mt-1">
                        {inspectedRow.stats.goalCompletionPercent}%
                      </div>
                      <div className="text-[11px] text-neutral-600 tabular-nums mt-0.5">
                        اليوم: {formatPages(inspectedRow.stats.selectedDayTotalPages)} من{' '}
                        {formatPages(
                          inspectedRow.student.target.totalHifzPages +
                            inspectedRow.student.target.totalReviewPages
                        )}{' '}
                        ص
                      </div>
                    </div>
                  </div>
                </div>

                {/* Daily Achievement Table with Pages + Surah & Ayah Range */}
                <div className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
                  <div className="p-5 sm:p-6 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base sm:text-lg font-bold text-[#0D1117]">
                        جدول إنجاز الطالب خلال الأيام
                      </h3>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        عدد الصفحات والسور والآيات المحددة في الحفظ والضبط والمراجعتين الكبرى والصغرى
                      </p>
                    </div>

                    <div className="flex items-center gap-1 p-1 bg-[#F7F8FA] border border-neutral-200 rounded-xl">
                      {([7, 14] as const).map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => setHistoryRange(days)}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            historyRange === days
                              ? 'bg-[#0D1117] text-white'
                              : 'text-neutral-600 hover:text-[#0D1117]'
                          }`}
                        >
                          آخر {days} أيام
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-[#F7F8FA] text-xs font-semibold text-neutral-600">
                          <th className="py-3 px-4">اليوم والتاريخ</th>
                          <th className="py-3 px-3">الحفظ</th>
                          <th className="py-3 px-3">الضبط</th>
                          <th className="py-3 px-3">المراجعة الكبرى</th>
                          <th className="py-3 px-3">المراجعة الصغرى</th>
                          <th className="py-3 px-4">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 text-sm">
                        {inquiryDates.map((dateStr) => {
                          const entry = getEntryForDate(
                            inspectedRow.student.id,
                            dateStr
                          );
                          const total = entry ? getEntryTotalPages(entry) : 0;

                          return (
                            <tr
                              key={dateStr}
                              className="hover:bg-[#F7F8FA]/80 transition-colors align-top"
                            >
                              <td className="py-3.5 px-4 font-medium text-[#0D1117] whitespace-nowrap">
                                {formatArabicDateFull(dateStr)}
                              </td>
                              <td className="py-3.5 px-3">
                                <CategoryCellContent item={entry?.hifz} />
                              </td>
                              <td className="py-3.5 px-3">
                                <CategoryCellContent item={entry?.dabt} />
                              </td>
                              <td className="py-3.5 px-3">
                                <CategoryCellContent item={entry?.majorReview} />
                              </td>
                              <td className="py-3.5 px-3">
                                <CategoryCellContent item={entry?.minorReview} />
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {total > 0 ? (
                                  <div className="space-y-0.5">
                                    <span className="inline-flex items-center gap-1 font-bold tabular-nums text-emerald-800">
                                      <CheckCircle2 size={14} className="text-emerald-700 shrink-0" />
                                      <span>{formatPages(total)} صفحة</span>
                                    </span>
                                    <div className="text-[11px] font-semibold text-[#E65300] tabular-nums">
                                      الإنجاز: {computeDayGoalPercent(entry, inspectedRow.student.target)}%
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-xs text-neutral-400">
                                    لم يسجّل (0%)
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Daily Schedule List */}
                  <div className="sm:hidden divide-y divide-neutral-100">
                    {inquiryDates.map((dateStr) => {
                      const entry = getEntryForDate(
                        inspectedRow.student.id,
                        dateStr
                      );
                      const total = entry ? getEntryTotalPages(entry) : 0;

                      const completedRows = entry
                        ? [
                            { label: 'الحفظ', item: entry.hifz },
                            { label: 'الضبط', item: entry.dabt },
                            { label: 'المراجعة الكبرى', item: entry.majorReview },
                            { label: 'المراجعة الصغرى', item: entry.minorReview },
                          ].filter((r) => r.item.completed && r.item.pages > 0)
                        : [];

                      return (
                        <div key={dateStr} className="p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[#0D1117]">
                              {formatArabicDateShort(dateStr)} ({getArabicDayShort(dateStr)})
                            </span>
                            <span
                              className={`text-xs font-bold tabular-nums ${
                                total > 0 ? 'text-emerald-800' : 'text-neutral-400'
                              }`}
                            >
                              {total > 0
                                ? `${formatPages(total)} صفحة (${computeDayGoalPercent(entry, inspectedRow.student.target)}%)`
                                : 'لم يسجّل (0%)'}
                            </span>
                          </div>
                          {completedRows.length > 0 && (
                            <div className="space-y-1.5 pt-1">
                              {completedRows.map((row) => (
                                <div
                                  key={row.label}
                                  className="p-2.5 rounded-xl bg-[#F7F8FA] border border-neutral-200/70 space-y-1"
                                >
                                  <div className="text-xs font-bold text-[#0D1117]">
                                    {row.label}
                                  </div>
                                  {formatWirdCategoryRange(row.item) && (
                                    <div className="text-xs text-[#0D1117] font-medium">
                                      {formatWirdCategoryRange(row.item)}
                                    </div>
                                  )}
                                  <div className="text-xs font-semibold text-emerald-800 tabular-nums">
                                    {formatPages(row.item.pages)} صفحة
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Target Management Per Student */}
        {activeTab === 'targets' && (
          <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-neutral-200">
              <h2 className="font-display text-lg font-bold text-[#0D1117]">
                تحديد الأهداف للطلاب
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                خصص عدد صفحات الحفظ والمراجعة والمعدل اليومي لكل طالب على حدة
              </p>
            </div>

            <div className="divide-y divide-neutral-100">
              {rankedStudents.map(({ student, stats }) => (
                <div
                  key={student.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F7F8FA]/70 transition-colors"
                >
                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm sm:text-base font-bold text-[#0D1117]">
                        {student.name}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen size={13} className="text-[#E65300]" />
                        <span>
                          هدف الحفظ اليومي: <strong className="text-[#0D1117]">{formatPages(student.target.totalHifzPages)}</strong> ص
                          (أنجز اليوم {formatPages(stats.selectedDayHifzPages)})
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Repeat size={13} className="text-neutral-500" />
                        <span>
                          هدف المراجعة اليومي: <strong className="text-[#0D1117]">{formatPages(student.target.totalReviewPages)}</strong> ص
                          (أنجز اليوم {formatPages(stats.selectedDayReviewPages)})
                        </span>
                      </span>
                      <span>
                        إجمالي الهدف اليومي:{' '}
                        <strong className="text-[#0D1117]">
                          {formatPages(
                            student.target.totalHifzPages +
                              student.target.totalReviewPages
                          )}
                        </strong>{' '}
                        ص
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="w-24 hidden sm:block">
                      <div className="text-left text-xs font-bold tabular-nums text-[#0D1117] mb-1">
                        {stats.goalCompletionPercent}%
                      </div>
                      <div className="h-2 rounded-full bg-neutral-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#E65300]"
                          style={{ width: `${stats.goalCompletionPercent}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditingTargetStudent(student)}
                      className="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-[#0D1117] hover:bg-[#1F2733] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <SlidersHorizontal size={14} />
                      <span>تعديل الهدف</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="التنقل السفلي للمشرف"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-neutral-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {[
            { id: 'ranking' as const, label: 'الترتيب', icon: Trophy },
            {
              id: 'missing' as const,
              label: `لم يسجلوا`,
              icon: UserX,
              count: missingStudents.length,
            },
            { id: 'inquiry' as const, label: 'الاستعلام', icon: Search },
            { id: 'targets' as const, label: 'الأهداف', icon: Target },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer relative ${
                  isActive
                    ? 'text-[#E65300] font-semibold'
                    : 'text-neutral-500'
                }`}
              >
                <Icon size={20} />
                <span className="text-[10px] whitespace-nowrap">
                  {tab.label}
                  {tab.count !== undefined && tab.count > 0
                    ? ` (${tab.count})`
                    : ''}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Target Editor Modal */}
      <TargetModal
        student={editingTargetStudent}
        currentHifzPages={editingTargetStats?.selectedDayHifzPages ?? 0}
        currentReviewPages={editingTargetStats?.selectedDayReviewPages ?? 0}
        onClose={() => setEditingTargetStudent(null)}
        onSave={handleSaveTarget}
      />
    </div>
  );
}

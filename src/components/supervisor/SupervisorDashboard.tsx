/**
 * المنسق الرئيسي للوحة المشرف؛ يحسب ترتيب الطلاب والمتأخرين ويركّب التبويبات الفرعية.
 */
import { useEffect, useMemo, useState } from 'react';
import { useWird } from '../../context/WirdContext';
import { StudentProfile, SupervisorProfile } from '../../types';
import {
  formatArabicDateShort,
  formatPages,
  getLastNDates,
  getTodayISO,
} from '../../utils/wirdFormat';
import { computeStudentStats } from '../../utils/wirdStats';
import { AppFooter } from '../common/AppFooter';
import { DashboardHeader } from '../common/DashboardHeader';
import { FirestoreRulesBanner } from '../common/FirestoreRulesBanner';
import { ToastBanner } from '../common/ToastBanner';
import { SupervisorInquiryTab } from './SupervisorInquiryTab';
import { SupervisorKpiStrip } from './SupervisorKpiStrip';
import { SupervisorMissingTab } from './SupervisorMissingTab';
import { SupervisorMobileNav, SupervisorTab } from './SupervisorMobileNav';
import { SortMetric, SupervisorRankingTab } from './SupervisorRankingTab';
import { SupervisorTargetsTab } from './SupervisorTargetsTab';
import { TargetModal } from './TargetModal';

// لوحة المشرف: تجمع الإحصائيات والتبويبات الأربعة وتدير اليوم المختار
export function SupervisorDashboard({ supervisor }: { supervisor: SupervisorProfile }) {
  const {
    logout,
    students,
    entries,
    loadedSinceDate,
    loadingOlderEntries,
    loadOlderEntries,
    updateStudentTarget,
    getEntryForDate,
  } = useWird();

  const todayISO = getTodayISO();
  const [activeTab, setActiveTab] = useState<SupervisorTab>('ranking');
  const [referenceDate, setReferenceDate] = useState<string>(todayISO);
  const [sortMetric, setSortMetric] = useState<SortMetric>('total');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '');
  const [historyRange, setHistoryRange] = useState<7 | 14>(7);
  const [editingTargetStudent, setEditingTargetStudent] = useState<StudentProfile | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // إذا اختار المشرف تاريخًا أقدم من البيانات المحمّلة نحمّل السجلات الأقدم تلقائيًا
  useEffect(() => {
    if (referenceDate < loadedSinceDate) {
      void loadOlderEntries(referenceDate);
    }
  }, [referenceDate, loadedSinceDate, loadOlderEntries]);

  const recentDates = useMemo(() => getLastNDates(7, todayISO), [todayISO]);

  const studentRows = useMemo(
    () =>
      students.map((student) => ({
        student,
        stats: computeStudentStats(student, entries, referenceDate),
        selectedDateEntry: getEntryForDate(student.id, referenceDate),
      })),
    [students, entries, referenceDate, getEntryForDate],
  );

  const rankedStudents = useMemo(() => {
    const copy = [...studentRows];
    copy.sort((a, b) => {
      if (sortMetric === 'hifz') return b.stats.hifzPages - a.stats.hifzPages;
      if (sortMetric === 'review') return b.stats.totalReviewPages - a.stats.totalReviewPages;
      if (sortMetric === 'goal')
        return b.stats.goalCompletionPercent - a.stats.goalCompletionPercent;
      return b.stats.totalPages - a.stats.totalPages;
    });
    return copy;
  }, [studentRows, sortMetric]);

  const missingStudents = useMemo(
    () =>
      studentRows
        .filter((row) => !row.stats.loggedOnSelectedDate)
        .sort((a, b) => (a.stats.lastLoggedDate ?? '').localeCompare(b.stats.lastLoggedDate ?? '')),
    [studentRows],
  );

  const submittedCount = studentRows.length - missingStudents.length;
  const circlePagesBreakdown = useMemo(() => {
    let hifz = 0;
    let dabt = 0;
    let majorReview = 0;
    let minorReview = 0;
    let total = 0;
    for (const row of studentRows) {
      hifz += row.stats.hifzPages;
      dabt += row.stats.dabtPages;
      majorReview += row.stats.majorReviewPages;
      minorReview += row.stats.minorReviewPages;
      total += row.stats.totalPages;
    }
    return { hifz, dabt, majorReview, minorReview, total };
  }, [studentRows]);

  const filteredInquiryStudents = useMemo(() => {
    const queryText = searchQuery.trim().toLowerCase();
    if (!queryText) return rankedStudents;
    return rankedStudents.filter(
      (row) =>
        row.student.name.toLowerCase().includes(queryText) ||
        row.student.email.toLowerCase().includes(queryText),
    );
  }, [rankedStudents, searchQuery]);

  const inspectedRow = useMemo(
    () => studentRows.find((row) => row.student.id === selectedStudentId) ?? studentRows[0],
    [studentRows, selectedStudentId],
  );

  const inquiryDates = useMemo(
    () => getLastNDates(historyRange, todayISO),
    [historyRange, todayISO],
  );

  const openStudentSchedule = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveTab('inquiry');
  };

  // حفظ أهداف الطالب في Firestore بعد التعديل
  const handleSaveTarget = (studentId: string, target: StudentProfile['target']) => {
    const student = students.find((s) => s.id === studentId);
    updateStudentTarget(studentId, target);
    setToastMsg(
      `تم تحديث هدف الطالب ${student?.name ?? ''} (${formatPages(target.totalHifzPages)} حفظ · ${formatPages(target.dabtPages ?? 0)} ضبط · ${formatPages(target.majorReviewPages ?? 0)} كبرى · ${formatPages(target.minorReviewPages ?? 0)} صغرى).`,
    );
    window.setTimeout(() => setToastMsg(null), 4500);
  };

  const editingTargetStats = editingTargetStudent
    ? computeStudentStats(editingTargetStudent, entries, referenceDate)
    : null;

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0D1117] pb-24 md:pb-12">
      <DashboardHeader
        navAriaLabel="أقسام لوحة المشرف"
        navItems={[
          {
            id: 'ranking',
            label: 'ترتيب الطلاب',
            active: activeTab === 'ranking',
            onClick: () => setActiveTab('ranking'),
          },
          {
            id: 'missing',
            label: `لم يسجلوا (${missingStudents.length})`,
            active: activeTab === 'missing',
            onClick: () => setActiveTab('missing'),
          },
          {
            id: 'inquiry',
            label: 'الاستعلام والجدول',
            active: activeTab === 'inquiry',
            onClick: () => setActiveTab('inquiry'),
          },
          {
            id: 'targets',
            label: 'الأهداف',
            active: activeTab === 'targets',
            onClick: () => setActiveTab('targets'),
          },
        ]}
        onLogout={logout}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6">
        <FirestoreRulesBanner />
        <ToastBanner message={toastMsg} onClose={() => setToastMsg(null)} />

        <SupervisorKpiStrip
          supervisor={supervisor}
          todayISO={todayISO}
          referenceDate={referenceDate}
          recentDates={recentDates}
          totalStudents={students.length}
          submittedCount={submittedCount}
          missingCount={missingStudents.length}
          totalCirclePages={circlePagesBreakdown.total}
          circlePagesBreakdown={circlePagesBreakdown}
          onChangeReferenceDate={setReferenceDate}
          onOpenMissingTab={() => setActiveTab('missing')}
        />

        <div className="px-4 py-2.5 rounded-2xl bg-white border border-neutral-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600">
          <span>نطاق السجلات المحمّلة: من {formatArabicDateShort(loadedSinceDate)} حتى اليوم</span>
          <button
            type="button"
            disabled={loadingOlderEntries}
            onClick={() => loadOlderEntries()}
            className="min-h-[32px] px-3 rounded-xl border border-neutral-200 bg-[#F7F8FA] hover:bg-neutral-100 disabled:opacity-60 font-semibold text-[#0D1117] transition-colors cursor-pointer"
          >
            {loadingOlderEntries ? 'جاري التحميل...' : 'تحميل 30 يومًا أقدم'}
          </button>
        </div>

        {activeTab === 'ranking' && (
          <SupervisorRankingTab
            rankedStudents={rankedStudents}
            referenceDate={referenceDate}
            sortMetric={sortMetric}
            onChangeSortMetric={setSortMetric}
            onOpenSchedule={openStudentSchedule}
            onEditTarget={setEditingTargetStudent}
          />
        )}

        {activeTab === 'missing' && (
          <SupervisorMissingTab
            missingStudents={missingStudents}
            referenceDate={referenceDate}
            onOpenSchedule={openStudentSchedule}
            onEditTarget={setEditingTargetStudent}
          />
        )}

        {activeTab === 'inquiry' && (
          <SupervisorInquiryTab
            searchQuery={searchQuery}
            filteredInquiryStudents={filteredInquiryStudents}
            inspectedRow={inspectedRow}
            inquiryDates={inquiryDates}
            historyRange={historyRange}
            getEntryForDate={getEntryForDate}
            onChangeSearchQuery={setSearchQuery}
            onSelectStudent={setSelectedStudentId}
            onChangeHistoryRange={setHistoryRange}
            onEditTarget={setEditingTargetStudent}
          />
        )}

        {activeTab === 'targets' && (
          <SupervisorTargetsTab
            rankedStudents={rankedStudents}
            onEditTarget={setEditingTargetStudent}
          />
        )}
      </main>

      <AppFooter className="mt-4" />

      <SupervisorMobileNav
        activeTab={activeTab}
        missingCount={missingStudents.length}
        onSelectTab={setActiveTab}
      />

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

/**
 * لوحة المشرف — المكوّن «المنسّق» لكل شاشة المشرف.
 *
 * يحسب مرة واحدة صفًّا لكل طالب (ملفه + إحصاءاته + تسجيله في «اليوم المرجعي»)،
 * ثم يشتق منه ما تحتاجه التبويبات الأربعة:
 *   - ترتيب الطلاب        → SupervisorRankingTab
 *   - من لم يسجّلوا        → SupervisorMissingTab
 *   - الاستعلام والجدول    → SupervisorInquiryTab
 *   - الأهداف             → SupervisorTargetsTab
 * ونافذة تعديل الهدف TargetModal مشتركة بين كل التبويبات.
 */
import { useMemo, useState } from 'react';
import { useWird } from '../../context/WirdContext';
import { useToast } from '../../hooks/useToast';
import { StudentProfile, StudentTarget, SupervisorProfile } from '../../types';
import { formatPages, getLastNDates, getTodayISO } from '../../utils/wirdFormat';
import { computeStudentStats } from '../../utils/wirdStats';
import { DashboardHeader } from '../common/DashboardHeader';
import { FirestoreRulesBanner } from '../common/FirestoreRulesBanner';
import { ToastBanner } from '../common/ToastBanner';
import { SupervisorInquiryTab } from './SupervisorInquiryTab';
import { SupervisorKpiStrip } from './SupervisorKpiStrip';
import { SupervisorMissingTab } from './SupervisorMissingTab';
import { SupervisorMobileNav } from './SupervisorMobileNav';
import { SupervisorRankingTab } from './SupervisorRankingTab';
import { getSortValue, SortMetric, SupervisorTab } from './supervisorShared';
import { SupervisorTargetsTab } from './SupervisorTargetsTab';
import { TargetModal } from './TargetModal';

export function SupervisorDashboard({ supervisor }: { supervisor: SupervisorProfile }) {
  const { logout, students, entries, updateStudentTarget, getEntryForDate } = useWird();
  const { toastMessage, showToast, hideToast } = useToast();
  const todayISO = getTodayISO();

  // ── حالة الشاشة ──
  const [activeTab, setActiveTab] = useState<SupervisorTab>('ranking');
  const [referenceDate, setReferenceDate] = useState(todayISO); // اليوم الذي يتابعه المشرف
  const [sortMetric, setSortMetric] = useState<SortMetric>('total');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id ?? '');
  const [historyRange, setHistoryRange] = useState<7 | 14>(7);
  const [editingTargetStudent, setEditingTargetStudent] = useState<StudentProfile | null>(null);

  // ── بيانات مشتقّة ──
  // صف لكل طالب: ملفه + إحصاءاته + تسجيله في اليوم المرجعي
  const studentRows = useMemo(
    () =>
      students.map((student) => ({
        student,
        stats: computeStudentStats(student, entries, referenceDate),
        selectedDateEntry: getEntryForDate(student.id, referenceDate),
      })),
    [students, entries, referenceDate, getEntryForDate],
  );

  // مرتّبون تنازليًا حسب المعيار المختار
  const rankedStudents = useMemo(
    () =>
      [...studentRows].sort((a, b) => getSortValue(b, sortMetric) - getSortValue(a, sortMetric)),
    [studentRows, sortMetric],
  );

  // من لم يسجّل في اليوم المرجعي، الأقدم تسجيلًا أولًا
  const missingStudents = useMemo(
    () =>
      studentRows
        .filter((row) => !row.stats.loggedOnSelectedDate)
        .sort((a, b) => (a.stats.lastLoggedDate ?? '').localeCompare(b.stats.lastLoggedDate ?? '')),
    [studentRows],
  );

  // البحث بالاسم أو البريد أو السورة الحالية
  const filteredInquiryStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rankedStudents;
    return rankedStudents.filter(({ student }) =>
      [student.name, student.email, student.currentSurah].some((text) =>
        text.toLowerCase().includes(q),
      ),
    );
  }, [rankedStudents, searchQuery]);

  const inspectedRow =
    studentRows.find((row) => row.student.id === selectedStudentId) ?? studentRows[0];
  const totalCirclePages = studentRows.reduce((sum, row) => sum + row.stats.totalPages, 0);

  // ── الأحداث ──
  const openStudentSchedule = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveTab('inquiry');
  };

  const handleSaveTarget = (studentId: string, target: StudentTarget) => {
    const student = students.find((s) => s.id === studentId);
    updateStudentTarget(studentId, target);
    showToast(
      `تم تحديث هدف الطالب ${student?.name ?? ''} (${formatPages(target.totalHifzPages)} حفظ · ${formatPages(target.totalReviewPages)} مراجعة).`,
    );
  };

  const editingTargetStats = editingTargetStudent
    ? computeStudentStats(editingTargetStudent, entries, referenceDate)
    : null;

  const tab = (id: SupervisorTab, label: string) => ({
    id,
    label,
    active: activeTab === id,
    onClick: () => setActiveTab(id),
  });

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0D1117] pb-24 md:pb-12">
      <DashboardHeader
        navAriaLabel="أقسام لوحة المشرف"
        navItems={[
          tab('ranking', 'ترتيب الطلاب'),
          tab('missing', `لم يسجلوا (${missingStudents.length})`),
          tab('inquiry', 'الاستعلام والجدول'),
          tab('targets', 'الأهداف'),
        ]}
        onLogout={logout}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6">
        <FirestoreRulesBanner />
        <ToastBanner message={toastMessage} onClose={hideToast} />

        <SupervisorKpiStrip
          supervisor={supervisor}
          todayISO={todayISO}
          referenceDate={referenceDate}
          recentDates={getLastNDates(7, todayISO)}
          totalStudents={students.length}
          submittedCount={studentRows.length - missingStudents.length}
          missingCount={missingStudents.length}
          totalCirclePages={totalCirclePages}
          onChangeReferenceDate={setReferenceDate}
          onOpenMissingTab={() => setActiveTab('missing')}
        />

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
            inquiryDates={getLastNDates(historyRange, todayISO)}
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

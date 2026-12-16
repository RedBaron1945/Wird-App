/**
 * المنسق الرئيسي للوحة مشرف الحلقة (RTL، الهاتف أولاً):
 * يوحّد منطق أيام التسجيل (الأحد–الأربعاء، إغلاق الخميس 4:00 م بتوقيت الرياض) عبر getDayStatus،
 * ويحمّل الفترات الأقدم تلقائيًا دون بطاقة نطاق يدوية، ويدير التذكير واستثناءات التسجيل المتأخر وتراجع الأهداف.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { useWird } from '../../context/WirdContext';
import { useNotifications } from '../../hooks/useNotifications';
import { StudentProfile, StudentTarget, SupervisorProfile } from '../../types';
import { getLastCircleTarget, saveLastCircleTarget } from '../../utils/circleTargetMemory';
import {
  getDayStatus,
  getNextSundayISO,
  getWeekAllowedDates,
  getWeekClosingSummary,
  shiftDateISO,
} from '../../utils/wirdDeadline';
import { formatArabicDateFull, formatArabicStudents, getLastNDates } from '../../utils/wirdFormat';
import {
  buildRankedRows,
  buildSupervisorStudentRows,
  computeWeeklyCommitmentPercent,
  SortMetric,
  sumCirclePeriodBreakdown,
  SupervisorPeriod,
} from '../../utils/supervisorStats';
import { AppFooter } from '../common/AppFooter';
import { DashboardHeader } from '../common/DashboardHeader';
import { FirestoreRulesBanner } from '../common/FirestoreRulesBanner';
import { ToastBanner } from '../common/ToastBanner';
import { SupervisorInquiryTab } from './SupervisorInquiryTab';
import { SupervisorKpiStrip } from './SupervisorKpiStrip';
import { SupervisorMissingTab } from './SupervisorMissingTab';
import { SupervisorMobileNav, SupervisorTab } from './SupervisorMobileNav';
import { SupervisorRankingTab } from './SupervisorRankingTab';
import { InquiryRange } from './SupervisorStudentSchedule';
import { SupervisorTargetsTab } from './SupervisorTargetsTab';
import { TargetEditScope, TargetModal } from './TargetModal';

interface TargetUndoSnapshot {
  message: string;
  showUndo: boolean;
  previousStates: {
    studentId: string;
    target: StudentTarget;
    pendingTarget?: StudentTarget;
    pendingTargetEffectiveDate?: string;
  }[];
  previousCircleMemory?: StudentTarget;
}

// لوحة المشرف: تجمع الإحصائيات والتبويبات الأربعة وتدير اليوم المختار
export function SupervisorDashboard({ supervisor }: { supervisor: SupervisorProfile }) {
  const {
    logout,
    students,
    entries,
    deadlineSettings,
    hasLateException,
    loadedSinceDate,
    loadOlderEntries,
    updateStudentTarget,
    getEntryForDate,
  } = useWird();
  const { sendNotification } = useNotifications();

  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const now = useMemo(() => new Date(nowTick), [nowTick]);
  const weekSummary = useMemo(
    () => getWeekClosingSummary(now, deadlineSettings),
    [now, deadlineSettings],
  );

  const supervisorCircle = (supervisor.circle || '').trim();
  const visibleStudents = useMemo(() => {
    return students.filter((student) => {
      if (student.disabled) return false;
      if (supervisorCircle && student.circle.trim() !== supervisorCircle) {
        return false;
      }
      return true;
    });
  }, [students, supervisorCircle]);

  const [activeTab, setActiveTab] = useState<SupervisorTab>('ranking');
  // يفتح افتراضياً على آخر يوم تسجيل: اليوم في الأحد–الأربعاء، والأربعاء في الخميس–السبت
  const [referenceDate, setReferenceDate] = useState<string>(
    () => weekSummary.defaultReferenceDateISO,
  );
  const [period, setPeriod] = useState<SupervisorPeriod>('week');
  const [sortMetric, setSortMetric] = useState<SortMetric>('total');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(visibleStudents[0]?.id ?? '');
  const [mobileShowDetail, setMobileShowDetail] = useState<boolean>(false);
  const [historyRange, setHistoryRange] = useState<InquiryRange>('week');
  const [targetEditScope, setTargetEditScope] = useState<TargetEditScope | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<TargetUndoSnapshot | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 4500);
  }, []);

  // تحميل تلقائي للفترات الأقدم عند اختيار تاريخ أقدم أو نطاق 30 يوماً أو «الكل»
  // إذا اختار المشرف تاريخًا أقدم من البيانات المحمّلة نحمّل السجلات الأقدم تلقائيًا
  useEffect(() => {
    if (referenceDate < loadedSinceDate) {
      void loadOlderEntries(referenceDate);
    }
  }, [referenceDate, loadedSinceDate, loadOlderEntries]);

  useEffect(() => {
    if (period === 'all') {
      const target90DaysAgo = shiftDateISO(weekSummary.todayISO, -90);
      if (target90DaysAgo < loadedSinceDate) {
        void loadOlderEntries(target90DaysAgo);
      }
    }
  }, [period, weekSummary.todayISO, loadedSinceDate, loadOlderEntries]);

  useEffect(() => {
    if (activeTab !== 'inquiry') return;
    const daysNeeded = historyRange === '30' ? 30 : historyRange === '14' ? 14 : 7;
    const earliestNeeded = shiftDateISO(weekSummary.todayISO, -daysNeeded);
    if (earliestNeeded < loadedSinceDate) {
      void loadOlderEntries(earliestNeeded);
    }
  }, [activeTab, historyRange, weekSummary.todayISO, loadedSinceDate, loadOlderEntries]);

  const referenceDayStatus = useMemo(
    () =>
      getDayStatus(referenceDate, now, {
        cutoffDayOfWeek: deadlineSettings.cutoffDayOfWeek ?? 4,
        cutoffTime: deadlineSettings.cutoffTime || '16:00',
        timeZone: deadlineSettings.timeZone || 'Asia/Riyadh',
      }),
    [referenceDate, now, deadlineSettings],
  );

  const studentRows = useMemo(
    () =>
      buildSupervisorStudentRows({
        students: visibleStudents,
        entries,
        referenceDate,
        todayISO: weekSummary.todayISO,
        requiredDatesSoFar: weekSummary.requiredDatesSoFar,
        now,
        deadlineSettings,
        hasLateException,
      }),
    [
      visibleStudents,
      entries,
      referenceDate,
      weekSummary.todayISO,
      weekSummary.requiredDatesSoFar,
      now,
      deadlineSettings,
      hasLateException,
    ],
  );

  const {
    ranked: rankedStudents,
    loggedInPeriodCount,
    hasDifferentiation,
  } = useMemo(
    () => buildRankedRows(studentRows, period, sortMetric),
    [studentRows, period, sortMetric],
  );

  // في يوم الراحة لا يُحسب أحد مقصراً عن «اليوم»
  const missingTodayStudents = useMemo(() => {
    if (referenceDayStatus === 'rest') return [];
    return studentRows.filter((row) => row.selectedDayStatus !== 'registered');
  }, [studentRows, referenceDayStatus]);

  // غير المكتملين أسبوعياً (أقل من الأيام المطلوبة أو أقل من 4 أيام بعد الإغلاق)
  const nonCompliantWeekStudents = useMemo(() => {
    const requiredTarget = weekSummary.isCurrentWeekClosed
      ? 4
      : Math.max(1, weekSummary.requiredDatesSoFar.length);
    return studentRows.filter((row) => row.weekMetrics.loggedDays < requiredTarget);
  }, [studentRows, weekSummary.isCurrentWeekClosed, weekSummary.requiredDatesSoFar.length]);

  const missingTabCount = weekSummary.isCurrentWeekClosed
    ? nonCompliantWeekStudents.length
    : referenceDayStatus === 'rest'
      ? nonCompliantWeekStudents.length
      : missingTodayStudents.length;

  const submittedTodayCount =
    referenceDayStatus === 'rest' ? 0 : studentRows.length - missingTodayStudents.length;

  const weekActiveStudentsCount = useMemo(
    () => studentRows.filter((row) => row.weekMetrics.loggedDays > 0).length,
    [studentRows],
  );

  const weeklyCommitmentPercent = useMemo(
    () => computeWeeklyCommitmentPercent(studentRows, weekSummary.requiredDatesSoFar.length),
    [studentRows, weekSummary.requiredDatesSoFar.length],
  );

  const circlePagesBreakdown = useMemo(
    () => sumCirclePeriodBreakdown(studentRows, period),
    [studentRows, period],
  );

  const filteredInquiryStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = [...studentRows].sort((a, b) =>
      a.student.name.localeCompare(b.student.name, 'ar'),
    );
    if (!q) return base;
    return base.filter((row) => row.student.name.toLowerCase().includes(q));
  }, [studentRows, searchQuery]);

  const inspectedRow = useMemo(
    () => studentRows.find((row) => row.student.id === selectedStudentId) ?? studentRows[0],
    [studentRows, selectedStudentId],
  );

  const inquiryDates = useMemo(() => {
    if (historyRange === 'week') {
      // أيام التسجيل في الأسبوع الحالي حتى اليوم (الأحد–الأربعاء)، بترتيب الأحدث أولاً
      return [...getWeekAllowedDates(weekSummary.currentWeekSundayISO)]
        .filter((d) => d <= weekSummary.todayISO)
        .reverse();
    }
    const count = historyRange === '30' ? 30 : 14;
    return getLastNDates(count, weekSummary.todayISO);
  }, [historyRange, weekSummary.currentWeekSundayISO, weekSummary.todayISO]);

  const openStudentSchedule = useCallback((studentId: string) => {
    setSelectedStudentId(studentId);
    setMobileShowDetail(true);
    setActiveTab('inquiry');
  }, []);

  const handleSelectTab = useCallback((tab: SupervisorTab) => {
    setActiveTab(tab);
    if (tab === 'inquiry') {
      setMobileShowDetail(false);
    }
  }, []);

  const handleSendInAppReminder = useCallback(
    async (targetStudents: StudentProfile[]) => {
      if (targetStudents.length === 0) return;
      const dateText =
        referenceDayStatus === 'rest' ? 'أيام الأسبوع' : formatArabicDateFull(referenceDate);
      try {
        await Promise.all(
          targetStudents.map((s) =>
            sendNotification({
              recipientId: s.id,
              title: 'تذكير بالورد القرآني',
              body: `حيّاك الله يا ${s.name}، نذكّرك بتسجيل وردك القرآني (${dateText}) قبل إغلاق الأسبوع.`,
            }),
          ),
        );
        showToast(`تم إرسال التذكير إلى ${formatArabicStudents(targetStudents.length, 'gen')} ✓`);
      } catch {
        showToast('تعذر إرسال التذكير الآن، يرجى المحاولة مجدداً.');
      }
    },
    [referenceDate, referenceDayStatus, sendNotification, showToast],
  );

  const handleSaveTargets = useCallback(
    (targetStudentIds: string[], newTarget: StudentTarget, isAll = false) => {
      if (targetStudentIds.length === 0) return;

      const nextSundayISO = getNextSundayISO(weekSummary.todayISO);
      const circleName = supervisor.circle || visibleStudents[0]?.circle || '';
      const previousCircleMemory = getLastCircleTarget(circleName);

      const previousStates = targetStudentIds
        .map((id) => {
          const found = visibleStudents.find((s) => s.id === id);
          if (!found) return null;
          return {
            studentId: id,
            target: { ...found.target },
            pendingTarget: found.pendingTarget ? { ...found.pendingTarget } : undefined,
            pendingTargetEffectiveDate: found.pendingTargetEffectiveDate,
          };
        })
        .filter(Boolean) as TargetUndoSnapshot['previousStates'];

      saveLastCircleTarget(circleName, newTarget);

      for (const id of targetStudentIds) {
        void updateStudentTarget(id, newTarget, {
          effectiveDate: nextSundayISO,
        });
      }

      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      setUndoSnapshot({
        message: `سيُطبَّق على ${formatArabicStudents(targetStudentIds.length)} ابتداءً من الأحد القادم`,
        showUndo: isAll,
        previousStates,
        previousCircleMemory,
      });
      undoTimerRef.current = window.setTimeout(() => {
        setUndoSnapshot(null);
      }, 9000);
    },
    [visibleStudents, supervisor.circle, weekSummary.todayISO, updateStudentTarget],
  );

  const handleUndoTargets = useCallback(() => {
    if (!undoSnapshot) return;
    const circleName = supervisor.circle || visibleStudents[0]?.circle || '';
    if (undoSnapshot.previousCircleMemory) {
      saveLastCircleTarget(circleName, undoSnapshot.previousCircleMemory);
    }
    for (const item of undoSnapshot.previousStates) {
      if (item.pendingTarget && item.pendingTargetEffectiveDate) {
        void updateStudentTarget(item.studentId, item.pendingTarget, {
          effectiveDate: item.pendingTargetEffectiveDate,
        });
      } else {
        void updateStudentTarget(item.studentId, item.target, {
          clearPending: true,
        });
      }
    }
    setUndoSnapshot(null);
    showToast('تم التراجع عن تعديل الأهداف ✓');
  }, [undoSnapshot, supervisor.circle, visibleStudents, updateStudentTarget, showToast]);

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0D1117] pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-12">
      <DashboardHeader
        navAriaLabel="أقسام لوحة المشرف"
        navItems={[
          {
            id: 'ranking',
            label: 'الترتيب',
            active: activeTab === 'ranking',
            onClick: () => handleSelectTab('ranking'),
          },
          {
            id: 'missing',
            label: missingTabCount > 0 ? `لم يسجلوا (${missingTabCount})` : 'لم يسجلوا',
            active: activeTab === 'missing',
            onClick: () => handleSelectTab('missing'),
          },
          {
            id: 'inquiry',
            label: 'الطالب',
            active: activeTab === 'inquiry',
            onClick: () => handleSelectTab('inquiry'),
          },
          {
            id: 'targets',
            label: 'الأهداف',
            active: activeTab === 'targets',
            onClick: () => handleSelectTab('targets'),
          },
        ]}
        onLogout={logout}
        notificationRecipients={visibleStudents}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-5">
        <FirestoreRulesBanner />
        <ToastBanner message={toastMsg} onClose={() => setToastMsg(null)} />

        {undoSnapshot && (
          <div
            role="status"
            className="px-4 py-3 rounded-2xl bg-[#0D1117] text-white text-xs sm:text-sm flex items-center justify-between gap-3 shadow-md"
          >
            <span className="font-medium">{undoSnapshot.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {undoSnapshot.showUndo && (
                <button
                  type="button"
                  onClick={handleUndoTargets}
                  className="min-h-[34px] px-3 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>تراجع</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setUndoSnapshot(null)}
                aria-label="إغلاق الإشعار"
                className="w-8 h-8 rounded-lg text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        <SupervisorKpiStrip
          supervisor={supervisor}
          showCards={activeTab === 'ranking'}
          referenceDate={referenceDate}
          referenceDayStatus={referenceDayStatus}
          weekSummary={weekSummary}
          period={period}
          totalStudents={visibleStudents.length}
          submittedTodayCount={submittedTodayCount}
          missingTodayCount={missingTodayStudents.length}
          weekActiveStudentsCount={weekActiveStudentsCount}
          weeklyCommitmentPercent={weeklyCommitmentPercent}
          circlePagesBreakdown={circlePagesBreakdown}
          onChangeReferenceDate={setReferenceDate}
          onOpenMissingTab={() => handleSelectTab('missing')}
        />

        {activeTab === 'ranking' && (
          <SupervisorRankingTab
            rankedStudents={rankedStudents}
            loggedInPeriodCount={loggedInPeriodCount}
            hasDifferentiation={hasDifferentiation}
            period={period}
            sortMetric={sortMetric}
            onChangePeriod={setPeriod}
            onChangeSortMetric={setSortMetric}
            onOpenSchedule={openStudentSchedule}
            onEditTarget={(student) => setTargetEditScope({ mode: 'single', student })}
          />
        )}

        {activeTab === 'missing' && (
          <SupervisorMissingTab
            missingStudents={missingTodayStudents}
            nonCompliantWeekStudents={nonCompliantWeekStudents}
            referenceDate={referenceDate}
            referenceDayStatus={referenceDayStatus}
            weekSummary={weekSummary}
            onOpenSchedule={openStudentSchedule}
            onSendInAppReminder={handleSendInAppReminder}
          />
        )}

        {activeTab === 'inquiry' && (
          <SupervisorInquiryTab
            searchQuery={searchQuery}
            filteredInquiryStudents={filteredInquiryStudents}
            inspectedRow={inspectedRow}
            inquiryDates={inquiryDates}
            historyRange={historyRange}
            mobileShowDetail={mobileShowDetail}
            weekSummary={weekSummary}
            now={now}
            deadlineSettings={deadlineSettings}
            hasLateException={hasLateException}
            getEntryForDate={getEntryForDate}
            onChangeSearchQuery={setSearchQuery}
            onSelectStudent={(id) => {
              setSelectedStudentId(id);
              setMobileShowDetail(true);
            }}
            onBackToMobileList={() => setMobileShowDetail(false)}
            onChangeHistoryRange={setHistoryRange}
            onEditTarget={(student) => setTargetEditScope({ mode: 'single', student })}
          />
        )}

        {activeTab === 'targets' && (
          <SupervisorTargetsTab
            studentRows={studentRows}
            onEditSingleTarget={(student) => setTargetEditScope({ mode: 'single', student })}
            onEditSelectedTargets={(selected) =>
              setTargetEditScope({
                mode: 'selected',
                students: selected,
                initialTarget: getLastCircleTarget(supervisor.circle || selected[0]?.circle),
              })
            }
            onEditAllTargets={() =>
              setTargetEditScope({
                mode: 'all',
                students: visibleStudents,
                initialTarget: getLastCircleTarget(supervisor.circle || visibleStudents[0]?.circle),
              })
            }
          />
        )}
      </main>

      <AppFooter className="mt-4" />

      <SupervisorMobileNav
        activeTab={activeTab}
        missingCount={missingTabCount}
        onSelectTab={handleSelectTab}
      />

      <TargetModal
        scope={targetEditScope}
        onClose={() => setTargetEditScope(null)}
        onSave={handleSaveTargets}
      />
    </div>
  );
}

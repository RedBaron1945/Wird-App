/**
 * المنسق الرئيسي للوحة مشرف الحلقة (RTL، الهاتف أولاً):
 * يوحّد منطق أيام التسجيل (الأحد–الأربعاء، إغلاق الخميس 4:00 م بتوقيت الرياض) عبر getDayStatus،
 * ويحمّل الفترات الأقدم تلقائيًا دون بطاقة نطاق يدوية، ويدير التذكير واستثناءات التسجيل المتأخر وتراجع الأهداف.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, RotateCcw, User, Users, X } from 'lucide-react';
import { useWird } from '../../context/WirdContext';
import { SUPERVISOR_UID } from '../../data/linkedAccounts';
import { normalizeArabicPersonName, TAKWEEN_SUB_SUPERVISOR_NAMES } from '../../data/subSupervisors';
import { useNotifications } from '../../hooks/useNotifications';
import { StudentTarget, SupervisorProfile } from '../../types';
import { getLastCircleTarget, saveLastCircleTarget } from '../../utils/circleTargetMemory';
import {
  getDayStatus,
  getWeekAllowedDates,
  getWeekClosingSummary,
  getWeekSundayISO,
  shiftDateISO,
} from '../../utils/wirdDeadline';
import {
  formatArabicStudents,
  formatArabicWeekRange,
  getArabicDayName,
  getLastNDates,
} from '../../utils/wirdFormat';
import {
  buildRankedRows,
  buildSupervisorStudentRows,
  SortMetric,
  sumCirclePeriodBreakdown,
  SupervisorPeriod,
  SupervisorStudentRow,
} from '../../utils/supervisorStats';
import { buildWeeklySummaryReport } from '../../utils/weeklySummaryReport';
import { formatPushDeliveryMessage } from '../../services/webPush';
import { AppFooter } from '../common/AppFooter';
import { DashboardHeader, HeaderCopyStatus } from '../common/DashboardHeader';
import { FirestoreRulesBanner } from '../common/FirestoreRulesBanner';
import { ToastBanner } from '../common/ToastBanner';
import { SupervisorInquiryTab, UNASSIGNED_SUB_SUPERVISOR_FILTER } from './SupervisorInquiryTab';
import { SupervisorKpiStrip } from './SupervisorKpiStrip';
import { SupervisorMissingTab } from './SupervisorMissingTab';
import { MissingBadgeSeverity, SupervisorMobileNav, SupervisorTab } from './SupervisorMobileNav';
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
    updateStudentSubSupervisor,
    getEntryForDate,
  } = useWird();
  const { sendNotification } = useNotifications();
  const isGeneralSupervisor = supervisor.id === SUPERVISOR_UID;

  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const now = useMemo(() => new Date(nowTick), [nowTick]);
  const weekSummary = useMemo(
    () => getWeekClosingSummary(now, deadlineSettings),
    [now, deadlineSettings],
  );

  const isInFinalTenMinutes =
    !weekSummary.isCurrentWeekClosed &&
    weekSummary.secondsUntilCutoff > 0 &&
    weekSummary.secondsUntilCutoff <= 600;

  useEffect(() => {
    const intervalMs = isInFinalTenMinutes ? 1000 : 60000;
    const id = window.setInterval(() => setNowTick(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [isInFinalTenMinutes]);

  const availableCircles = useMemo(() => {
    const rawCircle = (supervisor.circle || '').trim();
    if (rawCircle) {
      const split = rawCircle
        .split(/[،,|]/)
        .map((c) => c.trim())
        .filter(Boolean);
      return Array.from(new Set(split));
    }
    const studentCircles = Array.from(
      new Set(
        students
          .filter((s) => !s.disabled)
          .map((s) => (s.circle || '').trim())
          .filter(Boolean),
      ),
    );
    return studentCircles;
  }, [supervisor.circle, students]);

  const [selectedCircle, setSelectedCircle] = useState<string>(() => availableCircles[0] ?? '');

  useEffect(() => {
    if (availableCircles.length === 0) {
      if (selectedCircle) setSelectedCircle('');
      return;
    }
    if (!availableCircles.includes(selectedCircle)) {
      setSelectedCircle(availableCircles[0]);
    }
  }, [availableCircles, selectedCircle]);

  const activeCircle = availableCircles.length > 0 ? selectedCircle || availableCircles[0] : '';

  const visibleStudents = useMemo(() => {
    return students.filter((student) => {
      if (student.disabled) return false;
      if (activeCircle && student.circle.trim() !== activeCircle) {
        return false;
      }
      return true;
    });
  }, [students, activeCircle]);

  const [activeTab, setActiveTab] = useState<SupervisorTab>('ranking');
  // يفتح افتراضياً على آخر يوم تسجيل: اليوم في الأحد–الأربعاء، والأربعاء في الخميس–السبت
  const [referenceDate, setReferenceDate] = useState<string>(
    () => weekSummary.defaultReferenceDateISO,
  );
  const [period, setPeriod] = useState<SupervisorPeriod>('week');
  const [sortMetric, setSortMetric] = useState<SortMetric>('total');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSubSupervisor, setSelectedSubSupervisor] = useState<string>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(visibleStudents[0]?.id ?? '');
  const [mobileShowDetail, setMobileShowDetail] = useState<boolean>(false);
  const [historyRange, setHistoryRange] = useState<InquiryRange>('week');
  const [targetEditScope, setTargetEditScope] = useState<TargetEditScope | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<TargetUndoSnapshot | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [copyStatus, setCopyStatus] = useState<HeaderCopyStatus>('idle');
  const [copyPickerOpen, setCopyPickerOpen] = useState(false);
  const [lastCopyScope, setLastCopyScope] = useState<string>('all');
  const [manualCopyReportText, setManualCopyReportText] = useState<string | null>(null);
  const manualCopyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const copyResetTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 110);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) {
        window.clearTimeout(copyResetTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3500);
  }, []);

  // تحميل تلقائي للفترات الأقدم عند التنقل لأسبوع سابق أو نطاق 30 يوماً أو «الكل»
  // إذا كان أحد الأسبوع المختار أقدم من البيانات المحمّلة نحمّل السجلات الأقدم تلقائيًا
  useEffect(() => {
    const selectedSunday = getWeekSundayISO(referenceDate);
    if (selectedSunday < loadedSinceDate) {
      void loadOlderEntries(selectedSunday);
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

  const selectedWeekSunday = getWeekSundayISO(referenceDate);
  const isSelectedWeekClosed =
    selectedWeekSunday < weekSummary.currentWeekSundayISO || weekSummary.isCurrentWeekClosed;

  const selectedWeekRequiredDates = useMemo(() => {
    if (selectedWeekSunday === weekSummary.currentWeekSundayISO) {
      return weekSummary.requiredDatesSoFar;
    }
    return getWeekAllowedDates(selectedWeekSunday).filter((d) => d <= weekSummary.todayISO);
  }, [
    selectedWeekSunday,
    weekSummary.currentWeekSundayISO,
    weekSummary.requiredDatesSoFar,
    weekSummary.todayISO,
  ]);

  // قائمة عامة للأسبوع: كل طالب لديه يوم واحد أو أكثر لم يُسجّل خلال الأسبوع
  const weeklyMissingStudents = useMemo(
    () => studentRows.filter((row) => row.weekMissingDates.length > 0),
    [studentRows],
  );

  const weeklyIncompleteCount = weeklyMissingStudents.length;
  const weekCompletedAllCount = Math.max(0, studentRows.length - weeklyIncompleteCount);

  const submittedTodayCount =
    referenceDayStatus === 'rest' ? 0 : studentRows.length - missingTodayStudents.length;

  const weekActiveStudentsCount = useMemo(
    () => studentRows.filter((row) => row.weekMetrics.loggedDays > 0).length,
    [studentRows],
  );

  const weekZeroStudentsCount = Math.max(0, studentRows.length - weekActiveStudentsCount);

  const overdueOver7DaysCount = useMemo(
    () =>
      weeklyMissingStudents.filter(
        (row) => row.daysSinceLastLog !== null && row.daysSinceLastLog > 7,
      ).length,
    [weeklyMissingStudents],
  );

  // شارة تبويب «لم يسجلوا» تظهر فقط حين يلزم إجراء: قرب إغلاق الأسبوع أو وجود منقطع > 7 أيام
  const missingBadge = useMemo<{
    count: number;
    severity: MissingBadgeSeverity;
  }>(() => {
    if (isSelectedWeekClosed || weeklyIncompleteCount === 0) {
      return { count: 0, severity: 'none' };
    }
    if (weekSummary.closingUrgency === 'critical') {
      return { count: weeklyIncompleteCount, severity: 'danger' };
    }
    if (weekSummary.closingUrgency === 'soon') {
      return { count: weeklyIncompleteCount, severity: 'warning' };
    }
    if (overdueOver7DaysCount > 0) {
      return { count: overdueOver7DaysCount, severity: 'danger' };
    }
    return { count: 0, severity: 'none' };
  }, [
    isSelectedWeekClosed,
    weeklyIncompleteCount,
    weekSummary.closingUrgency,
    overdueOver7DaysCount,
  ]);

  const circlePagesBreakdown = useMemo(
    () => sumCirclePeriodBreakdown(studentRows, period),
    [studentRows, period],
  );

  const { subSupervisorCounts, unassignedSubSupervisorCount } = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const name of TAKWEEN_SUB_SUPERVISOR_NAMES) {
      counts[name] = 0;
    }
    let unassigned = 0;
    for (const student of visibleStudents) {
      const assigned = (student.subSupervisor || '').trim();
      if (!assigned) {
        unassigned += 1;
      } else if (assigned in counts) {
        counts[assigned] += 1;
      }
    }
    return {
      subSupervisorCounts: counts,
      unassignedSubSupervisorCount: unassigned,
    };
  }, [visibleStudents]);

  const filteredInquiryStudents = useMemo(() => {
    const rawQ = searchQuery.trim().toLowerCase();
    const normQ = normalizeArabicPersonName(searchQuery);
    let base = [...studentRows].sort((a, b) => a.student.name.localeCompare(b.student.name, 'ar'));

    if (isGeneralSupervisor && selectedSubSupervisor !== 'all') {
      if (selectedSubSupervisor === UNASSIGNED_SUB_SUPERVISOR_FILTER) {
        base = base.filter((row) => !(row.student.subSupervisor || '').trim());
      } else {
        base = base.filter(
          (row) => (row.student.subSupervisor || '').trim() === selectedSubSupervisor,
        );
      }
    }

    if (!rawQ) return base;
    return base.filter(
      (row) =>
        row.student.name.toLowerCase().includes(rawQ) ||
        normalizeArabicPersonName(row.student.name).includes(normQ),
    );
  }, [studentRows, searchQuery, isGeneralSupervisor, selectedSubSupervisor]);

  const inspectedRow = useMemo(() => {
    if (activeTab === 'inquiry' && isGeneralSupervisor && selectedSubSupervisor !== 'all') {
      return (
        filteredInquiryStudents.find((row) => row.student.id === selectedStudentId) ??
        filteredInquiryStudents[0]
      );
    }
    return studentRows.find((row) => row.student.id === selectedStudentId) ?? studentRows[0];
  }, [
    activeTab,
    isGeneralSupervisor,
    selectedSubSupervisor,
    filteredInquiryStudents,
    studentRows,
    selectedStudentId,
  ]);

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

  const openStudentSchedule = useCallback(
    (studentId: string) => {
      if (isGeneralSupervisor) {
        setSelectedSubSupervisor('all');
      }
      setSelectedStudentId(studentId);
      setMobileShowDetail(true);
      setActiveTab('inquiry');
    },
    [isGeneralSupervisor],
  );

  const handleChangeStudentSubSupervisor = useCallback(
    async (studentId: string, subSupervisor: string) => {
      const targetStudent = visibleStudents.find((s) => s.id === studentId);
      const ok = await updateStudentSubSupervisor(studentId, subSupervisor);
      if (!ok) {
        showToast('تعذر حفظ ربط الطالب بالمشرف، يرجى المحاولة مجدداً.');
        return;
      }
      const studentName = targetStudent?.name ?? 'الطالب';
      const trimmed = subSupervisor.trim();
      if (trimmed) {
        showToast(`تم ربط ${studentName} بالمشرف ${trimmed} ✓`);
      } else {
        showToast(`تم فك ربط ${studentName} عن المشرف ✓`);
      }
    },
    [visibleStudents, updateStudentSubSupervisor, showToast],
  );

  const handleSelectTab = useCallback((tab: SupervisorTab) => {
    setActiveTab(tab);
    if (tab === 'inquiry') {
      setMobileShowDetail(false);
    }
  }, []);

  const buildScopedSummaryReport = useCallback(
    (scope: string): { text: string; count: number; label: string } => {
      if (scope === 'all') {
        return {
          text: buildWeeklySummaryReport({
            students: visibleStudents,
            entries,
            weekSundayISO: selectedWeekSunday,
            groupBySubSupervisor: isGeneralSupervisor,
            subSupervisorOrder: isGeneralSupervisor ? TAKWEEN_SUB_SUPERVISOR_NAMES : undefined,
          }),
          count: visibleStudents.length,
          label: 'الجميع',
        };
      }

      if (scope === UNASSIGNED_SUB_SUPERVISOR_FILTER) {
        const filtered = visibleStudents.filter((s) => !(s.subSupervisor || '').trim());
        return {
          text: buildWeeklySummaryReport({
            students: filtered,
            entries,
            weekSundayISO: selectedWeekSunday,
            sectionTitle: 'غير مرتبطين بمشرف',
          }),
          count: filtered.length,
          label: 'غير المرتبطين بمشرف',
        };
      }

      const filtered = visibleStudents.filter((s) => (s.subSupervisor || '').trim() === scope);
      return {
        text: buildWeeklySummaryReport({
          students: filtered,
          entries,
          weekSundayISO: selectedWeekSunday,
          sectionTitle: `المشرف: ${scope}`,
        }),
        count: filtered.length,
        label: scope,
      };
    },
    [visibleStudents, entries, selectedWeekSunday, isGeneralSupervisor],
  );

  const handleOpenManualSummary = useCallback(() => {
    const { text, count } = buildScopedSummaryReport(lastCopyScope);
    if (count === 0 || !text) {
      showToast('لا يوجد طلاب لعرض ملخص الأسبوع.');
      return;
    }
    setManualCopyReportText(text);
  }, [buildScopedSummaryReport, lastCopyScope, showToast]);

  const handleCopyWeeklySummary = useCallback(
    async (scope: string = 'all'): Promise<boolean> => {
      if (copyResetTimerRef.current) {
        window.clearTimeout(copyResetTimerRef.current);
        copyResetTimerRef.current = null;
      }

      setLastCopyScope(scope);
      const { text: reportText, count, label } = buildScopedSummaryReport(scope);

      if (count === 0 || !reportText) {
        showToast('لا يوجد طلاب لنسخ ملخص الأسبوع.');
        return false;
      }

      const weekRange = formatArabicWeekRange(
        selectedWeekSunday,
        shiftDateISO(selectedWeekSunday, 3),
      );

      const markCopied = () => {
        setCopyStatus('copied');
        const toastLabel =
          scope === 'all'
            ? `تم نسخ ملخص الأسبوع للجميع (${weekRange})`
            : `تم نسخ ملخص الأسبوع — ${label} (${weekRange})`;
        showToast(toastLabel);
        copyResetTimerRef.current = window.setTimeout(() => {
          setCopyStatus('idle');
        }, 2000);
      };

      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(reportText);
        } else {
          throw new Error('clipboard-unavailable');
        }
        markCopied();
        return true;
      } catch {
        try {
          const textarea = document.createElement('textarea');
          textarea.value = reportText;
          textarea.setAttribute('readonly', '');
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          textarea.style.pointerEvents = 'none';
          document.body.appendChild(textarea);
          textarea.focus();
          textarea.select();
          const copied = document.execCommand('copy');
          document.body.removeChild(textarea);
          if (!copied) throw new Error('execCommand-failed');
          markCopied();
          return true;
        } catch {
          setCopyStatus('failed');
          showToast('تعذّر النسخ تلقائياً — يمكنك فتح الملخص للتحديد اليدوي.');
          return false;
        }
      }
    },
    [buildScopedSummaryReport, selectedWeekSunday, showToast],
  );

  const handleTriggerCopyWeeklySummary = useCallback(() => {
    if (visibleStudents.length === 0) {
      showToast('لا يوجد طلاب لنسخ ملخص الأسبوع.');
      return;
    }
    if (isGeneralSupervisor) {
      setCopyPickerOpen(true);
      return;
    }
    void handleCopyWeeklySummary('all');
  }, [visibleStudents.length, isGeneralSupervisor, showToast, handleCopyWeeklySummary]);

  const handleSendInAppReminder = useCallback(
    async (targetRows: SupervisorStudentRow[]) => {
      if (targetRows.length === 0) return;

      const formatDaysForRow = (row: SupervisorStudentRow) => {
        const names = row.weekMissingDates.map((d) => getArabicDayName(d)).filter(Boolean);
        if (names.length === 0) return 'أيام هذا الأسبوع';
        if (names.length >= 4) return 'الأسبوع كاملًا';
        if (names.length === 1) return `يوم ${names[0]}`;
        return `الأيام: ${names.join('، ')}`;
      };

      try {
        const results = [];
        // إرسال على دفعات صغيرة لضمان وصول إشعارات الهاتف بثبات دون اختناق الشبكة
        const CHUNK_SIZE = 5;
        for (let i = 0; i < targetRows.length; i += CHUNK_SIZE) {
          const chunk = targetRows.slice(i, i + CHUNK_SIZE);
          const chunkResults = await Promise.all(
            chunk.map((row) =>
              sendNotification({
                recipientId: row.student.id,
                title: 'تذكير بالورد القرآني',
                body: `حيّاك الله يا ${row.student.name}، نذكّرك بتسجيل وردك القرآني (${formatDaysForRow(row)}) قبل إغلاق الأسبوع.`,
              }),
            ),
          );
          results.push(...chunkResults);
        }

        if (results.length === 1) {
          showToast(formatPushDeliveryMessage(results[0]));
          return;
        }

        const totalDevicesSent = results.reduce((sum, r) => sum + r.sent, 0);
        const studentsReached = results.filter((r) => r.ok && r.sent > 0).length;
        const studentsWithoutPush = results.filter((r) => r.ok && r.total === 0).length;
        const firstError = results.find((r) => !r.ok)?.error;

        if (totalDevicesSent > 0) {
          const suffix =
            studentsWithoutPush > 0
              ? ` · ${formatArabicStudents(studentsWithoutPush)} لم يفعّلوا إشعارات الهاتف بعد`
              : '';
          showToast(
            `تم إرسال التذكير إلى ${formatArabicStudents(targetRows.length, 'gen')} (وصل إشعار الهاتف إلى ${studentsReached} طالب / ${totalDevicesSent} جهاز${suffix}).`,
          );
        } else if (firstError) {
          showToast(
            `تم حفظ التذكير داخل المنصة لـ ${formatArabicStudents(targetRows.length, 'gen')}، لكن تعذر إرسال إشعار الهاتف (${firstError}).`,
          );
        } else {
          showToast(
            `تم حفظ التذكير داخل المنصة لـ ${formatArabicStudents(targetRows.length, 'gen')}، ولم يفعّل أي منهم إشعارات الهاتف بعد.`,
          );
        }
      } catch {
        showToast('تعذر إرسال التذكير الآن، يرجى المحاولة مجدداً.');
      }
    },
    [sendNotification, showToast],
  );

  const handleSaveTargets = useCallback(
    (targetStudentIds: string[], newTarget: StudentTarget, isAll = false) => {
      if (targetStudentIds.length === 0) return;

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

      // تطبيق الهدف الجديد فورًا في Firestore ليظهر تلقائيًا في واجهة الطالب ويتحدث التقييم مباشرةً
      for (const id of targetStudentIds) {
        void updateStudentTarget(id, newTarget, {
          clearPending: true,
        });
      }

      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      setUndoSnapshot({
        message: `تم تحديث هدف ${formatArabicStudents(targetStudentIds.length, 'gen')} وتحديث التقييم فورًا`,
        showUndo: true,
        previousStates,
        previousCircleMemory,
      });
      undoTimerRef.current = window.setTimeout(() => {
        setUndoSnapshot(null);
      }, 9000);
    },
    [visibleStudents, supervisor.circle, updateStudentTarget],
  );

  const handleUndoTargets = useCallback(() => {
    if (!undoSnapshot) return;
    const circleName = supervisor.circle || visibleStudents[0]?.circle || '';
    if (undoSnapshot.previousCircleMemory) {
      saveLastCircleTarget(circleName, undoSnapshot.previousCircleMemory);
    }
    for (const item of undoSnapshot.previousStates) {
      void updateStudentTarget(item.studentId, item.target, {
        clearPending: true,
      });
    }
    setUndoSnapshot(null);
    showToast('تم التراجع عن تعديل الأهداف ✓');
  }, [undoSnapshot, supervisor.circle, visibleStudents, updateStudentTarget, showToast]);

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0D1117] pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-12">
      <DashboardHeader
        navAriaLabel="أقسام لوحة المشرف"
        compactScrollTitle={supervisor.name}
        collapsedCopyAction={{
          status: copyStatus,
          label: 'نسخ ملخص الأسبوع',
          onClick: () => {
            if (copyStatus === 'failed') {
              handleOpenManualSummary();
            } else {
              handleTriggerCopyWeeklySummary();
            }
          },
        }}
        isScrolled={isScrolled}
        navItems={[
          {
            id: 'ranking',
            label: 'الترتيب',
            active: activeTab === 'ranking',
            onClick: () => handleSelectTab('ranking'),
          },
          {
            id: 'missing',
            label: 'لم يسجلوا',
            active: activeTab === 'missing',
            badgeCount: missingBadge.severity !== 'none' ? missingBadge.count : undefined,
            badgeSeverity: missingBadge.severity !== 'none' ? missingBadge.severity : undefined,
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

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-3.5 sm:pt-5 space-y-4 sm:space-y-5">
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
          activeCircle={activeCircle}
          availableCircles={availableCircles}
          onChangeCircle={availableCircles.length > 1 ? setSelectedCircle : undefined}
          copyStatus={copyStatus}
          onCopyWeeklySummary={handleTriggerCopyWeeklySummary}
          onOpenManualSummary={handleOpenManualSummary}
          showDateAndBar={activeTab === 'ranking' || activeTab === 'missing'}
          showCards={activeTab === 'ranking'}
          navigationMode={activeTab === 'missing' ? 'week' : 'day'}
          referenceDate={referenceDate}
          referenceDayStatus={referenceDayStatus}
          weekSummary={weekSummary}
          isSelectedWeekClosed={isSelectedWeekClosed}
          period={period}
          totalStudents={visibleStudents.length}
          submittedTodayCount={submittedTodayCount}
          missingTodayCount={missingTodayStudents.length}
          weekActiveStudentsCount={weekActiveStudentsCount}
          weekZeroStudentsCount={weekZeroStudentsCount}
          weekCompletedAllCount={weekCompletedAllCount}
          weeklyIncompleteCount={weeklyIncompleteCount}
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
          />
        )}

        {activeTab === 'missing' && (
          <SupervisorMissingTab
            weeklyMissingStudents={weeklyMissingStudents}
            weekRequiredDates={selectedWeekRequiredDates}
            weekSummary={weekSummary}
            isWeekClosed={isSelectedWeekClosed}
            onOpenSchedule={openStudentSchedule}
            onSendReminder={handleSendInAppReminder}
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
            subSupervisors={isGeneralSupervisor ? TAKWEEN_SUB_SUPERVISOR_NAMES : undefined}
            selectedSubSupervisor={isGeneralSupervisor ? selectedSubSupervisor : 'all'}
            totalStudentsCount={visibleStudents.length}
            subSupervisorCounts={isGeneralSupervisor ? subSupervisorCounts : undefined}
            unassignedCount={isGeneralSupervisor ? unassignedSubSupervisorCount : 0}
            onChangeSubSupervisor={isGeneralSupervisor ? setSelectedSubSupervisor : undefined}
            onChangeStudentSubSupervisor={
              isGeneralSupervisor ? handleChangeStudentSubSupervisor : undefined
            }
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
        missingBadgeCount={missingBadge.count}
        missingBadgeSeverity={missingBadge.severity}
        onSelectTab={handleSelectTab}
      />

      <TargetModal
        scope={targetEditScope}
        onClose={() => setTargetEditScope(null)}
        onSave={handleSaveTargets}
      />

      {/* نافذة اختيار نطاق نسخ ملخص الأسبوع (الكل مرتّباً حسب المشرف أو مشرف محدد) */}
      {copyPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="copy-scope-picker-title"
          onClick={() => setCopyPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[86dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl border border-neutral-200 overflow-hidden"
          >
            <div className="sm:hidden flex justify-center pt-3 pb-1">
              <div className="w-10 h-1.5 rounded-full bg-neutral-300" />
            </div>

            <div className="px-5 pt-3 sm:pt-4 pb-3.5 border-b border-neutral-200 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="copy-scope-picker-title"
                  className="font-display text-base font-bold text-[#0D1117]"
                >
                  نسخ ملخص الأسبوع
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                  {formatArabicWeekRange(selectedWeekSunday, shiftDateISO(selectedWeekSunday, 3))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCopyPickerOpen(false)}
                aria-label="إغلاق"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] cursor-pointer shrink-0"
              >
                <X size={19} />
              </button>
            </div>

            <div className="p-3 sm:p-4 space-y-1.5 overflow-y-auto pb-safe">
              {/* خيار الكل (مرتّب حسب المشرف) */}
              <button
                type="button"
                onClick={() => {
                  setCopyPickerOpen(false);
                  void handleCopyWeeklySummary('all');
                }}
                className="w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl bg-[#FFF3EC] hover:bg-[#FFE8DA] border border-[#E65300]/20 text-right flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#E65300] text-white flex items-center justify-center shrink-0">
                    <Users size={16} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#0D1117]">الكل</div>
                    <div className="text-[11px] text-neutral-600">مرتّب حسب المشرف</div>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#E65300] tabular-nums whitespace-nowrap shrink-0">
                  {formatArabicStudents(visibleStudents.length)}
                </span>
              </button>

              <div className="pt-2 pb-1 px-1 text-[11px] font-semibold text-neutral-400">
                أو اختر مشرفاً محدداً
              </div>

              {TAKWEEN_SUB_SUPERVISOR_NAMES.map((supName) => {
                const count = subSupervisorCounts[supName] ?? 0;
                return (
                  <button
                    key={supName}
                    type="button"
                    disabled={count === 0}
                    onClick={() => {
                      setCopyPickerOpen(false);
                      void handleCopyWeeklySummary(supName);
                    }}
                    className="w-full min-h-[48px] px-3.5 py-2 rounded-2xl bg-white hover:bg-[#F7F8FA] disabled:opacity-45 border border-neutral-200/80 text-right flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#F7F8FA] text-neutral-600 flex items-center justify-center shrink-0">
                        <User size={15} />
                      </span>
                      <span className="text-sm font-semibold text-[#0D1117] truncate">
                        <bdi>{supName}</bdi>
                      </span>
                    </div>
                    <span className="text-xs font-medium text-neutral-500 tabular-nums whitespace-nowrap shrink-0">
                      {formatArabicStudents(count)}
                    </span>
                  </button>
                );
              })}

              {unassignedSubSupervisorCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCopyPickerOpen(false);
                    void handleCopyWeeklySummary(UNASSIGNED_SUB_SUPERVISOR_FILTER);
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2 rounded-2xl bg-white hover:bg-[#F7F8FA] border border-neutral-200/80 text-right flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-[#F7F8FA] text-neutral-500 flex items-center justify-center shrink-0">
                      <User size={15} />
                    </span>
                    <span className="text-sm font-semibold text-neutral-700 truncate">
                      غير مرتبطين بمشرف
                    </span>
                  </div>
                  <span className="text-xs font-medium text-neutral-500 tabular-nums whitespace-nowrap shrink-0">
                    {formatArabicStudents(unassignedSubSupervisorCount)}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* نافذة النسخ اليدوي عند تعذّر الوصول إلى الحافظة */}
      {manualCopyReportText !== null && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manual-summary-title"
          onClick={() => setManualCopyReportText(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl border border-neutral-200 overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="manual-summary-title"
                  className="font-display text-base font-bold text-[#0D1117]"
                >
                  ملخص الأسبوع للتحديد اليدوي
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">حدّد النص أدناه ثم انسخه يدوياً</p>
              </div>
              <button
                type="button"
                onClick={() => setManualCopyReportText(null)}
                aria-label="إغلاق"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] cursor-pointer shrink-0"
              >
                <X size={19} />
              </button>
            </div>

            <div className="p-4 sm:p-5 flex-1 overflow-y-auto">
              <textarea
                ref={manualCopyTextareaRef}
                readOnly
                value={manualCopyReportText}
                onFocus={(e) => e.currentTarget.select()}
                rows={12}
                className="w-full p-3.5 rounded-2xl bg-[#F7F8FA] border border-neutral-200 text-xs sm:text-sm text-[#0D1117] leading-relaxed font-sans resize-none focus:outline-none focus:border-[#E65300]"
              />
            </div>

            <div className="px-4 sm:px-5 py-3.5 border-t border-neutral-200 flex items-center gap-2 pb-safe">
              <button
                type="button"
                onClick={() => {
                  const el = manualCopyTextareaRef.current;
                  if (el) {
                    el.focus();
                    el.select();
                    el.setSelectionRange(0, el.value.length);
                  }
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Copy size={15} />
                <span>تحديد النص بالكامل</span>
              </button>
              <button
                type="button"
                onClick={() => setManualCopyReportText(null)}
                className="min-h-[44px] px-4 rounded-xl bg-white border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

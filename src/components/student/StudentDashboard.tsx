/**
 * المنسق الرئيسي للوحة الطالب؛ يركّب شريط التنقل والمكونات الفرعية ويدير حالة العرض والتبويبات.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useWird } from '../../context/WirdContext';
import { StudentProfile, VerseSelection, WIRD_CATEGORIES, WirdCategoryKey } from '../../types';
import {
  evaluateWeeklyDeadline,
  getDayStatus,
  getMostRecentAllowedWirdDate,
  getStudentDateLockReason,
  isAllowedWirdDay,
} from '../../utils/wirdDeadline';
import {
  formatArabicDateFull,
  formatCountdownArabic,
  getArabicDayName,
  getLastNDates,
  parseISODate,
} from '../../utils/wirdFormat';
import {
  buildWeekGroupByOffset,
  getEntryTotalPages,
  getMonthCalendarCells,
  getWeekOffsetForDate,
} from '../../utils/wirdStats';
import { AppFooter } from '../common/AppFooter';
import { DashboardHeader } from '../common/DashboardHeader';
import { FirestoreRulesBanner } from '../common/FirestoreRulesBanner';
import { ToastBanner } from '../common/ToastBanner';
import { StudentCalendarModal } from './StudentCalendarModal';
import { StudentDeadlineCountdown } from './StudentDeadlineCountdown';
import { StudentHistoryTab } from './StudentHistoryTab';
import { StudentAchievementCard, StudentWelcomeCard } from './StudentHomeStats';
import { StudentMobileNav } from './StudentMobileNav';
import { StudentRecentDaysCard } from './StudentRecentDaysCard';
import { WirdRecordModal } from './WirdRecordModal';

// تبويبات الطالب: الرئيسية والسجل
type StudentTab = 'home' | 'history';

// لوحة الطالب: الإحصائيات، الأسبوع الحالي، السجل، ونافذة تسجيل الورد
export function StudentDashboard({ student }: { student: StudentProfile }) {
  const {
    logout,
    entries,
    deadlineSettings,
    hasLateException,
    loadedSinceDate,
    loadingOlderEntries,
    loadOlderEntries,
    submitWirdEntry,
    getEntryForDate,
    getStudentStats,
  } = useWird();

  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // تحديث «الوقت الحالي» كل 30 ثانية لتحديث حالة المهلة
  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const deadlineEval = useMemo(
    () => evaluateWeeklyDeadline(deadlineSettings, new Date(nowTick)),
    [deadlineSettings, nowTick],
  );

  // توحيد تاريخ اليوم مع توقيت الرياض المستخدم في مهلة الإغلاق الأسبوعي
  const todayISO = deadlineEval.todayISO;
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState<string>(todayISO);
  const [modalCategory, setModalCategory] = useState<WirdCategoryKey | null>(null);
  const [modalMissedQueue, setModalMissedQueue] = useState<string[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>(todayISO);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const getLockReason = useCallback(
    (dateStr: string) => {
      const reason = getStudentDateLockReason(dateStr, deadlineSettings, new Date(nowTick));
      if (reason === 'deadline' && hasLateException(student.id, dateStr)) {
        return null;
      }
      return reason;
    },
    [deadlineSettings, nowTick, hasLateException, student.id],
  );

  const checkDateLocked = useCallback(
    (dateStr: string) => getLockReason(dateStr) !== null,
    [getLockReason],
  );

  const deadlineNotice = useMemo(() => {
    if (!deadlineEval.enabled) return null;
    if (deadlineEval.isTodayLocked) {
      return `انتهت مهلة تسجيل ورد هذا الأسبوع. أُغلق التسجيل للأسبوع الحالي والأيام السابقة، والموعد القادم يوم ${deadlineEval.nextCutoffDayLabel} (${formatArabicDateFull(deadlineEval.nextCutoffDateISO)}) الساعة ${deadlineEval.nextCutoffTimeLabel}.`;
    }
    return `تنتهي مهلة تسجيل ورد هذا الأسبوع يوم ${deadlineEval.nextCutoffDayLabel} (${formatArabicDateFull(deadlineEval.nextCutoffDateISO)}) الساعة ${deadlineEval.nextCutoffTimeLabel} (${deadlineEval.remainingLabel}).`;
  }, [deadlineEval]);

  const urgentDeadlineText = useMemo(() => {
    if (
      !deadlineEval.enabled ||
      deadlineEval.isTodayLocked ||
      deadlineEval.secondsUntilNextCutoff >= 3 * 3600
    ) {
      return null;
    }
    const { days, hours, minutes } = deadlineEval.countdown;
    return formatCountdownArabic(days, hours, minutes);
  }, [deadlineEval]);

  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [highlightedDate, setHighlightedDate] = useState<string | null>(null);
  const [isCalendarOpen, setIsCalendarOpen] = useState<boolean>(false);

  const todayDateObj = useMemo(() => parseISODate(todayISO), [todayISO]);
  const [calendarYear, setCalendarYear] = useState<number>(() => todayDateObj.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(() => todayDateObj.getMonth());

  const stats = getStudentStats(student.id, selectedDay);
  const todayEntry = getEntryForDate(student.id, todayISO);
  const selectedDayEntry = getEntryForDate(student.id, selectedDay);

  const todayDayStatus = useMemo(
    () =>
      getDayStatus(todayISO, new Date(nowTick), {
        isRegistered: Boolean(todayEntry && getEntryTotalPages(todayEntry) > 0),
        hasLateException: hasLateException(student.id, todayISO),
        cutoffDayOfWeek: deadlineSettings.cutoffDayOfWeek ?? 4,
        cutoffTime: deadlineSettings.cutoffTime || '16:00',
        timeZone: deadlineSettings.timeZone || 'Asia/Riyadh',
      }),
    [todayISO, nowTick, todayEntry, hasLateException, student.id, deadlineSettings],
  );

  const last7Dates = useMemo(() => [...getLastNDates(7, todayISO)].reverse(), [todayISO]);

  const studentEntries = useMemo(
    () =>
      entries
        .filter((e) => e.studentId === student.id && getEntryTotalPages(e) > 0)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [entries, student.id],
  );

  // آخر موضع سجّله الطالب لكل فئة لفتح المصحف عليه تلقائيًا
  const lastRecordedByCategory = useMemo(() => {
    const map: Partial<Record<WirdCategoryKey, VerseSelection>> = {};
    for (const cat of WIRD_CATEGORIES) {
      for (const entry of studentEntries) {
        const item = entry[cat.key];
        if (!item?.completed) continue;
        const lastRange =
          item.ranges && item.ranges.length > 0 ? item.ranges[item.ranges.length - 1] : undefined;
        const verse = lastRange?.endVerse ?? item.endVerse ?? item.startVerse;
        if (verse) {
          map[cat.key] = verse;
          break;
        }
      }
    }
    return map;
  }, [studentEntries]);

  const loggedDateSet = useMemo(() => {
    const set = new Set<string>();
    for (const e of studentEntries) {
      if (getEntryTotalPages(e) > 0) set.add(e.date);
    }
    return set;
  }, [studentEntries]);

  const missedRecordableDays = useMemo(() => {
    return last7Dates
      .filter(
        (dateStr) =>
          dateStr < todayISO && !loggedDateSet.has(dateStr) && getLockReason(dateStr) === null,
      )
      .sort((a, b) => a.localeCompare(b));
  }, [last7Dates, todayISO, loggedDateSet, getLockReason]);

  const activeWeek = useMemo(
    () => buildWeekGroupByOffset(studentEntries, weekOffset, todayISO),
    [studentEntries, weekOffset, todayISO],
  );

  const calendarCells = useMemo(
    () => getMonthCalendarCells(calendarYear, calendarMonth),
    [calendarYear, calendarMonth],
  );

  const monthUnloggedCount = useMemo(() => {
    let count = 0;
    for (const cell of calendarCells) {
      if (
        cell.iso &&
        cell.iso <= todayISO &&
        isAllowedWirdDay(cell.iso) &&
        !loggedDateSet.has(cell.iso)
      ) {
        count += 1;
      }
    }
    return count;
  }, [calendarCells, todayISO, loggedDateSet]);

  const currentMonthUnloggedCount = useMemo(() => {
    const currentCells = getMonthCalendarCells(todayDateObj.getFullYear(), todayDateObj.getMonth());
    let count = 0;
    for (const cell of currentCells) {
      if (
        cell.iso &&
        cell.iso <= todayISO &&
        isAllowedWirdDay(cell.iso) &&
        !loggedDateSet.has(cell.iso)
      ) {
        count += 1;
      }
    }
    return count;
  }, [todayDateObj, todayISO, loggedDateSet]);

  const isCurrentCalendarMonth =
    calendarYear === todayDateObj.getFullYear() && calendarMonth === todayDateObj.getMonth();

  // تحميل السجلات الأقدم تلقائيًا فقط عندما يتصفح الطالب أسبوعًا أو شهرًا أقدم من النافذة المحمّلة
  useEffect(() => {
    const earliestWeekDate = activeWeek.dates[0];
    if (earliestWeekDate && earliestWeekDate < loadedSinceDate) {
      void loadOlderEntries(earliestWeekDate);
    }
  }, [activeWeek.dates, loadedSinceDate, loadOlderEntries]);

  // عند فتح التقويم على شهر قديم نحمّل سجلاته
  useEffect(() => {
    if (!isCalendarOpen) return;
    const monthStartISO = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-01`;
    if (monthStartISO < loadedSinceDate) {
      void loadOlderEntries(monthStartISO);
    }
  }, [isCalendarOpen, calendarYear, calendarMonth, loadedSinceDate, loadOlderEntries]);

  const shiftCalendarMonth = (delta: number) => {
    const next = new Date(calendarYear, calendarMonth + delta, 1);
    const maxDate = new Date(todayDateObj.getFullYear(), todayDateObj.getMonth(), 1);
    if (next > maxDate) return;
    setCalendarYear(next.getFullYear());
    setCalendarMonth(next.getMonth());
  };

  // عند اختيار يوم من التقويم
  const handleCalendarDaySelect = (iso: string) => {
    if (iso > todayISO) return;
    setWeekOffset(getWeekOffsetForDate(iso, todayISO));
    setHighlightedDate(iso);
    setIsCalendarOpen(false);
    // النقر على يوم فائت/غير مسجّل متاح قبل الإغلاق يفتح التسجيل له مباشرة
    if (!loggedDateSet.has(iso) && getLockReason(iso) === null) {
      openWirdModal(iso);
    }
  };

  const openWirdModal = (
    dateStr?: string,
    category: WirdCategoryKey | null = null,
    useMissedQueue = false,
  ) => {
    if (dateStr) {
      // تعطيل التسجيل برمجيًا للأيام المغلقة بعد الإغلاق أو أيام الراحة عند استدعاء تاريخ محدد
      if (getLockReason(dateStr) !== null) return;
      setModalDate(dateStr);
    } else {
      const candidate = isAllowedWirdDay(todayISO)
        ? todayISO
        : (missedRecordableDays[0] ?? getMostRecentAllowedWirdDate(todayISO));
      setModalDate(candidate);
    }
    setModalCategory(category);
    setModalMissedQueue(useMissedQueue ? [...missedRecordableDays] : []);
    setIsModalOpen(true);
  };

  // حفظ الورد ثم عرض رسالة النجاح أو الخطأ
  const handleWirdSubmit = async (date: string, payload: Parameters<typeof submitWirdEntry>[2]) => {
    const lockReason = getLockReason(date);
    if (lockReason) {
      setToastMsg(
        lockReason === 'non-wird-day'
          ? 'التسجيل متاح حصريًا من الأحد إلى الأربعاء فقط.'
          : 'انتهت مهلة تسجيل الورد لهذا اليوم ولا يمكن تعديله.',
      );
      window.setTimeout(() => setToastMsg(null), 4500);
      return;
    }

    const total =
      (payload.hifz.completed ? payload.hifz.pages : 0) +
      (payload.dabt.completed ? payload.dabt.pages : 0) +
      (payload.majorReview.completed ? payload.majorReview.pages : 0) +
      (payload.minorReview.completed ? payload.minorReview.pages : 0);

    const saved = await submitWirdEntry(student.id, date, payload);
    if (!saved) {
      setToastMsg('تم رفض التسجيل من الخادم لتجاوز موعد إغلاق الأسبوع.');
      window.setTimeout(() => setToastMsg(null), 4500);
      return;
    }

    setSelectedDay(date);
    setToastMsg(
      total > 0
        ? `تم تسجيل ورد ${getArabicDayName(date)} ✓`
        : `تم إلغاء وحذف تسجيل ورد ${getArabicDayName(date)}.`,
    );
    window.setTimeout(() => setToastMsg(null), 4500);
  };

  const getStudentEntryForDate = useCallback(
    (dateStr: string) => getEntryForDate(student.id, dateStr),
    [getEntryForDate, student.id],
  );

  if (!stats) return null;

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0D1117] pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-8">
      <DashboardHeader
        navAriaLabel="التنقل الرئيسي"
        navItems={[
          {
            id: 'home',
            label: 'الرئيسية',
            active: activeTab === 'home',
            onClick: () => setActiveTab('home'),
          },
          {
            id: 'history',
            label: 'سجل أيامي',
            active: activeTab === 'history',
            onClick: () => setActiveTab('history'),
          },
          {
            id: 'record',
            label: 'تسجيل الورد',
            accent: true,
            onClick: () => openWirdModal(),
          },
        ]}
        onLogout={logout}
      />

      <main
        className={`${
          activeTab === 'home' ? 'max-w-2xl' : 'max-w-6xl'
        } mx-auto px-4 sm:px-6 pt-4 sm:pt-6 space-y-4`}
      >
        <FirestoreRulesBanner />
        <ToastBanner message={toastMsg} onClose={() => setToastMsg(null)} />

        <StudentDeadlineCountdown
          settings={deadlineSettings}
          onCutoffBoundary={() => setNowTick(Date.now())}
        />

        {activeTab === 'home' ? (
          <div className="space-y-4">
            <StudentWelcomeCard
              student={student}
              todayISO={todayISO}
              todayEntry={todayEntry}
              todayLockReason={getLockReason(todayISO)}
              missedRecordableDays={missedRecordableDays}
              onOpenRecordModal={openWirdModal}
            />

            <StudentAchievementCard
              student={student}
              stats={stats}
              todayISO={todayISO}
              selectedDay={selectedDay}
              missedRecordableDays={missedRecordableDays}
              onOpenGoalModal={(category, targetDate) =>
                openWirdModal(targetDate ?? selectedDay, category)
              }
            />

            <StudentRecentDaysCard
              todayISO={todayISO}
              last7Dates={last7Dates}
              selectedDay={selectedDay}
              selectedDayEntry={selectedDayEntry}
              streakDays={stats.streakDays}
              bestStreakDays={stats.bestStreakDays}
              todayDayStatus={todayDayStatus}
              getEntryForDate={getStudentEntryForDate}
              getDateLockReason={getLockReason}
              onSelectDay={setSelectedDay}
              onShowAllHistory={() => setActiveTab('history')}
              onOpenRecordModal={openWirdModal}
            />
          </div>
        ) : (
          <StudentHistoryTab
            todayISO={todayISO}
            loggedDaysCount={studentEntries.length}
            totalPages={stats.totalPages}
            monthUnloggedCount={currentMonthUnloggedCount}
            activeWeek={activeWeek}
            weekOffset={weekOffset}
            highlightedDate={highlightedDate}
            loadedSinceDate={loadedSinceDate}
            loadingOlderEntries={loadingOlderEntries}
            onLoadOlderEntries={() => loadOlderEntries()}
            getEntryForDate={getStudentEntryForDate}
            getDateLockReason={getLockReason}
            onOpenCalendar={() => {
              setCalendarYear(todayDateObj.getFullYear());
              setCalendarMonth(todayDateObj.getMonth());
              setIsCalendarOpen(true);
            }}
            onOpenRecordModal={openWirdModal}
            onPreviousWeek={() => {
              setWeekOffset((prev) => prev + 1);
              setHighlightedDate(null);
            }}
            onNextWeek={() => {
              setWeekOffset((prev) => Math.max(0, prev - 1));
              setHighlightedDate(null);
            }}
            onResetCurrentWeek={() => {
              setWeekOffset(0);
              setHighlightedDate(null);
            }}
          />
        )}
      </main>

      <AppFooter className="mt-4" />

      <StudentCalendarModal
        isOpen={isCalendarOpen}
        todayISO={todayISO}
        calendarYear={calendarYear}
        calendarMonth={calendarMonth}
        isCurrentCalendarMonth={isCurrentCalendarMonth}
        monthUnloggedCount={monthUnloggedCount}
        calendarCells={calendarCells}
        loggedDateSet={loggedDateSet}
        getDateLockReason={getLockReason}
        onClose={() => setIsCalendarOpen(false)}
        onShiftMonth={shiftCalendarMonth}
        onSelectDay={handleCalendarDaySelect}
      />

      <StudentMobileNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenRecordModal={() => openWirdModal()}
      />

      <WirdRecordModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setModalCategory(null);
          setModalMissedQueue([]);
        }}
        initialDate={modalDate}
        initialCategory={modalCategory}
        studentTarget={student.target}
        lastRecordedByCategory={lastRecordedByCategory}
        missedQueue={modalMissedQueue}
        urgentDeadlineText={urgentDeadlineText}
        existingEntryForDate={getStudentEntryForDate}
        isDateLocked={checkDateLocked}
        getDateLockReason={getLockReason}
        deadlineNotice={deadlineNotice}
        onSubmit={handleWirdSubmit}
      />
    </div>
  );
}

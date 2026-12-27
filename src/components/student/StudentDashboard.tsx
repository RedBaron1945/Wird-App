/**
 * المنسق الرئيسي للوحة الطالب؛ يركّب شريط التنقل والمكونات الفرعية ويدير حالة العرض والتبويبات.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { useWird } from '../../context/WirdContext';
import { db } from '../../firebase';
import { StudentProfile, VerseSelection, WIRD_CATEGORIES, WirdCategoryKey } from '../../types';
import { getStreakLevel, getStreakLevelRank, StreakLevel } from '../../utils/streakLevels';
import { getServerNowMs, subscribeServerTimeOffset } from '../../services/serverTime';
import {
  evaluateWeeklyDeadline,
  getDayStatus,
  getMostRecentAllowedWirdDate,
  getStudentDateLockReason,
  getWeekAllowedDates,
  getWeekSundayISO,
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
import { MotivationCarousel } from './MotivationCarousel';
import { StreakCelebrationModal } from './StreakCelebrationModal';
import { StudentCalendarModal } from './StudentCalendarModal';
import { StudentDeadlineCountdown } from './StudentDeadlineCountdown';
import { StudentHistoryTab } from './StudentHistoryTab';
import { StudentAchievementCard, StudentWelcomeCard } from './StudentHomeStats';
import { StudentMobileNav } from './StudentMobileNav';
import { StudentRecentDaysCard } from './StudentRecentDaysCard';
import { WirdRecordModal } from './WirdRecordModal';

// تبويبات الطالب: الرئيسية والسجل
type StudentTab = 'home' | 'history';
const MAX_STREAK_AUTO_LOADS = 12;
const STREAK_SEEN_KEY_PREFIX = 'wird_streak_level_seen_v1:';
const STREAK_NEW_RECORD_KEY_PREFIX = 'wird_streak_new_record_v1:';
const NEW_RECORD_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredNewRecord {
  best: number;
  achievedAt: string;
}

function readStoredNewRecord(uid: string): StoredNewRecord | null {
  try {
    const raw = window.localStorage.getItem(`${STREAK_NEW_RECORD_KEY_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredNewRecord>;
    if (
      typeof parsed.best === 'number' &&
      parsed.best > 0 &&
      typeof parsed.achievedAt === 'string'
    ) {
      return { best: parsed.best, achievedAt: parsed.achievedAt };
    }
  } catch {
    // تجاهل أخطاء التخزين المحلي
  }
  return null;
}

function writeStoredNewRecord(uid: string, record: StoredNewRecord) {
  try {
    window.localStorage.setItem(`${STREAK_NEW_RECORD_KEY_PREFIX}${uid}`, JSON.stringify(record));
  } catch {
    // تجاهل أخطاء التخزين المحلي
  }
}

// لوحة الطالب: الإحصائيات، الأسبوع الحالي، السجل، ونافذة تسجيل الورد
export function StudentDashboard({ student }: { student: StudentProfile }) {
  const {
    logout,
    entries,
    deadlineSettings,
    hasLateException,
    loadedSinceDate,
    loadingOlderEntries,
    entriesSynced,
    loadOlderEntries,
    submitWirdEntry,
    getEntryForDate,
    getStudentStats,
  } = useWird();

  const [nowTick, setNowTick] = useState<number>(() => getServerNowMs());

  // تحديث «الوقت الحالي» (بتوقيت الخادم) كل 30 ثانية وعند تحديث فرق التوقيت، لتحديث حالة المهلة
  useEffect(() => {
    const unsubscribe = subscribeServerTimeOffset(() => {
      setNowTick(getServerNowMs());
    });
    const timer = window.setInterval(() => setNowTick(getServerNowMs()), 30000);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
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

  const [celebrationState, setCelebrationState] = useState<{
    level: StreakLevel;
    days: number;
  } | null>(null);
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);
  const [streakAutoLoadExhausted, setStreakAutoLoadExhausted] = useState<boolean>(false);

  const streakAutoLoadsRef = useRef<number>(0);
  const lastWrittenStreakKeyRef = useRef<string | null>(null);

  useEffect(() => {
    streakAutoLoadsRef.current = 0;
    lastWrittenStreakKeyRef.current = null;
    setStreakAutoLoadExhausted(false);
    setCelebrationState(null);
  }, [student.id]);

  const stats = getStudentStats(student.id, selectedDay, todayISO);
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

  const currentWeekAllowedDates = useMemo(
    () => getWeekAllowedDates(getWeekSundayISO(todayISO)),
    [todayISO],
  );

  const hasCompletedAllWeekDays = useMemo(
    () => currentWeekAllowedDates.every((dateStr) => loggedDateSet.has(dateStr)),
    [currentWeekAllowedDates, loggedDateSet],
  );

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

  const streakDays = stats?.streakDays ?? 0;
  const bestStreakDays = stats?.bestStreakDays ?? 0;
  const streakReachedLoadedEdge = Boolean(stats?.streakReachedLoadedEdge);

  // تحميل 30 يومًا أقدم تلقائيًا عند وصول السلسلة لأقدم تاريخ محمّل (بحد أقصى 12 مرة)
  useEffect(() => {
    if (!entriesSynced || loadingOlderEntries) return;
    if (!streakReachedLoadedEdge || streakAutoLoadExhausted) return;
    if (streakAutoLoadsRef.current >= MAX_STREAK_AUTO_LOADS) {
      setStreakAutoLoadExhausted(true);
      return;
    }

    let cancelled = false;
    streakAutoLoadsRef.current += 1;
    void loadOlderEntries().then((fetchedCount) => {
      if (cancelled) return;
      if (fetchedCount === 0 || streakAutoLoadsRef.current >= MAX_STREAK_AUTO_LOADS) {
        setStreakAutoLoadExhausted(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    entriesSynced,
    loadingOlderEntries,
    streakReachedLoadedEdge,
    streakAutoLoadExhausted,
    loadedSinceDate,
    loadOlderEntries,
  ]);

  const isStreakSettled =
    entriesSynced && !loadingOlderEntries && (!streakReachedLoadedEdge || streakAutoLoadExhausted);

  // التحقق من الرقم القياسي الجديد (تجاوز أفضل سلسلة محفوظة، وتبقى الشارة لمدة أسبوع)
  useEffect(() => {
    if (!isStreakSettled) return;

    const savedBest = typeof student.streakBest === 'number' ? student.streakBest : undefined;
    const stored = readStoredNewRecord(student.id);

    if (savedBest !== undefined && savedBest > 0 && streakDays > savedBest) {
      const nextRecord: StoredNewRecord = {
        best: streakDays,
        achievedAt: new Date().toISOString(),
      };
      writeStoredNewRecord(student.id, nextRecord);
      setIsNewRecord(true);
      return;
    }

    if (stored && streakDays > 0 && streakDays >= stored.best) {
      const elapsed = Date.now() - Date.parse(stored.achievedAt);
      if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed <= NEW_RECORD_WINDOW_MS) {
        setIsNewRecord(true);
        return;
      }
    }

    setIsNewRecord(false);
  }, [isStreakSettled, student.id, student.streakBest, streakDays]);

  // حفظ نسخة للعرض فقط في مستند الطالب students/{uid} عند تغيّر القيم لتوفير الكتابات
  useEffect(() => {
    if (!isStreakSettled) return;

    const savedCurrent =
      typeof student.streakCurrent === 'number' ? student.streakCurrent : undefined;
    const savedBest = typeof student.streakBest === 'number' ? student.streakBest : 0;
    const nextBest = Math.max(savedBest, bestStreakDays, streakDays);

    const valuesChanged =
      savedCurrent !== streakDays ||
      student.streakBest !== nextBest ||
      (streakDays > 0 && !student.streakUpdatedAt);

    if (!valuesChanged) return;

    const writeKey = `${student.id}:${streakDays}:${nextBest}`;
    if (lastWrittenStreakKeyRef.current === writeKey) return;
    lastWrittenStreakKeyRef.current = writeKey;

    void setDoc(
      doc(db, 'students', student.id),
      {
        streakCurrent: streakDays,
        streakBest: nextBest,
        streakUpdatedAt: new Date().toISOString(),
      },
      { merge: true },
    ).catch(() => {
      // تجاهل بهدوء عند تعذّر الكتابة
    });
  }, [
    isStreakSettled,
    student.id,
    student.streakCurrent,
    student.streakBest,
    student.streakUpdatedAt,
    streakDays,
    bestStreakDays,
  ]);

  // الاحتفال مرة واحدة فقط عند الوصول لأول مرة إلى مستوى «نار» فأعلى (دون احتفال عند أول تحميل أو هبوط)
  useEffect(() => {
    if (!isStreakSettled) return;

    const storageKey = `${STREAK_SEEN_KEY_PREFIX}${student.id}`;
    const currentLevel = getStreakLevel(streakDays);

    let rawSeen: string | null = null;
    try {
      rawSeen = window.localStorage.getItem(storageKey);
    } catch {
      return;
    }

    // أول تحميل للطالب على هذا الجهاز: احفظ المستوى الحالي فقط دون نافذة احتفال
    if (rawSeen === null) {
      try {
        window.localStorage.setItem(storageKey, currentLevel ? currentLevel.id : 'none');
      } catch {
        // تجاهل
      }
      return;
    }

    if (!currentLevel || currentLevel.rank < 1) return;

    const seenRank = getStreakLevelRank(rawSeen);
    if (currentLevel.rank > seenRank) {
      try {
        window.localStorage.setItem(storageKey, currentLevel.id);
      } catch {
        // تجاهل
      }
      setCelebrationState({ level: currentLevel, days: streakDays });
    }
  }, [isStreakSettled, student.id, streakDays]);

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
          hasCompletedAllWeekDays={hasCompletedAllWeekDays}
          onCutoffBoundary={() => setNowTick(getServerNowMs())}
        />

        {activeTab === 'home' && <MotivationCarousel />}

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
              isNewRecord={isNewRecord}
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

      <StreakCelebrationModal
        isOpen={Boolean(celebrationState)}
        level={celebrationState?.level ?? null}
        streakDays={celebrationState?.days ?? streakDays}
        todayISO={todayISO}
        onClose={() => setCelebrationState(null)}
      />
    </div>
  );
}

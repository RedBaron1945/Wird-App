/**
 * لوحة الطالب — المكوّن «المنسّق» لكل شاشة الطالب.
 *
 * يحتوي على حالة الشاشة فقط (أي تبويب مفتوح؟ أي يوم محدد؟ هل النافذة مفتوحة؟)
 * ويمرّر البيانات للمكوّنات الفرعية:
 *   - تبويب «الرئيسية»: StudentHomeStats + StudentRecentDaysCard
 *   - تبويب «سجل أيامي»: StudentHistoryTab (+ نافذة التقويم StudentCalendarModal)
 *   - نافذة تسجيل الورد: WirdRecordModal
 */
import { useCallback, useMemo, useState } from 'react';
import { useWird } from '../../context/WirdContext';
import { useToast } from '../../hooks/useToast';
import { StudentProfile, WirdEntryPayload } from '../../types';
import { formatArabicDateFull, getLastNDates, getTodayISO } from '../../utils/wirdFormat';
import {
  buildWeekGroupByOffset,
  getEntryTotalPages,
  getWeekOffsetForDate,
} from '../../utils/wirdStats';
import { DashboardHeader } from '../common/DashboardHeader';
import { FirestoreRulesBanner } from '../common/FirestoreRulesBanner';
import { ToastBanner } from '../common/ToastBanner';
import { StudentCalendarModal } from './StudentCalendarModal';
import { StudentHistoryTab } from './StudentHistoryTab';
import { StudentHomeStats } from './StudentHomeStats';
import { StudentMobileNav, StudentTab } from './StudentMobileNav';
import { StudentRecentDaysCard } from './StudentRecentDaysCard';
import { WirdRecordModal } from './WirdRecordModal';

export function StudentDashboard({ student }: { student: StudentProfile }) {
  const { logout, entries, submitWirdEntry, getEntryForDate, getStudentStats } = useWird();
  const { toastMessage, showToast, hideToast } = useToast();
  const todayISO = getTodayISO();

  // ── حالة الشاشة ──
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [selectedDay, setSelectedDay] = useState(todayISO); // اليوم المعروض في الإحصاءات
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [recordModalDate, setRecordModalDate] = useState(todayISO);
  // حالة تبويب «سجل أيامي»
  const [weekOffset, setWeekOffset] = useState(0); // 0 = الأسبوع الحالي
  const [highlightedDate, setHighlightedDate] = useState<string | null>(null);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  // ── بيانات مشتقّة ──
  const stats = getStudentStats(student.id, selectedDay);

  const studentEntries = useMemo(
    () => entries.filter((e) => e.studentId === student.id && getEntryTotalPages(e) > 0),
    [entries, student.id],
  );
  const loggedDateSet = useMemo(() => new Set(studentEntries.map((e) => e.date)), [studentEntries]);
  const activeWeek = useMemo(
    () => buildWeekGroupByOffset(studentEntries, weekOffset, todayISO),
    [studentEntries, weekOffset, todayISO],
  );
  // آخر 7 أيام من الأقدم إلى اليوم
  const last7Dates = useMemo(() => getLastNDates(7, todayISO).reverse(), [todayISO]);

  const getStudentEntryForDate = useCallback(
    (dateStr: string) => getEntryForDate(student.id, dateStr),
    [getEntryForDate, student.id],
  );

  // ── الأحداث ──
  const openRecordModal = (dateStr: string = todayISO) => {
    setRecordModalDate(dateStr);
    setIsRecordModalOpen(true);
  };

  const handleWirdSubmit = (date: string, payload: WirdEntryPayload) => {
    submitWirdEntry(student.id, date, payload);
    setSelectedDay(date);
    showToast(
      getEntryTotalPages(payload) > 0
        ? `تم تسجيل ورد ${formatArabicDateFull(date)} بنجاح.`
        : `تم إلغاء وحذف تسجيل ورد ${formatArabicDateFull(date)}.`,
    );
  };

  /** الانتقال من أسبوع لآخر في «سجل أيامي» */
  const goToWeek = (offset: number) => {
    setWeekOffset(Math.max(0, offset));
    setHighlightedDate(null);
  };

  /** عند اختيار يوم من التقويم: ننتقل لأسبوعه ونميّزه */
  const handleCalendarDaySelect = (iso: string) => {
    setWeekOffset(getWeekOffsetForDate(iso, todayISO));
    setHighlightedDate(iso);
    setIsCalendarOpen(false);
  };

  if (!stats) return null;

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0D1117] pb-24 md:pb-12">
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
          { id: 'record', label: 'تسجيل الورد', accent: true, onClick: () => openRecordModal() },
        ]}
        onLogout={logout}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6">
        <FirestoreRulesBanner />
        <ToastBanner message={toastMessage} onClose={hideToast} />

        {activeTab === 'home' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <StudentHomeStats
              student={student}
              stats={stats}
              todayISO={todayISO}
              selectedDay={selectedDay}
              todayEntry={getStudentEntryForDate(todayISO)}
              onOpenRecordModal={openRecordModal}
            />
            <StudentRecentDaysCard
              todayISO={todayISO}
              last7Dates={last7Dates}
              selectedDay={selectedDay}
              getEntryForDate={getStudentEntryForDate}
              onSelectDay={setSelectedDay}
              onShowAllHistory={() => setActiveTab('history')}
              onOpenRecordModal={openRecordModal}
            />
          </div>
        ) : (
          <StudentHistoryTab
            todayISO={todayISO}
            loggedDaysCount={stats.daysLogged}
            totalPages={stats.totalPages}
            activeWeek={activeWeek}
            highlightedDate={highlightedDate}
            getEntryForDate={getStudentEntryForDate}
            onOpenCalendar={() => setIsCalendarOpen(true)}
            onOpenRecordModal={openRecordModal}
            onPreviousWeek={() => goToWeek(weekOffset + 1)}
            onNextWeek={() => goToWeek(weekOffset - 1)}
            onResetCurrentWeek={() => goToWeek(0)}
          />
        )}
      </main>

      {/* يُنشأ التقويم عند فتحه فقط، فيبدأ دائمًا من الشهر الحالي */}
      {isCalendarOpen && (
        <StudentCalendarModal
          todayISO={todayISO}
          loggedDateSet={loggedDateSet}
          activeWeekDates={activeWeek.dates}
          onClose={() => setIsCalendarOpen(false)}
          onSelectDay={handleCalendarDaySelect}
        />
      )}

      <StudentMobileNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenRecordModal={() => openRecordModal()}
      />

      <WirdRecordModal
        isOpen={isRecordModalOpen}
        onClose={() => setIsRecordModalOpen(false)}
        initialDate={recordModalDate}
        existingEntryForDate={getStudentEntryForDate}
        onSubmit={handleWirdSubmit}
      />
    </div>
  );
}

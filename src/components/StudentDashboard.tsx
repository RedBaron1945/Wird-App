import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Repeat,
  CheckCircle2,
  Clock,
  LogOut,
  Plus,
  CalendarDays,
  Home,
  Check,
  Target,
  Flame,
  Edit3,
  Trash2,
  ChevronRight,
  ChevronLeft,
  Calendar,
  X,
  AlertCircle,
} from 'lucide-react';
import { useWird } from '../context/WirdContext';
import {
  buildWeekGroupByOffset,
  formatArabicDateFull,
  formatArabicDateShort,
  formatArabicMonthYear,
  formatPages,
  formatWirdCategoryRange,
  getArabicDayShort,
  getDayNumber,
  getEntryReviewPages,
  getEntryTotalPages,
  getLastNDates,
  getMonthCalendarCells,
  getTodayISO,
  getWeekOffsetForDate,
  parseISODate,
} from '../data/mockData';
import { StudentProfile, WIRD_LOGO_URL, WirdCategoryItem } from '../types';
import { WirdRecordModal } from './WirdRecordModal';
import { FirestoreRulesBanner } from './FirestoreRulesBanner';
import { PWAInstallButton } from './PWAInstallButton';

function StudentHistoryCell({ item }: { item?: WirdCategoryItem }) {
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

type StudentTab = 'home' | 'history';

function ProgressRing({
  percent,
  color,
}: {
  percent: number;
  color: string;
}) {
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference;

  return (
    <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="#ECEEF1"
          strokeWidth="4"
        />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-300"
        />
      </svg>
      <span className="absolute text-[11px] font-bold tabular-nums text-[#0D1117]">
        {percent}%
      </span>
    </div>
  );
}

export function StudentDashboard({ student }: { student: StudentProfile }) {
  const {
    logout,
    entries,
    submitWirdEntry,
    deleteWirdEntry,
    getEntryForDate,
    getStudentStats,
  } = useWird();

  const todayISO = getTodayISO();
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState<string>(todayISO);
  const [selectedDay, setSelectedDay] = useState<string>(todayISO);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  const stats = getStudentStats(student.id, selectedDay);
  const todayEntry = getEntryForDate(student.id, todayISO);
  const selectedDayEntry = getEntryForDate(student.id, selectedDay);

  const last7Dates = useMemo(
    () => [...getLastNDates(7, todayISO)].reverse(),
    [todayISO]
  );

  const studentEntries = useMemo(
    () =>
      entries
        .filter((e) => e.studentId === student.id && getEntryTotalPages(e) > 0)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [entries, student.id]
  );

  const loggedDateSet = useMemo(() => {
    const set = new Set<string>();
    for (const e of studentEntries) {
      if (getEntryTotalPages(e) > 0) set.add(e.date);
    }
    return set;
  }, [studentEntries]);

  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [highlightedDate, setHighlightedDate] = useState<string | null>(null);
  const [isCalendarOpen, setIsCalendarOpen] = useState<boolean>(false);

  const todayDateObj = useMemo(() => parseISODate(todayISO), [todayISO]);
  const [calendarYear, setCalendarYear] = useState<number>(() =>
    todayDateObj.getFullYear()
  );
  const [calendarMonth, setCalendarMonth] = useState<number>(() =>
    todayDateObj.getMonth()
  );

  const activeWeek = useMemo(
    () => buildWeekGroupByOffset(studentEntries, weekOffset, todayISO),
    [studentEntries, weekOffset, todayISO]
  );

  const calendarCells = useMemo(
    () => getMonthCalendarCells(calendarYear, calendarMonth),
    [calendarYear, calendarMonth]
  );

  const monthUnloggedCount = useMemo(() => {
    let count = 0;
    for (const cell of calendarCells) {
      if (cell.iso && cell.iso <= todayISO && !loggedDateSet.has(cell.iso)) {
        count += 1;
      }
    }
    return count;
  }, [calendarCells, todayISO, loggedDateSet]);

  const isCurrentCalendarMonth =
    calendarYear === todayDateObj.getFullYear() &&
    calendarMonth === todayDateObj.getMonth();

  const shiftCalendarMonth = (delta: number) => {
    const next = new Date(calendarYear, calendarMonth + delta, 1);
    const maxDate = new Date(
      todayDateObj.getFullYear(),
      todayDateObj.getMonth(),
      1
    );
    if (next > maxDate) return;
    setCalendarYear(next.getFullYear());
    setCalendarMonth(next.getMonth());
  };

  const handleCalendarDaySelect = (iso: string) => {
    if (iso > todayISO) return;
    const offset = getWeekOffsetForDate(iso, todayISO);
    setWeekOffset(offset);
    setHighlightedDate(iso);
    setIsCalendarOpen(false);
  };

  const openWirdModal = (dateStr: string = todayISO) => {
    setModalDate(dateStr);
    setIsModalOpen(true);
  };

  const handleWirdSubmit = (
    date: string,
    payload: Parameters<typeof submitWirdEntry>[2]
  ) => {
    const total =
      (payload.hifz.completed ? payload.hifz.pages : 0) +
      (payload.dabt.completed ? payload.dabt.pages : 0) +
      (payload.majorReview.completed ? payload.majorReview.pages : 0) +
      (payload.minorReview.completed ? payload.minorReview.pages : 0);

    submitWirdEntry(student.id, date, payload);
    setSelectedDay(date);
    setToastMsg(
      total > 0
        ? `تم تسجيل ورد ${formatArabicDateFull(date)} بنجاح.`
        : `تم إلغاء وحذف تسجيل ورد ${formatArabicDateFull(date)}.`
    );
    window.setTimeout(() => setToastMsg(null), 4500);
  };

  const handleQuickDeleteDay = (date: string) => {
    deleteWirdEntry(student.id, date);
    setToastMsg(`تم إلغاء وحذف تسجيل ورد ${formatArabicDateFull(date)}.`);
    window.setTimeout(() => setToastMsg(null), 4500);
  };

  if (!stats) return null;

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0D1117] pb-24 md:pb-12">
      {/* Compact Sticky Top Bar — 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-neutral-200/90">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark & Original Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            {!logoError ? (
              <img
                src={WIRD_LOGO_URL}
                alt="شعار ورد"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-8 w-auto object-contain mix-blend-multiply select-none"
              />
            ) : null}
            <span className="font-display text-lg font-bold text-[#0D1117] whitespace-nowrap shrink-0">
              ورد
            </span>
          </div>

          {/* Zone 2: Desktop Navigation Links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                activeTab === 'home'
                  ? 'text-[#0D1117] border-[#E65300] font-semibold'
                  : 'text-neutral-500 border-transparent hover:text-[#0D1117]'
              }`}
            >
              الرئيسية
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                activeTab === 'history'
                  ? 'text-[#0D1117] border-[#E65300] font-semibold'
                  : 'text-neutral-500 border-transparent hover:text-[#0D1117]'
              }`}
            >
              سجل أيامي
            </button>
            <button
              type="button"
              onClick={() => openWirdModal(todayISO)}
              className="py-1 whitespace-nowrap shrink-0 text-[#E65300] hover:text-[#CC4900] font-semibold transition-colors cursor-pointer border-b-2 border-transparent"
            >
              تسجيل الورد
            </button>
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

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6">
        <FirestoreRulesBanner />
        {/* Toast Confirmation */}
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

        {activeTab === 'home' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Primary Column: Greeting + Summary Stats + Main CTA */}
            <div className="lg:col-span-7 space-y-6">
              {/* Student Header & Today Focal Action */}
              <section className="bg-white border border-neutral-200/90 rounded-3xl p-5 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0D1117]">
                      السلام عليكم، {student.name}
                    </h1>
                    <p className="text-xs sm:text-sm text-neutral-500 mt-1.5 flex items-center gap-1.5">
                      {todayEntry ? (
                        <>
                          <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
                          <span className="text-emerald-800 font-medium">
                            أتممت تسجيل ورد اليوم ({formatPages(getEntryTotalPages(todayEntry))} صفحة)
                          </span>
                        </>
                      ) : (
                        <>
                          <Clock size={15} className="text-[#E65300] shrink-0" />
                          <span>
                            لم يتم تسجيل ورد اليوم بعد ({formatArabicDateFull(todayISO)})
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Primary Focal CTA: تسجيل الورد */}
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => openWirdModal(todayISO)}
                    className="w-full min-h-[54px] px-6 rounded-2xl bg-[#E65300] hover:bg-[#CC4900] active:scale-[0.99] text-white font-display font-semibold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer"
                  >
                    {todayEntry ? <Edit3 size={19} /> : <Plus size={20} />}
                    <span>{todayEntry ? 'تحديث تسجيل الورد اليومي' : 'تسجيل الورد'}</span>
                  </button>
                </div>
              </section>

              {/* Brief Achievement Statistics (عدد صفحات الحفظ وعدد صفحات المراجعة) */}
              <section aria-label="إحصائيات الإنجاز الحالي">
                <div className="flex items-center justify-between mb-3 px-1">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1117]">
                    {selectedDay === todayISO
                      ? 'إحصائيات إنجازك اليوم'
                      : `إحصائيات إنجاز (${formatArabicDateShort(selectedDay)})`}
                  </h2>
                  <span className="text-xs text-neutral-500 tabular-nums">
                    {stats.daysLogged} أيام مسجلة · التزام {stats.streakDays} أيام
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Memorization Stat Card */}
                  <div className="bg-white border border-neutral-200/90 rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-neutral-600 text-xs font-medium">
                          <BookOpen size={15} className="text-[#E65300]" />
                          <span>عدد صفحات الحفظ</span>
                        </div>
                        <div className="mt-2 flex items-baseline gap-1.5">
                          <span className="font-display text-3xl sm:text-4xl font-bold tabular-nums text-[#0D1117]">
                            {formatPages(stats.selectedDayHifzPages)}
                          </span>
                          <span className="text-xs text-neutral-500">صفحة</span>
                        </div>
                      </div>
                      <ProgressRing
                        percent={stats.hifzPercent}
                        color="#E65300"
                      />
                    </div>

                    <div className="pt-3 border-t border-neutral-100 space-y-1">
                      <div className="flex items-center justify-between text-xs text-neutral-500">
                        <span>هدف الحفظ اليومي</span>
                        <span className="font-semibold text-[#0D1117] tabular-nums">
                          {formatPages(student.target.totalHifzPages)} صفحة
                        </span>
                      </div>
                      <div className="text-[11px] text-neutral-500 tabular-nums">
                        الإجمالي التراكمي: {formatPages(stats.hifzPages)} صفحة
                      </div>
                    </div>
                  </div>

                  {/* Revision Stat Card */}
                  <div className="bg-white border border-neutral-200/90 rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-neutral-600 text-xs font-medium">
                          <Repeat size={15} className="text-[#0D1117]" />
                          <span>عدد صفحات المراجعة</span>
                        </div>
                        <div className="mt-2 flex items-baseline gap-1.5">
                          <span className="font-display text-3xl sm:text-4xl font-bold tabular-nums text-[#0D1117]">
                            {formatPages(stats.selectedDayReviewPages)}
                          </span>
                          <span className="text-xs text-neutral-500">صفحة</span>
                        </div>
                      </div>
                      <ProgressRing
                        percent={stats.reviewPercent}
                        color="#0D1117"
                      />
                    </div>

                    <div className="pt-3 border-t border-neutral-100 space-y-1">
                      <div className="flex items-center justify-between text-xs text-neutral-500">
                        <span>هدف المراجعة اليومي</span>
                        <span className="font-semibold text-[#0D1117] tabular-nums">
                          {formatPages(student.target.totalReviewPages)} صفحة
                        </span>
                      </div>
                      <div className="text-[11px] text-neutral-500 tabular-nums">
                        الإجمالي التراكمي: {formatPages(stats.totalReviewPages)} صفحة
                      </div>
                    </div>
                  </div>
                </div>

                {/* Daily Target Completion Strip */}
                <div className="mt-4 bg-white border border-neutral-200/90 rounded-2xl p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#0D1117]">
                      <Target size={16} className="text-[#E65300]" />
                      <span>
                        {selectedDay === todayISO
                          ? 'نسبة الإنجاز اليومي'
                          : `نسبة إنجاز يوم ${formatArabicDateShort(selectedDay)}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-neutral-600 tabular-nums">
                      <span className="flex items-center gap-1">
                        <Flame size={14} className="text-[#E65300]" />
                        <span>
                          المنجز: {formatPages(stats.selectedDayTotalPages)} من{' '}
                          {formatPages(
                            student.target.totalHifzPages +
                              student.target.totalReviewPages
                          )}{' '}
                          صفحة
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-[#0D1117] text-sm">
                        {stats.goalCompletionPercent}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E65300] transition-all duration-300"
                      style={{ width: `${stats.goalCompletionPercent}%` }}
                    />
                  </div>
                </div>
              </section>
            </div>

            {/* Secondary Column: Interactive 7-Day Schedule & Selected Day Details */}
            <div className="lg:col-span-5 space-y-4">
              <section className="bg-white border border-neutral-200/90 rounded-3xl p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#0D1117]">
                    متابعة الأيام الأخيرة
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className="text-xs font-medium text-[#E65300] hover:underline cursor-pointer"
                  >
                    عرض الكل
                  </button>
                </div>

                {/* Horizontal 7-Day Selector */}
                <div className="grid grid-cols-7 gap-1.5">
                  {last7Dates.map((dateStr) => {
                    const isSelected = dateStr === selectedDay;
                    const entry = getEntryForDate(student.id, dateStr);
                    const isDone = Boolean(entry && getEntryTotalPages(entry) > 0);
                    return (
                      <button
                        key={dateStr}
                        type="button"
                        onClick={() => setSelectedDay(dateStr)}
                        className={`min-h-[60px] py-2 px-1 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer border ${
                          isSelected
                            ? 'bg-[#0D1117] text-white border-[#0D1117]'
                            : 'bg-[#F7F8FA] text-[#0D1117] border-neutral-200/80 hover:border-neutral-300'
                        }`}
                      >
                        <span
                          className={`text-[10px] ${
                            isSelected ? 'text-neutral-300' : 'text-neutral-500'
                          }`}
                        >
                          {dateStr === todayISO
                            ? 'اليوم'
                            : getArabicDayShort(dateStr)}
                        </span>
                        <span className="text-sm font-bold tabular-nums mt-0.5">
                          {getDayNumber(dateStr)}
                        </span>
                        <span
                          className={`mt-1 text-[10px] font-bold leading-none ${
                            isDone
                              ? isSelected
                                ? 'text-[#FF8C52]'
                                : 'text-emerald-700'
                              : isSelected
                              ? 'text-neutral-500'
                              : 'text-neutral-300'
                          }`}
                        >
                          {isDone ? '✓' : '—'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Day Breakdown */}
                <div className="pt-4 border-t border-neutral-100">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="text-sm font-bold text-[#0D1117]">
                        {formatArabicDateFull(selectedDay)}
                      </div>
                      <div className="text-xs text-neutral-500 mt-0.5">
                        {selectedDayEntry
                          ? `إجمالي المنجز: ${formatPages(getEntryTotalPages(selectedDayEntry))} صفحة`
                          : 'لا يوجد تسجيل لهذا اليوم'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openWirdModal(selectedDay)}
                        className="min-h-[38px] px-3 rounded-xl border border-neutral-200 hover:border-[#E65300] hover:text-[#E65300] text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {selectedDayEntry ? 'تعديل اليوم' : 'تسجيل هذا اليوم'}
                      </button>
                    </div>
                  </div>

                  {selectedDayEntry ? (
                    <div className="divide-y divide-neutral-100">
                      {[
                        {
                          label: 'الحفظ',
                          item: selectedDayEntry.hifz,
                        },
                        {
                          label: 'الضبط',
                          item: selectedDayEntry.dabt,
                        },
                        {
                          label: 'المراجعة الكبرى',
                          item: selectedDayEntry.majorReview,
                        },
                        {
                          label: 'المراجعة الصغرى',
                          item: selectedDayEntry.minorReview,
                        },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                row.item.completed
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-neutral-100 text-neutral-400'
                              }`}
                            >
                              {row.item.completed ? (
                                <Check size={13} strokeWidth={2.75} />
                              ) : (
                                <span className="text-[11px]">—</span>
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[#0D1117]">
                                {row.label}
                              </div>
                              {formatWirdCategoryRange(row.item) && (
                                <div className="text-xs text-emerald-800 font-medium truncate">
                                  {formatWirdCategoryRange(row.item)}
                                </div>
                              )}
                            </div>
                          </div>
                          <span
                            className={`text-xs font-semibold tabular-nums shrink-0 ${
                              row.item.completed
                                ? 'text-[#0D1117]'
                                : 'text-neutral-400'
                            }`}
                          >
                            {row.item.completed
                              ? `${formatPages(row.item.pages)} صفحة`
                              : 'غير مسجل'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-6 text-center rounded-2xl bg-[#F7F8FA] border border-dashed border-neutral-300 px-4">
                      <p className="text-sm font-medium text-neutral-700">
                        لم يتم تسجيل ورد في هذا اليوم
                      </p>
                      <p className="text-xs text-neutral-500 mt-1">
                        يمكنك النقر على زر «تسجيل هذا اليوم» لإضافة إنجازك.
                      </p>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        ) : (
          /* Student History Tab — Single Page with Week Navigator & Monthly Calendar */
          <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
            {/* Top Header */}
            <div className="p-5 sm:p-6 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h1 className="font-display text-lg sm:text-xl font-bold text-[#0D1117]">
                  سجل أيامي
                </h1>
                <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                  إجمالي الأيام المسجلة: {studentEntries.length} يوم · المجموع{' '}
                  {formatPages(stats.totalPages)} صفحة
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setCalendarYear(todayDateObj.getFullYear());
                    setCalendarMonth(todayDateObj.getMonth());
                    setIsCalendarOpen(true);
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl border border-neutral-200 hover:border-[#0D1117] bg-[#F7F8FA] hover:bg-white text-xs sm:text-sm font-semibold text-[#0D1117] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Calendar size={16} className="text-[#E65300]" />
                  <span>التقويم</span>
                  {activeWeek.unloggedDaysCount > 0 && (
                    <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openWirdModal(todayISO)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus size={16} />
                  <span>تسجيل الورد</span>
                </button>
              </div>
            </div>

            {/* Week Navigator Bar */}
            <div className="px-4 sm:px-6 py-4 bg-[#F7F8FA] border-b border-neutral-200 space-y-3">
              <div className="flex items-center justify-between gap-2 sm:gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setWeekOffset((prev) => prev + 1);
                    setHighlightedDate(null);
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] text-xs font-semibold text-[#0D1117] flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  aria-label="الأسبوع السابق"
                >
                  <ChevronRight size={16} />
                  <span className="hidden sm:inline">الأسبوع السابق</span>
                </button>

                <div className="text-center min-w-0">
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <h2 className="font-display text-sm sm:text-base font-bold text-[#0D1117]">
                      {activeWeek.title}
                    </h2>
                    {weekOffset > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setWeekOffset(0);
                          setHighlightedDate(null);
                        }}
                        className="text-[11px] font-semibold text-[#E65300] hover:underline cursor-pointer"
                      >
                        العودة للحالي
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-neutral-500 tabular-nums mt-0.5">
                    {activeWeek.rangeLabel}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={weekOffset === 0}
                  onClick={() => {
                    setWeekOffset((prev) => Math.max(0, prev - 1));
                    setHighlightedDate(null);
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] disabled:opacity-40 disabled:hover:border-neutral-200 disabled:cursor-not-allowed text-xs font-semibold text-[#0D1117] flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  aria-label="الأسبوع التالي"
                >
                  <span className="hidden sm:inline">الأسبوع التالي</span>
                  <ChevronLeft size={16} />
                </button>
              </div>

              {/* Compact Week Stats Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-neutral-200/80 text-xs text-neutral-600 tabular-nums">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    المسجل:{' '}
                    <strong className="text-[#0D1117]">
                      {activeWeek.loggedDaysCount} من {activeWeek.dates.length} أيام
                    </strong>
                  </span>
                  {activeWeek.unloggedDaysCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                      <AlertCircle size={13} />
                      <span>{activeWeek.unloggedDaysCount} لم يُسجّل</span>
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>حفظ {formatPages(activeWeek.hifzPages)} ص</span>
                  <span aria-hidden="true">·</span>
                  <span>مراجعة {formatPages(activeWeek.reviewPages)} ص</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#0D1117]">
                    الإجمالي {formatPages(activeWeek.totalPages)} صفحة
                  </span>
                </div>
              </div>
            </div>

            {/* Desktop Table for Active Week */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-white text-xs font-semibold text-neutral-500">
                    <th className="py-3.5 px-5">اليوم والتاريخ</th>
                    <th className="py-3.5 px-4">الحفظ</th>
                    <th className="py-3.5 px-4">الضبط</th>
                    <th className="py-3.5 px-4">المراجعة الكبرى</th>
                    <th className="py-3.5 px-4">المراجعة الصغرى</th>
                    <th className="py-3.5 px-4">الإجمالي</th>
                    <th className="py-3.5 px-5 text-left">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {activeWeek.dates.map((dateStr) => {
                    const entry = getEntryForDate(student.id, dateStr);
                    const total = entry ? getEntryTotalPages(entry) : 0;
                    const isUnlogged = total <= 0;
                    const isHighlighted = highlightedDate === dateStr;
                    return (
                      <tr
                        key={dateStr}
                        className={`transition-colors ${
                          isHighlighted
                            ? 'bg-orange-50/70'
                            : 'hover:bg-[#F7F8FA]/80'
                        }`}
                      >
                        <td className="py-3.5 px-5 font-medium text-[#0D1117] whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                isUnlogged ? 'bg-amber-500' : 'bg-emerald-600'
                              }`}
                              title={isUnlogged ? 'لم يُسجّل' : 'تم التسجيل'}
                            />
                            <span>{formatArabicDateFull(dateStr)}</span>
                            {dateStr === todayISO && (
                              <span className="text-xs text-[#E65300] font-semibold">
                                (اليوم)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <StudentHistoryCell item={entry?.hifz} />
                        </td>
                        <td className="py-3.5 px-4">
                          <StudentHistoryCell item={entry?.dabt} />
                        </td>
                        <td className="py-3.5 px-4">
                          <StudentHistoryCell item={entry?.majorReview} />
                        </td>
                        <td className="py-3.5 px-4">
                          <StudentHistoryCell item={entry?.minorReview} />
                        </td>
                        <td className="py-3.5 px-4 font-bold tabular-nums">
                          {total > 0 ? (
                            <span className="text-[#0D1117]">
                              {formatPages(total)} صفحة
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                              <AlertCircle size={13} />
                              <span>لم يُسجّل</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-left">
                          <button
                            type="button"
                            onClick={() => openWirdModal(dateStr)}
                            className="text-xs font-semibold text-[#E65300] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            {entry ? 'تعديل' : 'تسجيل'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List for Active Week */}
            <div className="md:hidden divide-y divide-neutral-100">
              {activeWeek.dates.map((dateStr) => {
                const entry = getEntryForDate(student.id, dateStr);
                const total = entry ? getEntryTotalPages(entry) : 0;
                const isUnlogged = total <= 0;
                const isHighlighted = highlightedDate === dateStr;
                const reviewTotal = entry ? getEntryReviewPages(entry) : 0;
                const ranges = entry
                  ? [
                      entry.hifz.completed &&
                        formatWirdCategoryRange(entry.hifz) &&
                        `الحفظ: ${formatWirdCategoryRange(entry.hifz)}`,
                      entry.dabt.completed &&
                        formatWirdCategoryRange(entry.dabt) &&
                        `الضبط: ${formatWirdCategoryRange(entry.dabt)}`,
                      entry.majorReview.completed &&
                        formatWirdCategoryRange(entry.majorReview) &&
                        `الكبرى: ${formatWirdCategoryRange(entry.majorReview)}`,
                      entry.minorReview.completed &&
                        formatWirdCategoryRange(entry.minorReview) &&
                        `الصغرى: ${formatWirdCategoryRange(entry.minorReview)}`,
                    ].filter((x): x is string => Boolean(x))
                  : [];

                return (
                  <div
                    key={dateStr}
                    className={`p-4 flex items-start justify-between gap-3 ${
                      isHighlighted ? 'bg-orange-50/70' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#0D1117]">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isUnlogged ? 'bg-amber-500' : 'bg-emerald-600'
                          }`}
                        />
                        <span>
                          {formatArabicDateShort(dateStr)}
                          <span className="text-neutral-500 font-normal mr-1.5">
                            ({getArabicDayShort(dateStr)})
                          </span>
                        </span>
                        {dateStr === todayISO && (
                          <span className="text-xs text-[#E65300] font-semibold">
                            · اليوم
                          </span>
                        )}
                      </div>
                      {entry && total > 0 ? (
                        <>
                          {ranges.length > 0 && (
                            <div className="text-xs text-[#0D1117] font-medium leading-relaxed">
                              {ranges.join(' · ')}
                            </div>
                          )}
                          <div className="text-xs text-neutral-500 tabular-nums">
                            حفظ{' '}
                            {formatPages(
                              entry.hifz.completed ? entry.hifz.pages : 0
                            )}
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            مراجعة {formatPages(reviewTotal)}
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-semibold text-emerald-800">
                              الإجمالي {formatPages(total)} صفحة
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                          <AlertCircle size={13} />
                          <span>لم يُسجّل</span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openWirdModal(dateStr)}
                      className="min-h-[38px] px-3 rounded-xl border border-neutral-200 text-xs font-semibold text-[#0D1117] hover:border-[#E65300] hover:text-[#E65300] transition-colors cursor-pointer shrink-0"
                    >
                      {entry ? 'تعديل' : 'تسجيل'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Monthly Calendar Modal showing logged vs. unlogged days */}
      {isCalendarOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0D1117]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="التقويم الشهري لسجل الأيام"
          onClick={() => setIsCalendarOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-neutral-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calendar size={18} className="text-[#E65300]" />
                <h2 className="font-display text-base font-bold text-[#0D1117]">
                  تقويم الإنجاز الشهري
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCalendarOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-neutral-100 flex items-center justify-center text-neutral-500 cursor-pointer"
                aria-label="إغلاق التقويم"
              >
                <X size={18} />
              </button>
            </div>

            {/* Month Switcher */}
            <div className="px-5 py-3.5 bg-[#F7F8FA] border-b border-neutral-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => shiftCalendarMonth(-1)}
                className="w-9 h-9 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] flex items-center justify-center text-[#0D1117] cursor-pointer"
                aria-label="الشهر السابق"
              >
                <ChevronRight size={17} />
              </button>
              <div className="text-center">
                <div className="font-display text-sm font-bold text-[#0D1117]">
                  {formatArabicMonthYear(calendarYear, calendarMonth)}
                </div>
                {monthUnloggedCount > 0 && (
                  <div className="text-[11px] text-amber-700 font-medium mt-0.5 tabular-nums">
                    {monthUnloggedCount} يوم لم يُسجّل في هذا الشهر
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={isCurrentCalendarMonth}
                onClick={() => shiftCalendarMonth(1)}
                className="w-9 h-9 rounded-xl bg-white border border-neutral-200 hover:border-[#0D1117] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[#0D1117] cursor-pointer"
                aria-label="الشهر التالي"
              >
                <ChevronLeft size={17} />
              </button>
            </div>

            {/* Calendar Grid */}
            <div className="p-4 sm:p-5">
              <div className="grid grid-cols-7 gap-1 mb-2 text-center text-[11px] font-semibold text-neutral-500">
                <span>أحد</span>
                <span>إثنين</span>
                <span>ثلاثاء</span>
                <span>أربعاء</span>
                <span>خميس</span>
                <span>جمعة</span>
                <span>سبت</span>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell, i) => {
                  if (!cell.iso || cell.dayNumber === null) {
                    return <div key={`empty-${i}`} className="h-11" />;
                  }

                  const isFuture = cell.iso > todayISO;
                  const isToday = cell.iso === todayISO;
                  const isLogged = loggedDateSet.has(cell.iso);
                  const isUnlogged = !isFuture && !isLogged;
                  const isInActiveWeek = activeWeek.dates.includes(cell.iso);

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={isFuture}
                      onClick={() => handleCalendarDaySelect(cell.iso!)}
                      className={`h-11 rounded-xl flex flex-col items-center justify-center relative text-xs font-bold tabular-nums transition-all border ${
                        isFuture
                          ? 'bg-neutral-50 text-neutral-300 border-transparent cursor-not-allowed'
                          : isLogged
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:border-emerald-400 cursor-pointer'
                          : 'bg-amber-50/70 text-amber-950 border-amber-200 hover:border-[#E65300] cursor-pointer'
                      } ${isToday ? 'ring-2 ring-[#0D1117] ring-offset-1' : ''} ${
                        isInActiveWeek && !isToday
                          ? 'outline outline-1 outline-[#E65300]/50'
                          : ''
                      }`}
                      title={
                        isFuture
                          ? 'يوم قادم'
                          : isLogged
                          ? `${formatArabicDateFull(cell.iso)} — تم التسجيل`
                          : `${formatArabicDateFull(cell.iso)} — لم يُسجّل`
                      }
                    >
                      <span>{cell.dayNumber}</span>
                      {!isFuture && (
                        <span
                          className={`text-[10px] leading-none mt-0.5 font-extrabold ${
                            isLogged ? 'text-emerald-700' : 'text-amber-600'
                          }`}
                        >
                          {isLogged ? '✓' : '!'}
                        </span>
                      )}
                      {isUnlogged && (
                        <span className="sr-only">لم يُسجّل</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="mt-4 pt-3.5 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold flex items-center justify-center text-[10px]">
                      ✓
                    </span>
                    <span>مسجّل</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-md bg-amber-50 border border-amber-200 text-amber-600 font-extrabold flex items-center justify-center text-[10px]">
                      !
                    </span>
                    <span>لم يُسجّل</span>
                  </span>
                </div>
                <span className="text-neutral-400">اضغط على أي يوم للانتقال لأسبوعه</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="التنقل السفلي"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-neutral-200 pb-safe"
      >
        <div className="grid grid-cols-3 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeTab === 'home'
                ? 'text-[#E65300] font-semibold'
                : 'text-neutral-500'
            }`}
          >
            <Home size={20} />
            <span className="text-[11px]">الرئيسية</span>
          </button>

          <button
            type="button"
            onClick={() => openWirdModal(todayISO)}
            className="min-h-[48px] flex flex-col items-center justify-center gap-1 text-[#0D1117] cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-[#E65300] text-white flex items-center justify-center">
              <Plus size={20} />
            </span>
            <span className="text-[11px] font-semibold text-[#E65300]">
              تسجيل الورد
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeTab === 'history'
                ? 'text-[#E65300] font-semibold'
                : 'text-neutral-500'
            }`}
          >
            <CalendarDays size={20} />
            <span className="text-[11px]">سجل أيامي</span>
          </button>
        </div>
      </nav>

      {/* Wird Recording Modal */}
      <WirdRecordModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialDate={modalDate}
        existingEntryForDate={(d) => getEntryForDate(student.id, d)}
        onSubmit={handleWirdSubmit}
      />
    </div>
  );
}

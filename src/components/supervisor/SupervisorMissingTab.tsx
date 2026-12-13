/**
 * تبويب «لم يسجلوا بعد» (قبل الإغلاق) / «غير ملتزمين هذا الأسبوع» (بعد الإغلاق):
 * - قبل الإغلاق: مقسّم إلى «انقطعوا» (الأطول انقطاعاً أولاً) و«لم يبدؤوا بعد»، مع بحث وتحديد متعدد وزر «تذكير» وشريط سفلي ثابت «تذكير للمحدّدين».
 * - بعد الإغلاق: عمود «آخر تسجيل» وفرز بآخر تسجيل وزر «تواصل» (اتصال / واتساب لولي الأمر)، دون زر السماح بالتسجيل المتأخر (متاح للدعم الفني فقط).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  Check,
  CheckCircle2,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { StudentProfile } from '../../types';
import { DayRecordingStatus, WeekClosingSummary } from '../../utils/wirdDeadline';
import {
  formatArabicDateFull,
  formatArabicDateShort,
  formatArabicStudents,
  formatDaysAgoArabic,
} from '../../utils/wirdFormat';
import { SupervisorStudentRow } from '../../utils/supervisorStats';

type ClosedSortMode = 'last-oldest' | 'last-newest' | 'name';

interface SupervisorMissingTabProps {
  missingStudents: SupervisorStudentRow[];
  nonCompliantWeekStudents: SupervisorStudentRow[];
  referenceDate: string;
  referenceDayStatus: DayRecordingStatus;
  weekSummary: WeekClosingSummary;
  onOpenSchedule: (studentId: string) => void;
  onSendInAppReminder: (students: StudentProfile[]) => Promise<void>;
}

function buildWhatsAppReminderUrl(names: string[], dateLabel: string): string {
  const greeting =
    names.length === 1
      ? `السلام عليكم ${names[0]}، تذكير لطيف بتسجيل وردك القرآني (${dateLabel}) في تطبيق ورد قبل إغلاق الأسبوع.`
      : `السلام عليكم، تذكير لطيف للطلاب بتسجيل الورد القرآني (${dateLabel}) في تطبيق ورد قبل إغلاق الأسبوع.`;
  return `https://wa.me/?text=${encodeURIComponent(greeting)}`;
}

function buildGuardianWhatsAppUrl(studentName: string, loggedDays: number): string {
  const msg = `السلام عليكم ولي أمر الطالب ${studentName}، نحيطكم علماً بأن الطالب سجّل ${loggedDays} من 4 أيام في الورد القرآني هذا الأسبوع. نرجو متابعته وتشجيعه.`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

// تبويب «المتأخرون»: الطلاب الذين لم يسجّلوا وردهم في اليوم المختار
export function SupervisorMissingTab({
  missingStudents,
  nonCompliantWeekStudents,
  referenceDate,
  referenceDayStatus,
  weekSummary,
  onOpenSchedule,
  onSendInAppReminder,
}: SupervisorMissingTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [closedSort, setClosedSort] = useState<ClosedSortMode>('last-oldest');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [openContactId, setOpenContactId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openContactId) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpenContactId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [openContactId]);

  const isClosed = weekSummary.isCurrentWeekClosed;
  const isRestDay = referenceDayStatus === 'rest';

  // قبل الإغلاق: في يوم الراحة نتابع غير المكتملين أسبوعياً، وفي أيام التسجيل نتابع غير المسجلين لليوم
  const baseRows = isClosed
    ? nonCompliantWeekStudents
    : isRestDay
      ? nonCompliantWeekStudents
      : missingStudents;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return baseRows;
    return baseRows.filter((row) => row.student.name.toLowerCase().includes(q));
  }, [baseRows, searchQuery]);

  // تقسيم القائمة قبل الإغلاق إلى «انقطعوا» (الأطول انقطاعاً أولاً) و«لم يبدؤوا بعد»
  const { droppedOffRows, neverStartedRows } = useMemo(() => {
    const dropped: SupervisorStudentRow[] = [];
    const never: SupervisorStudentRow[] = [];
    for (const row of filteredRows) {
      if (row.daysSinceLastLog !== null) {
        dropped.push(row);
      } else {
        never.push(row);
      }
    }
    dropped.sort((a, b) => {
      const diff = (b.daysSinceLastLog ?? 0) - (a.daysSinceLastLog ?? 0);
      if (diff !== 0) return diff;
      return a.student.name.localeCompare(b.student.name, 'ar');
    });
    never.sort((a, b) => a.student.name.localeCompare(b.student.name, 'ar'));
    return { droppedOffRows: dropped, neverStartedRows: never };
  }, [filteredRows]);

  // فرز قائمة ما بعد الإغلاق بآخر تسجيل أو الاسم
  const sortedClosedRows = useMemo(() => {
    const list = [...filteredRows];
    list.sort((a, b) => {
      if (closedSort === 'name') {
        return a.student.name.localeCompare(b.student.name, 'ar');
      }
      const dateA = a.stats.lastLoggedDate;
      const dateB = b.stats.lastLoggedDate;
      if (closedSort === 'last-oldest') {
        // لم يبدأ أبداً أولاً ثم الأقدم تاريخاً
        if (!dateA && !dateB) {
          return a.student.name.localeCompare(b.student.name, 'ar');
        }
        if (!dateA) return -1;
        if (!dateB) return 1;
        const cmp = dateA.localeCompare(dateB);
        if (cmp !== 0) return cmp;
        return a.student.name.localeCompare(b.student.name, 'ar');
      }
      // الأحدث تسجيلاً أولاً، ومن لم يبدأ في النهاية
      if (!dateA && !dateB) {
        return a.student.name.localeCompare(b.student.name, 'ar');
      }
      if (!dateA) return 1;
      if (!dateB) return -1;
      const cmp = dateB.localeCompare(dateA);
      if (cmp !== 0) return cmp;
      return a.student.name.localeCompare(b.student.name, 'ar');
    });
    return list;
  }, [filteredRows, closedSort]);

  const selectedStudents = useMemo(
    () => filteredRows.filter((r) => selectedIds.has(r.student.id)).map((r) => r.student),
    [filteredRows, selectedIds],
  );

  const allFilteredSelected =
    filteredRows.length > 0 && selectedStudents.length === filteredRows.length;

  const toggleSelect = (studentId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredRows.map((r) => r.student.id)));
    }
  };

  const handleSingleRemind = async (student: StudentProfile) => {
    setRemindingId(student.id);
    try {
      await onSendInAppReminder([student]);
    } finally {
      setRemindingId(null);
    }
  };

  const handleBulkRemind = async () => {
    if (selectedStudents.length === 0) return;
    setBulkBusy(true);
    try {
      await onSendInAppReminder(selectedStudents);
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const dateLabel = isRestDay ? 'أيام الأسبوع' : formatArabicDateFull(referenceDate);

  const renderContactAction = (row: SupervisorStudentRow) => {
    const isOpen = openContactId === row.student.id;
    return (
      <div className="relative inline-block" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-haspopup="menu"
          onClick={() => setOpenContactId(isOpen ? null : row.student.id)}
          className="min-h-[36px] px-3 rounded-xl border border-neutral-200 hover:border-[#E65300] bg-white text-xs font-semibold text-[#0D1117] hover:text-[#E65300] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Phone size={13} />
          <span>تواصل</span>
        </button>

        {isOpen && (
          <div
            role="menu"
            className="absolute left-0 top-full mt-1 w-44 rounded-xl bg-white border border-neutral-200 shadow-lg p-1 z-30"
          >
            <a
              role="menuitem"
              href={buildGuardianWhatsAppUrl(row.student.name, row.weekMetrics.loggedDays)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpenContactId(null)}
              className="w-full min-h-[38px] px-2.5 rounded-lg text-right text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
            >
              <MessageCircle size={14} />
              <span>واتساب ولي الأمر</span>
            </a>
            <a
              role="menuitem"
              href="tel:"
              onClick={() => setOpenContactId(null)}
              className="w-full min-h-[38px] px-2.5 rounded-lg text-right text-xs font-semibold text-[#0D1117] hover:bg-[#F7F8FA] flex items-center gap-2"
            >
              <Phone size={14} className="text-neutral-500" />
              <span>اتصال بولي الأمر</span>
            </a>
          </div>
        )}
      </div>
    );
  };

  const renderOpenRow = (row: SupervisorStudentRow) => {
    const isChecked = selectedIds.has(row.student.id);
    const isReminding = remindingId === row.student.id;

    return (
      <div
        key={row.student.id}
        role="button"
        tabIndex={0}
        onClick={() => onOpenSchedule(row.student.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenSchedule(row.student.id);
          }
        }}
        className="px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F7F8FA]/80 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={isChecked}
            aria-label={`تحديد ${row.student.name}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleSelect(row.student.id);
            }}
            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isChecked
                ? 'bg-[#E65300] border-[#E65300] text-white'
                : 'bg-white border-neutral-300 hover:border-[#E65300]'
            }`}
          >
            {isChecked && <Check size={13} strokeWidth={3} />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-[#0D1117] truncate">{row.student.name}</div>
            <div className="text-xs text-neutral-500 mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {row.daysSinceLastLog !== null ? (
                <span>
                  آخر تسجيل:{' '}
                  <strong className="font-medium text-neutral-700">
                    {formatDaysAgoArabic(row.daysSinceLastLog)}
                  </strong>
                </span>
              ) : (
                <span className="text-neutral-400">لم يبدأ التسجيل بعد</span>
              )}
            </div>
          </div>
        </div>

        <div
          className="flex items-center gap-2 shrink-0 flex-wrap"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            disabled={isReminding}
            onClick={() => handleSingleRemind(row.student)}
            className="min-h-[36px] px-3 rounded-xl bg-[#FFF3EC] hover:bg-[#FFE4D4] disabled:opacity-60 text-xs font-bold text-[#E65300] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Bell size={13} />
            <span>{isReminding ? 'جارٍ الإرسال...' : 'تذكير'}</span>
          </button>
          <a
            href={buildWhatsAppReminderUrl([row.student.name], dateLabel)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`إرسال تذكير واتساب إلى ${row.student.name}`}
            className="min-h-[36px] px-2.5 rounded-xl border border-neutral-200 hover:border-emerald-600 bg-white text-xs font-semibold text-emerald-700 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <MessageCircle size={14} />
            <span className="hidden sm:inline">واتساب</span>
          </a>
        </div>
      </div>
    );
  };

  return (
    <div ref={containerRef} className={selectedStudents.length > 0 && !isClosed ? 'pb-20' : ''}>
      <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-x-clip">
        <div className="p-4 sm:p-5 border-b border-neutral-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1117]">
                {isClosed ? 'غير ملتزمين هذا الأسبوع' : 'لم يسجلوا بعد'}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                {formatArabicStudents(baseRows.length)}
                {isClosed
                  ? ' لم يكملوا 4 أيام قبل إغلاق الأسبوع'
                  : isRestDay
                    ? ' · اليوم راحة (المتابعة لأيام الأسبوع الأحد–الأربعاء)'
                    : ` · ${formatArabicDateFull(referenceDate)}`}
              </p>
            </div>

            {!isClosed && filteredRows.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAll}
                className="min-h-[36px] px-3 rounded-xl border border-neutral-200 hover:border-[#E65300] bg-[#F7F8FA] text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
              >
                {allFilteredSelected ? 'إلغاء التحديد' : `تحديد الكل (${filteredRows.length})`}
              </button>
            )}
          </div>

          {/* شريط البحث (+ فرز بآخر تسجيل بعد إغلاق الأسبوع) */}
          {baseRows.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث باسم الطالب..."
                  className="w-full min-h-[42px] pr-10 pl-3.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-sm text-[#0D1117] placeholder:text-neutral-400 focus:bg-white focus:border-[#E65300]"
                />
              </div>

              {isClosed && (
                <div className="relative sm:w-56 shrink-0">
                  <ArrowUpDown
                    size={14}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                  />
                  <select
                    aria-label="فرز حسب آخر تسجيل"
                    value={closedSort}
                    onChange={(e) => setClosedSort(e.target.value as ClosedSortMode)}
                    className="w-full min-h-[42px] pr-9 pl-3 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-xs font-semibold text-[#0D1117] focus:bg-white focus:border-[#E65300] cursor-pointer"
                  >
                    <option value="last-oldest">فرز: آخر تسجيل (الأقدم أولاً)</option>
                    <option value="last-newest">فرز: آخر تسجيل (الأحدث أولاً)</option>
                    <option value="name">فرز: بالاسم</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {baseRows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 size={24} />
            </div>
            <h3 className="font-display text-base font-bold text-[#0D1117]">
              {isClosed ? 'التزم جميع الطلاب هذا الأسبوع ✓' : 'أتمّ جميع الطلاب تسجيل وردهم ✓'}
            </h3>
            <p className="text-xs text-neutral-500">
              {isRestDay
                ? 'اليوم يوم راحة ولا يُحسب أحد مقصّراً.'
                : 'لا يوجد أي طالب متبقٍ في القائمة.'}
            </p>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            لا توجد نتائج مطابقة للبحث.
          </div>
        ) : isClosed ? (
          <>
            {/* عرض سطح المكتب بعد إغلاق الأسبوع: جدول بعمود «آخر تسجيل» وزر «تواصل» */}
            <div className="hidden sm:block">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-[#F7F8FA] text-xs font-semibold text-neutral-600">
                    <th className="py-3 px-5">الطالب</th>
                    <th className="py-3 px-3">التزام الأسبوع</th>
                    <th className="py-3 px-3">آخر تسجيل</th>
                    <th className="py-3 px-5 text-left">تواصل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {sortedClosedRows.map((row) => (
                    <tr
                      key={row.student.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenSchedule(row.student.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenSchedule(row.student.id);
                        }
                      }}
                      className="hover:bg-[#F7F8FA]/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 font-bold text-[#0D1117]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{row.student.name}</span>
                          {row.weekHasLateException && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-800 inline-flex items-center gap-1">
                              <ShieldCheck size={11} />
                              <span>استثناء مفعّل</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-xs font-semibold text-[#0D1117] tabular-nums whitespace-nowrap">
                        سجّل {row.weekMetrics.loggedDays} من 4
                      </td>
                      <td className="py-3.5 px-3 text-xs tabular-nums whitespace-nowrap">
                        {row.stats.lastLoggedDate && row.daysSinceLastLog !== null ? (
                          <div>
                            <span className="font-medium text-neutral-700">
                              {formatDaysAgoArabic(row.daysSinceLastLog)}
                            </span>
                            <span className="text-neutral-400 mr-1.5">
                              ({formatArabicDateShort(row.stats.lastLoggedDate)})
                            </span>
                          </div>
                        ) : (
                          <span className="text-neutral-400">لم يبدأ بعد</span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-left">{renderContactAction(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* عرض الهاتف بعد إغلاق الأسبوع */}
            <div className="sm:hidden divide-y divide-neutral-100">
              {sortedClosedRows.map((row) => (
                <div
                  key={row.student.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenSchedule(row.student.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenSchedule(row.student.id);
                    }
                  }}
                  className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F7F8FA]/80 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-bold text-[#0D1117] truncate">
                        {row.student.name}
                      </span>
                      {row.weekHasLateException && (
                        <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-800 inline-flex items-center gap-0.5">
                          <ShieldCheck size={10} />
                          <span>استثناء</span>
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-500 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-[#0D1117]">
                        سجّل {row.weekMetrics.loggedDays} من 4
                      </span>
                      <span className="text-neutral-300" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        آخر تسجيل:{' '}
                        {row.daysSinceLastLog !== null
                          ? formatDaysAgoArabic(row.daysSinceLastLog)
                          : 'لم يبدأ بعد'}
                      </span>
                    </div>
                  </div>
                  {renderContactAction(row)}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div>
            {/* المجموعة 1: انقطعوا (مرتبون بالأطول انقطاعاً) */}
            {droppedOffRows.length > 0 && (
              <div>
                <div className="px-4 py-2 sm:px-5 bg-[#F7F8FA] border-b border-neutral-200/80 text-xs font-bold text-neutral-600 flex items-center justify-between">
                  <span>انقطعوا</span>
                  <span className="tabular-nums text-neutral-400">
                    {formatArabicStudents(droppedOffRows.length)}
                  </span>
                </div>
                <div className="divide-y divide-neutral-100">
                  {droppedOffRows.map(renderOpenRow)}
                </div>
              </div>
            )}

            {/* المجموعة 2: لم يبدؤوا بعد */}
            {neverStartedRows.length > 0 && (
              <div>
                <div
                  className={`px-4 py-2 sm:px-5 bg-[#F7F8FA] border-b border-neutral-200/80 text-xs font-bold text-neutral-600 flex items-center justify-between ${
                    droppedOffRows.length > 0 ? 'border-t' : ''
                  }`}
                >
                  <span>لم يبدؤوا بعد</span>
                  <span className="tabular-nums text-neutral-400">
                    {formatArabicStudents(neverStartedRows.length)}
                  </span>
                </div>
                <div className="divide-y divide-neutral-100">
                  {neverStartedRows.map(renderOpenRow)}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* شريط سفلي ثابت لتذكير المحدّدين (قبل الإغلاق فقط) */}
      {!isClosed && selectedStudents.length > 0 && (
        <div className="fixed left-0 right-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-4 z-30 px-4">
          <div className="max-w-2xl mx-auto rounded-2xl bg-[#0D1117] text-white shadow-xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-semibold tabular-nums truncate">
              تم تحديد {formatArabicStudents(selectedStudents.length)}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkRemind}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bell size={14} />
                <span>
                  {bulkBusy ? 'جارٍ الإرسال...' : `تذكير للمحدّدين (${selectedStudents.length})`}
                </span>
              </button>

              <a
                href={buildWhatsAppReminderUrl(
                  selectedStudents.map((s) => s.name),
                  dateLabel,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <MessageCircle size={14} />
                <span>واتساب</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

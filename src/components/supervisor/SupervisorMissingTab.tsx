/**
 * تبويب «لم يسجلوا» الأسبوعي الشامل في لوحة المشرف:
 * يعرض كل طالب لديه أيام غير مسجّلة خلال الأسبوع، وتحت اسمه الأيام المحدّدة التي لم يسجّلها
 * مع إرسال تذكير فوري يصل لهاتف الطالب حتى عند إغلاق التطبيق، وأيقونة واتساب للتواصل السريع.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Bell, Check, CheckCircle2, Phone, Search, ShieldCheck } from 'lucide-react';
import { WeekClosingSummary } from '../../utils/wirdDeadline';
import {
  formatArabicDateShort,
  formatArabicDays,
  formatArabicStudents,
  formatDaysAgoArabic,
  getArabicDayName,
} from '../../utils/wirdFormat';
import { SupervisorStudentRow } from '../../utils/supervisorStats';

type ClosedSortMode = 'missing-most' | 'last-oldest' | 'last-newest' | 'name';

interface SupervisorMissingTabProps {
  weeklyMissingStudents: SupervisorStudentRow[];
  weekRequiredDates: string[];
  weekSummary: WeekClosingSummary;
  isWeekClosed?: boolean;
  onOpenSchedule: (studentId: string) => void;
  onSendReminder: (rows: SupervisorStudentRow[]) => Promise<void>;
}

function WhatsAppIcon({ className = 'w-[18px] h-[18px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.031 2C6.504 2 2.008 6.495 2.008 12.022c0 1.766.461 3.49 1.337 5.01L2 22l5.107-1.339a9.975 9.975 0 0 0 4.924 1.298h.004c5.526 0 10.023-4.496 10.023-10.022A9.96 9.96 0 0 0 19.12 4.94 9.956 9.956 0 0 0 12.031 2Zm5.844 14.234c-.247.694-1.44 1.326-1.997 1.409-.513.077-1.163.109-1.877-.118-.434-.138-.99-.322-1.703-.63-2.996-1.294-4.953-4.316-5.103-4.515-.15-.199-1.219-1.622-1.219-3.095 0-1.473.77-2.198 1.044-2.498.274-.299.598-.374.797-.374.2 0 .399.002.573.01.184.009.431-.07.674.514.249.599.848 2.072.923 2.222.075.15.125.324.025.524-.1.199-.15.324-.299.499-.15.174-.315.39-.449.524-.15.149-.306.312-.131.611.174.299.776 1.281 1.667 2.076 1.145 1.021 2.111 1.338 2.41 1.488.299.15.474.125.648-.075.174-.199.748-.873.947-1.172.2-.3.399-.249.673-.15.274.1 1.745.823 2.044.973.299.15.499.224.573.349.075.125.075.723-.172 1.417Z" />
    </svg>
  );
}

function isFullWeekMissing(dates: string[]): boolean {
  return dates.length >= 4;
}

function formatMissingDaysList(dates: string[]): string {
  return dates
    .map((d) => getArabicDayName(d))
    .filter(Boolean)
    .join(' · ');
}

function formatMissingDaysSentence(dates: string[]): string {
  const names = dates.map((d) => getArabicDayName(d)).filter(Boolean);
  if (names.length === 0) return 'أيام هذا الأسبوع';
  if (names.length >= 4) return 'الأسبوع كاملًا';
  if (names.length === 1) return `يوم ${names[0]}`;
  return `الأيام: ${names.join('، ')}`;
}

function buildWhatsAppReminderUrl(rows: SupervisorStudentRow[]): string {
  if (rows.length === 1) {
    const row = rows[0];
    const daysPhrase = formatMissingDaysSentence(row.weekMissingDates);
    const greeting = `السلام عليكم ${row.student.name}، تذكير لطيف بتسجيل وردك القرآني (${daysPhrase}) في تطبيق ورد قبل إغلاق الأسبوع.`;
    return `https://wa.me/?text=${encodeURIComponent(greeting)}`;
  }
  const greeting =
    'السلام عليكم، تذكير لطيف بتسجيل أيام الورد القرآني المتبقية لهذا الأسبوع في تطبيق ورد قبل إغلاق الأسبوع.';
  return `https://wa.me/?text=${encodeURIComponent(greeting)}`;
}

function buildGuardianWhatsAppUrl(row: SupervisorStudentRow): string {
  const daysPhrase = formatMissingDaysSentence(row.weekMissingDates);
  const msg = `السلام عليكم ولي أمر الطالب ${row.student.name}، نحيطكم علماً بأن الطالب لم يسجّل ورده القرآني لهذا الأسبوع في ${daysPhrase} (سجّل ${row.weekMetrics.loggedDays} من 4 أيام). نرجو متابعته وتشجيعه.`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

// تبويب «لم يسجلوا»: الطلاب الذين لديهم أيام غير مسجّلة في الأسبوع، مع التذكير والتواصل
export function SupervisorMissingTab({
  weeklyMissingStudents,
  weekRequiredDates,
  weekSummary,
  isWeekClosed,
  onOpenSchedule,
  onSendReminder,
}: SupervisorMissingTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [closedSort, setClosedSort] = useState<ClosedSortMode>('missing-most');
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

  const isClosed = isWeekClosed ?? weekSummary.isCurrentWeekClosed;
  const requiredDaysCount = weekRequiredDates.length;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return weeklyMissingStudents;
    return weeklyMissingStudents.filter((row) => row.student.name.toLowerCase().includes(q));
  }, [weeklyMissingStudents, searchQuery]);

  // تقسيم القائمة الأسبوعية إلى «انقطعوا» (الأكثر أياماً غير مسجلة ثم الأطول انقطاعاً) و«لم يبدؤوا بعد»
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
      const missingDiff = b.weekMissingDates.length - a.weekMissingDates.length;
      if (missingDiff !== 0) return missingDiff;
      const gapDiff = (b.daysSinceLastLog ?? 0) - (a.daysSinceLastLog ?? 0);
      if (gapDiff !== 0) return gapDiff;
      return a.student.name.localeCompare(b.student.name, 'ar');
    });
    never.sort((a, b) => a.student.name.localeCompare(b.student.name, 'ar'));
    return { droppedOffRows: dropped, neverStartedRows: never };
  }, [filteredRows]);

  // فرز قائمة ما بعد إغلاق الأسبوع
  const sortedClosedRows = useMemo(() => {
    const list = [...filteredRows];
    list.sort((a, b) => {
      if (closedSort === 'name') {
        return a.student.name.localeCompare(b.student.name, 'ar');
      }
      if (closedSort === 'missing-most') {
        const diff = b.weekMissingDates.length - a.weekMissingDates.length;
        if (diff !== 0) return diff;
        return a.student.name.localeCompare(b.student.name, 'ar');
      }
      const dateA = a.stats.lastLoggedDate;
      const dateB = b.stats.lastLoggedDate;
      if (closedSort === 'last-oldest') {
        if (!dateA && !dateB) {
          return a.student.name.localeCompare(b.student.name, 'ar');
        }
        if (!dateA) return -1;
        if (!dateB) return 1;
        const cmp = dateA.localeCompare(dateB);
        if (cmp !== 0) return cmp;
        return a.student.name.localeCompare(b.student.name, 'ar');
      }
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

  const selectedRows = useMemo(
    () => filteredRows.filter((r) => selectedIds.has(r.student.id)),
    [filteredRows, selectedIds],
  );

  const allFilteredSelected =
    filteredRows.length > 0 && selectedRows.length === filteredRows.length;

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

  const handleSingleRemind = async (row: SupervisorStudentRow) => {
    setRemindingId(row.student.id);
    try {
      await onSendReminder([row]);
    } finally {
      setRemindingId(null);
    }
  };

  const handleBulkRemind = async () => {
    if (selectedRows.length === 0) return;
    setBulkBusy(true);
    try {
      await onSendReminder(selectedRows);
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const renderContactAction = (row: SupervisorStudentRow) => {
    const isOpen = openContactId === row.student.id;
    return (
      <div className="relative inline-block" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-haspopup="menu"
          onClick={() => setOpenContactId(isOpen ? null : row.student.id)}
          className="min-h-[38px] px-3 rounded-xl border border-neutral-200 hover:border-[#E65300] bg-white text-xs font-semibold text-[#0D1117] hover:text-[#E65300] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
              href={buildGuardianWhatsAppUrl(row)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpenContactId(null)}
              className="w-full min-h-[40px] px-2.5 rounded-lg text-right text-xs font-semibold text-[#128C7E] hover:bg-emerald-50 flex items-center gap-2"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              <span>رسالة لولي الأمر</span>
            </a>
            <a
              role="menuitem"
              href="tel:"
              onClick={() => setOpenContactId(null)}
              className="w-full min-h-[40px] px-2.5 rounded-lg text-right text-xs font-semibold text-[#0D1117] hover:bg-[#F7F8FA] flex items-center gap-2"
            >
              <Phone size={14} className="text-neutral-500 shrink-0" />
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
    const fullWeekMissing = isFullWeekMissing(row.weekMissingDates);
    const missingDaysText = formatMissingDaysList(row.weekMissingDates);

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
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={isChecked}
            aria-label={`تحديد ${row.student.name}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleSelect(row.student.id);
            }}
            className={`w-5 h-5 mt-0.5 sm:mt-0 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isChecked
                ? 'bg-[#E65300] border-[#E65300] text-white'
                : 'bg-white border-neutral-300 hover:border-[#E65300]'
            }`}
          >
            {isChecked && <Check size={13} strokeWidth={3} />}
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-[#0D1117] truncate">{row.student.name}</span>
              <span className="text-[11px] font-semibold text-neutral-400 tabular-nums">
                · سجّل {row.weekMetrics.loggedDays} من {requiredDaysCount}
              </span>
            </div>

            {fullWeekMissing ? (
              <div className="text-xs font-bold text-red-600 leading-relaxed">لم ينجز شيئًا</div>
            ) : (
              <div className="text-xs leading-relaxed flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="text-neutral-500 font-medium">الأيام غير المسجّلة:</span>
                <span className="font-semibold text-[#C2410C]">{missingDaysText}</span>
              </div>
            )}

            <div className="text-[11px] text-neutral-400 tabular-nums">
              {row.daysSinceLastLog !== null
                ? `آخر تسجيل: ${formatDaysAgoArabic(row.daysSinceLastLog)}`
                : 'لم يبدأ التسجيل بعد'}
            </div>
          </div>
        </div>

        <div
          className="flex items-center gap-2 shrink-0 self-end sm:self-center"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            disabled={isReminding}
            onClick={() => handleSingleRemind(row)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#FFF3EC] hover:bg-[#FFE4D4] disabled:opacity-60 text-xs font-bold text-[#E65300] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Bell size={14} />
            <span>{isReminding ? 'جارٍ الإرسال...' : 'تذكير'}</span>
          </button>

          <a
            href={buildWhatsAppReminderUrl([row])}
            target="_blank"
            rel="noopener noreferrer"
            title={`تذكير ${row.student.name} عبر واتساب`}
            aria-label={`إرسال تذكير واتساب إلى ${row.student.name}`}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 hover:border-[#25D366] hover:bg-emerald-50/70 bg-white text-[#128C7E] inline-flex items-center justify-center transition-colors shrink-0"
          >
            <WhatsAppIcon className="w-[18px] h-[18px]" />
          </a>
        </div>
      </div>
    );
  };

  const requiredWeekRangeText =
    weekRequiredDates.length > 0
      ? weekRequiredDates.map((d) => getArabicDayName(d)).join(' · ')
      : 'الأحد – الأربعاء';

  return (
    <div ref={containerRef} className={selectedRows.length > 0 && !isClosed ? 'pb-20' : ''}>
      <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-x-clip">
        <div className="p-4 sm:p-5 border-b border-neutral-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1117]">
                {isClosed ? 'غير ملتزمين هذا الأسبوع' : 'لم يسجلوا خلال الأسبوع'}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                {formatArabicStudents(weeklyMissingStudents.length)}
              </p>
            </div>

            {!isClosed && filteredRows.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAll}
                className="min-h-[38px] px-3.5 rounded-xl border border-neutral-200 hover:border-[#E65300] bg-[#F7F8FA] text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
              >
                {allFilteredSelected ? 'إلغاء التحديد' : `تحديد الكل (${filteredRows.length})`}
              </button>
            )}
          </div>

          {weeklyMissingStudents.length > 0 && (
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
                <div className="relative sm:w-60 shrink-0">
                  <ArrowUpDown
                    size={14}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                  />
                  <select
                    aria-label="فرز القائمة"
                    value={closedSort}
                    onChange={(e) => setClosedSort(e.target.value as ClosedSortMode)}
                    className="w-full min-h-[42px] pr-9 pl-3 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-xs font-semibold text-[#0D1117] focus:bg-white focus:border-[#E65300] cursor-pointer"
                  >
                    <option value="missing-most">فرز: الأكثر أياماً غير مسجلة</option>
                    <option value="last-oldest">فرز: آخر تسجيل (الأقدم أولاً)</option>
                    <option value="last-newest">فرز: آخر تسجيل (الأحدث أولاً)</option>
                    <option value="name">فرز: بالاسم</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {weeklyMissingStudents.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 size={24} />
            </div>
            <h3 className="font-display text-base font-bold text-[#0D1117]">
              التزم جميع الطلاب خلال هذا الأسبوع ✓
            </h3>
            <p className="text-xs text-neutral-500">
              أتمّ جميع الطلاب تسجيل الأيام المطلوبة ({requiredWeekRangeText}).
            </p>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            لا توجد نتائج مطابقة للبحث.
          </div>
        ) : isClosed ? (
          <>
            {/* عرض سطح المكتب بعد إغلاق الأسبوع */}
            <div className="hidden sm:block">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-[#F7F8FA] text-xs font-semibold text-neutral-600">
                    <th className="py-3 px-5">الطالب والأيام غير المسجّلة</th>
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
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#0D1117]">{row.student.name}</span>
                          {row.weekHasLateException && (
                            <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                              <ShieldCheck size={12} />
                              <span>استثناء مفعّل</span>
                            </span>
                          )}
                        </div>
                        {isFullWeekMissing(row.weekMissingDates) ? (
                          <div className="text-xs mt-0.5 font-bold text-red-600">لم ينجز شيئًا</div>
                        ) : (
                          <div className="text-xs mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                            <span className="text-neutral-500">لم يُسجّل:</span>
                            <span className="font-semibold text-[#C2410C]">
                              {formatMissingDaysList(row.weekMissingDates)}
                            </span>
                          </div>
                        )}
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
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-bold text-[#0D1117] truncate">
                        {row.student.name}
                      </span>
                      {row.weekHasLateException && (
                        <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-0.5">
                          <ShieldCheck size={11} />
                          <span>استثناء</span>
                        </span>
                      )}
                    </div>
                    {isFullWeekMissing(row.weekMissingDates) ? (
                      <div className="text-xs font-bold text-red-600">لم ينجز شيئًا</div>
                    ) : (
                      <div className="text-xs flex flex-wrap items-baseline gap-x-1">
                        <span className="text-neutral-500">لم يُسجّل:</span>
                        <span className="font-semibold text-[#C2410C]">
                          {formatMissingDaysList(row.weekMissingDates)}
                        </span>
                      </div>
                    )}
                    <div className="text-[11px] text-neutral-500 tabular-nums flex flex-wrap items-center gap-x-2">
                      <span>سجّل {row.weekMetrics.loggedDays} من 4</span>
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
            {/* المجموعة 1: لديهم تسجيلات سابقة وتأخروا خلال الأسبوع */}
            {droppedOffRows.length > 0 && (
              <div>
                <div className="px-4 py-2 sm:px-5 bg-[#F7F8FA] border-b border-neutral-200/80 text-xs font-bold text-neutral-600 flex items-center justify-between">
                  <span>لم يكملوا أيام الأسبوع</span>
                  <span className="tabular-nums text-neutral-400">
                    {formatArabicStudents(droppedOffRows.length)}
                  </span>
                </div>
                <div className="divide-y divide-neutral-100">
                  {droppedOffRows.map(renderOpenRow)}
                </div>
              </div>
            )}

            {/* المجموعة 2: لم يبدؤوا التسجيل بعد */}
            {neverStartedRows.length > 0 && (
              <div>
                <div
                  className={`px-4 py-2 sm:px-5 bg-[#F7F8FA] border-b border-neutral-200/80 text-xs font-bold text-neutral-600 flex items-center justify-between ${
                    droppedOffRows.length > 0 ? 'border-t' : ''
                  }`}
                >
                  <span>لم يبدؤوا التسجيل بعد</span>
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
      {!isClosed && selectedRows.length > 0 && (
        <div className="fixed left-0 right-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-4 z-30 px-4">
          <div className="max-w-2xl mx-auto rounded-2xl bg-[#0D1117] text-white shadow-xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-semibold tabular-nums truncate">
              تم تحديد {formatArabicStudents(selectedRows.length)}
              <span className="text-neutral-400 font-normal hidden sm:inline">
                {' '}
                ({formatArabicDays(requiredDaysCount)} هذا الأسبوع)
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkRemind}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bell size={14} />
                <span>
                  {bulkBusy ? 'جارٍ الإرسال...' : `تذكير للمحدّدين (${selectedRows.length})`}
                </span>
              </button>

              <a
                href={buildWhatsAppReminderUrl(selectedRows)}
                target="_blank"
                rel="noopener noreferrer"
                title="إرسال تذكير عبر واتساب"
                aria-label="إرسال تذكير للمحدّدين عبر واتساب"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white inline-flex items-center justify-center transition-colors shrink-0"
              >
                <WhatsAppIcon className="w-5 h-5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

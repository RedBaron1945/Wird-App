/**
 * نافذة تسجيل وتعديل وحذف الورد اليومي للطالب (Bottom Sheet، RTL) مع:
 * - شريط أيام التسجيل فقط (الأحد–الأربعاء) والتنقل المتسلسل للأيام الفائتة
 * - بطاقات أنواع مختصرة بعرض الهدف وحالة الإنجاز
 * - نافذة «تسجيل الحفظ من المصحف» برأس سطر واحد وتذييل ثابت وتمرير محصور داخل المصحف فقط
 * - تنبيه الإغلاق العاجل (< 3 ساعات)، وتثبيت الرأس والتذييل، وإيقاف تمرير الصفحة الخلفية.
 */
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Lock, Trash2, X } from 'lucide-react';
import {
  DailyWirdEntry,
  StudentTarget,
  VerseSelection,
  WIRD_CATEGORIES,
  WirdCategoryItem,
  WirdCategoryKey,
  WirdVerseRange,
} from '../../types';
import {
  formatArabicDateFull,
  formatPages,
  formatSingleVerseRange,
  getArabicDayName,
  getLastNDates,
  getTodayISO,
} from '../../utils/wirdFormat';
import { StudentDateLockReason } from '../../utils/wirdDeadline';
import { MushafRangePicker } from './MushafRangePicker';
import { WirdCategoryGrid } from './WirdCategoryGrid';
import { WirdDateStrip } from './WirdDateStrip';

interface WirdRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDate: string;
  initialCategory?: WirdCategoryKey | null;
  studentTarget?: StudentTarget;
  lastRecordedByCategory?: Partial<Record<WirdCategoryKey, VerseSelection>>;
  missedQueue?: string[];
  urgentDeadlineText?: string | null;
  existingEntryForDate: (date: string) => DailyWirdEntry | undefined;
  isDateLocked?: (date: string) => boolean;
  getDateLockReason?: (date: string) => StudentDateLockReason;
  deadlineNotice?: string | null;
  onSubmit: (
    date: string,
    payload: {
      hifz: WirdCategoryItem;
      dabt: WirdCategoryItem;
      majorReview: WirdCategoryItem;
      minorReview: WirdCategoryItem;
    },
  ) => void;
}

// المسودة: حالة كل نوع ورد قبل الحفظ
type DraftState = Record<WirdCategoryKey, WirdCategoryItem>;

const EMPTY_DRAFT: DraftState = {
  hifz: { completed: false, pages: 0, note: '' },
  dabt: { completed: false, pages: 0, note: '' },
  majorReview: { completed: false, pages: 0, note: '' },
  minorReview: { completed: false, pages: 0, note: '' },
};

// العنوان الذي يظهر أعلى المصحف حسب النوع المختار
const MUSHAF_HEADER_LABELS: Record<WirdCategoryKey, string> = {
  hifz: 'تسجيل الحفظ',
  dabt: 'تسجيل الضبط',
  majorReview: 'تسجيل الكبرى',
  minorReview: 'تسجيل الصغرى',
};

// هدف الطالب لهذا النوع من الورد
function getGoalForCategory(key: WirdCategoryKey, target?: StudentTarget): number {
  if (!target) return 0;
  if (key === 'hifz') return Math.max(0, target.totalHifzPages ?? 0);
  if (key === 'dabt') return Math.max(0, target.dabtPages ?? 0);
  if (key === 'majorReview') return Math.max(0, target.majorReviewPages ?? 0);
  return Math.max(0, target.minorReviewPages ?? 0);
}

// نافذة تسجيل ورد يوم معيّن: اختيار المقدار من المصحف لكل نوع ثم الحفظ
export function WirdRecordModal({
  isOpen,
  onClose,
  initialDate,
  initialCategory = null,
  studentTarget,
  lastRecordedByCategory,
  missedQueue,
  urgentDeadlineText,
  existingEntryForDate,
  isDateLocked,
  getDateLockReason,
  deadlineNotice,
  onSubmit,
}: WirdRecordModalProps) {
  const [selectedDate, setSelectedDate] = useState(initialDate || getTodayISO());
  const [draft, setDraft] = useState<DraftState>(EMPTY_DRAFT);
  const [activeCategory, setActiveCategory] = useState<WirdCategoryKey | null>(null);
  const [activeQueue, setActiveQueue] = useState<string[]>([]);
  const [savedBannerMsg, setSavedBannerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recentDates = [...getLastNDates(7, getTodayISO())].reverse();

  const existingEntryForDateRef = useRef(existingEntryForDate);
  const getDateLockReasonRef = useRef(getDateLockReason);
  const isDateLockedRef = useRef(isDateLocked);
  const missedQueueRef = useRef(missedQueue);

  existingEntryForDateRef.current = existingEntryForDate;
  getDateLockReasonRef.current = getDateLockReason;
  isDateLockedRef.current = isDateLocked;
  missedQueueRef.current = missedQueue;

  // إيقاف تمرير الصفحة خلف النافذة طالما هي مفتوحة
  useEffect(() => {
    if (!isOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'contain';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [isOpen]);

  const hydrateDraftForDate = (dateStr: string) => {
    const existing = existingEntryForDateRef.current(dateStr);
    if (existing) {
      setDraft({
        hifz: { ...existing.hifz, note: existing.hifz.note ?? '' },
        dabt: { ...existing.dabt, note: existing.dabt.note ?? '' },
        majorReview: {
          ...existing.majorReview,
          note: existing.majorReview.note ?? '',
        },
        minorReview: {
          ...existing.minorReview,
          note: existing.minorReview.note ?? '',
        },
      });
    } else {
      setDraft(EMPTY_DRAFT);
    }
    setErrorMsg(null);
  };

  // تهيئة النافذة مرة واحدة عند الفتح فقط حتى لا يتسبب تحديث العدّاد التنازلي أو المزامنة في إغلاق المصحف أو مسح المسودة
  // تهيئة النافذة مرة واحدة عند الفتح فقط حتى لا يتسبب تحديث العدّاد التنازلي أو المزامنة في إغلاق المصحف أو مسح المسودة
  // تجهيز النافذة عند الفتح، وتصفير حالتها عند الإغلاق
  useEffect(() => {
    if (!isOpen) {
      setActiveCategory(null);
      setActiveQueue([]);
      setSavedBannerMsg(null);
      return;
    }

    const initialQueue =
      missedQueueRef.current && missedQueueRef.current.length > 0
        ? [...missedQueueRef.current]
        : [];
    setActiveQueue(initialQueue);
    setSavedBannerMsg(null);

    const targetDate = initialDate || initialQueue[0] || getTodayISO();
    setSelectedDate(targetDate);
    hydrateDraftForDate(targetDate);

    const lockFn = getDateLockReasonRef.current;
    const lockedFn = isDateLockedRef.current;
    const lockReason = lockFn
      ? lockFn(targetDate)
      : lockedFn && lockedFn(targetDate)
        ? 'deadline'
        : null;

    if (initialCategory && lockReason === null) {
      setActiveCategory(initialCategory);
    } else {
      setActiveCategory(null);
    }
  }, [isOpen, initialDate, initialCategory]);

  // تغيير اليوم المراد تسجيله
  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    hydrateDraftForDate(dateStr);
    setSavedBannerMsg(null);
  };

  if (!isOpen) return null;

  // بعد اختيار المقدار من المصحف: نحسب الصفحات ونحفظها في المسودة
  const handleConfirmMushafRanges = (ranges: WirdVerseRange[]) => {
    if (!activeCategory || ranges.length === 0) return;

    const totalPages = Math.round(ranges.reduce((sum, r) => sum + r.pages, 0) * 100) / 100;
    const totalLines = ranges.reduce((sum, r) => sum + (r.linesCount ?? 0), 0);
    const combinedSummary = ranges
      .map((r) => formatSingleVerseRange(r.startVerse, r.endVerse))
      .join(' + ');

    setDraft((prev) => ({
      ...prev,
      [activeCategory]: {
        completed: true,
        pages: totalPages,
        linesCount: totalLines > 0 ? totalLines : undefined,
        startVerse: ranges[0].startVerse,
        endVerse: ranges[0].endVerse,
        ranges,
        note: combinedSummary,
      },
    }));
    setActiveCategory(null);
    setErrorMsg(null);
  };

  // مسح نوع ورد واحد من المسودة
  const handleClearCategory = (key: WirdCategoryKey) => {
    setDraft((prev) => ({
      ...prev,
      [key]: { completed: false, pages: 0, note: '' },
    }));
    if (activeCategory === key) setActiveCategory(null);
  };

  const completedCount = WIRD_CATEGORIES.filter((c) => draft[c.key].completed).length;

  const totalSelectedPages =
    Math.round(
      WIRD_CATEGORIES.reduce(
        (sum, c) => sum + (draft[c.key].completed ? draft[c.key].pages : 0),
        0,
      ) * 100,
    ) / 100;

  const existingForSelectedDate = existingEntryForDate(selectedDate);
  const selectedLockReason = getDateLockReason
    ? getDateLockReason(selectedDate)
    : isDateLocked && isDateLocked(selectedDate)
      ? 'deadline'
      : null;
  const isSelectedDateLocked = selectedLockReason !== null;

  const queueIndex = activeQueue.indexOf(selectedDate);
  const nextQueueDate =
    queueIndex >= 0 && queueIndex + 1 < activeQueue.length
      ? activeQueue[queueIndex + 1]
      : undefined;

  const queuePosition =
    activeQueue.length > 1 && queueIndex >= 0
      ? {
          current: queueIndex + 1,
          total: activeQueue.length,
          nextDate: nextQueueDate,
          onGoNext: nextQueueDate ? () => handleSelectDate(nextQueueDate) : undefined,
        }
      : null;

  // حفظ المسودة كاملة في قاعدة البيانات
  const handleFinalSubmit = () => {
    if (isSelectedDateLocked) {
      setErrorMsg(
        selectedLockReason === 'non-wird-day'
          ? 'التسجيل متاح حصريًا من الأحد إلى الأربعاء فقط.'
          : 'انتهت مهلة التسجيل لهذا اليوم ولا يمكن التعديل عليه.',
      );
      return;
    }
    if (completedCount === 0 && !existingForSelectedDate) {
      return;
    }

    const savedDayName = getArabicDayName(selectedDate);
    onSubmit(selectedDate, draft);

    // عند التسجيل من سلسلة الأيام الفائتة: ننتقل تلقائيًا لليوم التالي بعد الحفظ
    if (completedCount > 0 && nextQueueDate) {
      setSelectedDate(nextQueueDate);
      hydrateDraftForDate(nextQueueDate);
      setSavedBannerMsg(`تم تسجيل ورد ${savedDayName} ✓`);
      return;
    }

    onClose();
  };

  // حذف ورد هذا اليوم بالكامل
  const handleDeleteEntireDay = () => {
    if (isSelectedDateLocked) return;
    onSubmit(selectedDate, EMPTY_DRAFT);
    onClose();
  };

  const isSubmitDisabled =
    isSelectedDateLocked || (completedCount === 0 && !existingForSelectedDate);

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-[#0D1117]/55 backdrop-blur-xs overscroll-contain ${
        activeCategory ? 'items-stretch sm:items-center' : 'items-end sm:items-center'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wird-modal-title"
    >
      <div
        className={`w-full bg-white flex flex-col overflow-hidden transition-all ${
          activeCategory
            ? 'h-[100dvh] max-h-[100dvh] rounded-none sm:rounded-3xl sm:h-[94dvh] sm:max-h-[94dvh] sm:max-w-2xl sm:border sm:border-neutral-200'
            : 'rounded-t-3xl sm:rounded-3xl max-h-[92dvh] sm:max-w-xl border border-neutral-200'
        }`}
      >
        {activeCategory ? (
          <MushafRangePicker
            key={`${selectedDate}-${activeCategory}`}
            categoryKey={activeCategory}
            headerTitle={MUSHAF_HEADER_LABELS[activeCategory]}
            goalPages={getGoalForCategory(activeCategory, studentTarget)}
            isOptionalCategory={activeCategory === 'dabt'}
            initialStartVerse={draft[activeCategory].startVerse}
            initialEndVerse={draft[activeCategory].endVerse}
            initialRanges={draft[activeCategory].ranges}
            lastRecordedVerse={lastRecordedByCategory?.[activeCategory]}
            onConfirm={handleConfirmMushafRanges}
            onBack={() => setActiveCategory(null)}
            onClose={onClose}
          />
        ) : (
          <>
            <div className="sm:hidden flex justify-center pt-2 pb-0.5 shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-neutral-300" />
            </div>

            <div className="px-5 sm:px-6 pt-2.5 sm:pt-5 pb-3.5 border-b border-neutral-200 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2
                  id="wird-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-[#0D1117]"
                >
                  تسجيل الورد
                </h2>
                <p className="text-xs text-[#4b5563] mt-0.5">
                  اختر ما أنجزته ثم حدّد الآيات من المصحف
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق نافذة تسجيل الورد"
                className="w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-neutral-600 hover:bg-neutral-100 hover:text-[#0D1117] transition-colors cursor-pointer shrink-0"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto wird-scroll-clean px-4 sm:px-6 py-4 space-y-4">
              {urgentDeadlineText && (
                <div className="px-3.5 py-2 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs font-semibold flex items-center gap-2">
                  <Clock size={14} className="text-[#dc2626] shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">يُغلق تسجيل الأسبوع بعد {urgentDeadlineText}</span>
                </div>
              )}

              {savedBannerMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2
                    size={15}
                    className="text-emerald-700 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{savedBannerMsg}</span>
                </div>
              )}

              <WirdDateStrip
                recentDates={recentDates}
                selectedDate={selectedDate}
                existingEntryForDate={existingEntryForDate}
                isDateLocked={isDateLocked}
                getDateLockReason={getDateLockReason}
                onSelectDate={handleSelectDate}
                queuePosition={queuePosition}
              />

              {isSelectedDateLocked ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs sm:text-sm space-y-1.5">
                  <div className="flex items-center gap-2 font-bold">
                    <Lock size={16} className="text-amber-700 shrink-0" />
                    <span>
                      {selectedLockReason === 'non-wird-day'
                        ? 'التسجيل متاح من الأحد إلى الأربعاء فقط'
                        : 'التسجيل مُغلق لهذا اليوم'}
                    </span>
                  </div>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    {selectedLockReason === 'non-wird-day'
                      ? 'أيام الخميس والجمعة والسبت أيام راحة. اختر يومًا من الأحد إلى الأربعاء من الشريط أعلاه.'
                      : deadlineNotice ||
                        'انتهت مهلة تسجيل الورد الأسبوعية لهذا اليوم والأيام السابقة.'}
                  </p>
                </div>
              ) : (
                <WirdCategoryGrid
                  draft={draft}
                  studentTarget={studentTarget}
                  onSelectCategory={(key) => {
                    setActiveCategory(key);
                    setErrorMsg(null);
                  }}
                  onClearCategory={handleClearCategory}
                />
              )}

              {errorMsg && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {errorMsg}
                </p>
              )}
            </div>

            {/* تذييل ثابت بسطر واحد وزر واحد */}
            <div className="px-5 sm:px-6 py-3.5 pb-safe border-t border-neutral-200 bg-white space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#374151] tabular-nums">
                <span>
                  {formatPages(totalSelectedPages)} صفحة · {formatArabicDateFull(selectedDate)}
                </span>

                {!isSelectedDateLocked && existingForSelectedDate && completedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteEntireDay}
                    className="text-xs font-semibold text-red-600 hover:text-red-700 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    <span>حذف اليوم</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={isSubmitDisabled}
                onClick={handleFinalSubmit}
                className={`w-full min-h-[48px] px-5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all tabular-nums ${
                  isSelectedDateLocked
                    ? 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
                    : completedCount > 0
                      ? 'bg-[#E65300] hover:bg-[#CC4900] active:scale-[0.99] text-white cursor-pointer'
                      : existingForSelectedDate
                        ? 'bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white cursor-pointer'
                        : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
                }`}
              >
                {isSelectedDateLocked ? (
                  <>
                    <Lock size={15} aria-hidden="true" />
                    <span>
                      {selectedLockReason === 'non-wird-day'
                        ? 'التسجيل من الأحد للأربعاء فقط'
                        : 'التسجيل مُغلق لهذا اليوم'}
                    </span>
                  </>
                ) : completedCount === 0 && existingForSelectedDate ? (
                  <>
                    <Trash2 size={16} aria-hidden="true" />
                    <span>تأكيد حذف تسجيل اليوم</span>
                  </>
                ) : completedCount === 0 ? (
                  <span>اختر ما أنجزته</span>
                ) : (
                  <span>حفظ ({formatPages(totalSelectedPages)} صفحة)</span>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

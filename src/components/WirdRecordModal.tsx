import React, { useEffect, useState } from 'react';
import {
  Check,
  X,
  Calendar,
  BookOpen,
  Repeat,
  Layers,
  BookmarkCheck,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import {
  DailyWirdEntry,
  WIRD_CATEGORIES,
  WirdCategoryItem,
  WirdCategoryKey,
} from '../types';
import {
  formatArabicDateFull,
  formatPages,
  formatWirdCategoryRange,
  getArabicDayShort,
  getDayNumber,
  getLastNDates,
  getTodayISO,
} from '../data/mockData';
import { MushafRangeCalculation } from '../services/quranApi';
import { MushafRangePicker } from './MushafRangePicker';

interface WirdRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDate: string;
  existingEntryForDate: (date: string) => DailyWirdEntry | undefined;
  onSubmit: (
    date: string,
    payload: {
      hifz: WirdCategoryItem;
      dabt: WirdCategoryItem;
      majorReview: WirdCategoryItem;
      minorReview: WirdCategoryItem;
    }
  ) => void;
}

type DraftState = Record<WirdCategoryKey, WirdCategoryItem>;

const EMPTY_DRAFT: DraftState = {
  hifz: { completed: false, pages: 0, note: '' },
  dabt: { completed: false, pages: 0, note: '' },
  majorReview: { completed: false, pages: 0, note: '' },
  minorReview: { completed: false, pages: 0, note: '' },
};

const CATEGORY_ICONS: Record<WirdCategoryKey, React.ReactNode> = {
  hifz: <BookOpen size={20} />,
  dabt: <BookmarkCheck size={20} />,
  majorReview: <Layers size={20} />,
  minorReview: <Repeat size={20} />,
};

export function WirdRecordModal({
  isOpen,
  onClose,
  initialDate,
  existingEntryForDate,
  onSubmit,
}: WirdRecordModalProps) {
  const [selectedDate, setSelectedDate] = useState(initialDate || getTodayISO());
  const [draft, setDraft] = useState<DraftState>(EMPTY_DRAFT);
  const [activeCategory, setActiveCategory] = useState<WirdCategoryKey | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recentDates = [...getLastNDates(7, getTodayISO())].reverse();

  // Load existing entry whenever modal opens or selectedDate changes
  useEffect(() => {
    if (!isOpen) return;
    const existing = existingEntryForDate(selectedDate);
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
    setActiveCategory(null);
    setErrorMsg(null);
  }, [isOpen, selectedDate, existingEntryForDate]);

  useEffect(() => {
    if (isOpen && initialDate) {
      setSelectedDate(initialDate);
    }
  }, [isOpen, initialDate]);

  if (!isOpen) return null;

  const handleConfirmMushafRange = (result: MushafRangeCalculation) => {
    if (!activeCategory) return;
    setDraft((prev) => ({
      ...prev,
      [activeCategory]: {
        completed: true,
        pages: result.pages,
        linesCount: result.linesCount,
        startVerse: result.from,
        endVerse: result.to,
        note: result.formattedSummary,
      },
    }));
    setActiveCategory(null);
    setErrorMsg(null);
  };

  const handleClearCategory = (key: WirdCategoryKey) => {
    setDraft((prev) => ({
      ...prev,
      [key]: { completed: false, pages: 0, note: '' },
    }));
    if (activeCategory === key) {
      setActiveCategory(null);
    }
  };

  const completedCount = WIRD_CATEGORIES.filter(
    (c) => draft[c.key].completed
  ).length;

  const totalSelectedPages = WIRD_CATEGORIES.reduce(
    (sum, c) => sum + (draft[c.key].completed ? draft[c.key].pages : 0),
    0
  );

  const existingForSelectedDate = existingEntryForDate(selectedDate);

  const handleFinalSubmit = () => {
    if (completedCount === 0 && !existingForSelectedDate) {
      setErrorMsg('يرجى تسجيل خانة واحدة على الأقل قبل إرسال الورد.');
      return;
    }
    onSubmit(selectedDate, draft);
    onClose();
  };

  const handleDeleteEntireDay = () => {
    onSubmit(selectedDate, EMPTY_DRAFT);
    onClose();
  };

  const activeCategoryMeta = activeCategory
    ? WIRD_CATEGORIES.find((c) => c.key === activeCategory)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wird-modal-title"
    >
      <div
        className={`w-full bg-white rounded-t-3xl sm:rounded-3xl max-h-[94vh] flex flex-col overflow-hidden border border-neutral-200 transition-all ${
          activeCategory ? 'sm:max-w-3xl' : 'sm:max-w-xl'
        }`}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-neutral-300" />
        </div>

        {/* Modal Header */}
        <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-neutral-200 flex items-center justify-between gap-4">
          <div>
            <h2
              id="wird-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-[#0D1117]"
            >
              {activeCategoryMeta
                ? `${activeCategoryMeta.label} من المصحف`
                : 'تسجيل الورد'}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {activeCategoryMeta
                ? `ورد ${formatArabicDateFull(selectedDate)} · حدد آية البداية والنهاية لاحتساب الصفحات تلقائيًا`
                : 'اختر الخانات المنجزة لليوم المحدد ثم اضغط إرسال'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة تسجيل الورد"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {activeCategory && activeCategoryMeta ? (
            <MushafRangePicker
              categoryLabel={activeCategoryMeta.label}
              initialStartVerse={draft[activeCategory].startVerse}
              initialEndVerse={draft[activeCategory].endVerse}
              hasExistingValue={draft[activeCategory].completed}
              onConfirm={handleConfirmMushafRange}
              onClear={() => handleClearCategory(activeCategory)}
              onBack={() => setActiveCategory(null)}
            />
          ) : (
            <>
              {/* Date Picker Strip */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-medium text-neutral-600 flex items-center gap-1.5">
                    <Calendar size={14} className="text-[#E65300]" />
                    <span>اليوم المحدد</span>
                  </span>
                  <span className="text-xs font-semibold text-[#0D1117]">
                    {formatArabicDateFull(selectedDate)}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {recentDates.map((dateStr) => {
                    const isSelected = dateStr === selectedDate;
                    const isToday = dateStr === getTodayISO();
                    const hasExisting = Boolean(existingEntryForDate(dateStr));
                    return (
                      <button
                        key={dateStr}
                        type="button"
                        onClick={() => setSelectedDate(dateStr)}
                        className={`min-h-[54px] py-2 px-1 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer border ${
                          isSelected
                            ? 'bg-[#0D1117] text-white border-[#0D1117]'
                            : 'bg-[#F7F8FA] text-[#0D1117] border-neutral-200/80 hover:border-neutral-300'
                        }`}
                      >
                        <span
                          className={`text-[10px] font-medium ${
                            isSelected ? 'text-neutral-300' : 'text-neutral-500'
                          }`}
                        >
                          {isToday ? 'اليوم' : getArabicDayShort(dateStr)}
                        </span>
                        <span className="text-sm font-bold tabular-nums mt-0.5">
                          {getDayNumber(dateStr)}
                        </span>
                        {hasExisting && (
                          <span
                            className={`text-[9px] leading-none mt-0.5 ${
                              isSelected ? 'text-[#FF8C52]' : 'text-emerald-700'
                            }`}
                          >
                            ✓
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Main Wird Boxes */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-medium text-neutral-600">
                    اختر نوع الورد لتحديد الآيات من المصحف
                  </span>
                  <span className="text-xs text-neutral-500 tabular-nums">
                    {completedCount} من 4 مكتملة
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {WIRD_CATEGORIES.map((category) => {
                    const item = draft[category.key];
                    const isDone = item.completed;

                    return (
                      <div
                        key={category.key}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setActiveCategory(category.key);
                          setErrorMsg(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveCategory(category.key);
                            setErrorMsg(null);
                          }
                        }}
                        className={`relative min-h-[132px] p-4 rounded-2xl border text-right flex flex-col justify-between transition-all cursor-pointer active:scale-[0.98] ${
                          isDone
                            ? 'border-emerald-600/50 bg-emerald-50/55 hover:border-emerald-600'
                            : 'border-neutral-200 bg-white hover:border-[#E65300]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 w-full">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                              isDone
                                ? 'bg-emerald-700 text-white'
                                : 'bg-[#F7F8FA] text-[#0D1117]'
                            }`}
                          >
                            {CATEGORY_ICONS[category.key]}
                          </div>

                          {/* Checkmark + Quick Clear button on completion */}
                          {isDone ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleClearCategory(category.key);
                                }}
                                title={`إلغاء ${category.label}`}
                                aria-label={`إلغاء ${category.label}`}
                                className="w-7 h-7 rounded-full bg-white border border-red-200 hover:bg-red-50 text-red-600 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                              <span
                                aria-label="تم التسجيل"
                                className="w-7 h-7 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0"
                              >
                                <Check size={16} strokeWidth={2.75} />
                              </span>
                            </div>
                          ) : (
                            <span className="w-7 h-7 rounded-full border border-neutral-300 bg-[#F7F8FA] flex items-center justify-center shrink-0 text-neutral-400">
                              <Plus size={14} />
                            </span>
                          )}
                        </div>

                        <div className="mt-3 w-full">
                          <div className="font-display text-sm sm:text-[15px] font-bold text-[#0D1117] leading-snug">
                            {category.label}
                          </div>
                          {isDone ? (
                            <div className="mt-1 space-y-0.5">
                              <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1 tabular-nums">
                                <span>تم التسجيل</span>
                                <span aria-hidden="true">·</span>
                                <span>{formatPages(item.pages)} صفحة</span>
                              </div>
                              {formatWirdCategoryRange(item) ? (
                                <div className="text-[11px] text-neutral-600 truncate">
                                  {formatWirdCategoryRange(item)}
                                </div>
                              ) : null}
                            </div>
                          ) : (
                            <div className="mt-1 text-xs text-neutral-500">
                              اضغط لتحديد الآيات من المصحف
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {errorMsg}
                </p>
              )}
            </>
          )}
        </div>

        {/* Sticky Submit Footer (visible on the 4-box overview) */}
        {!activeCategory && (
          <div className="px-5 sm:px-6 py-4 pb-safe border-t border-neutral-200 bg-white space-y-3">
            <div className="flex items-center justify-between text-xs text-neutral-600">
              <span>ملخص ورد {formatArabicDateFull(selectedDate)}</span>
              <span className="font-semibold text-[#0D1117] tabular-nums">
                {completedCount} خانات · {formatPages(totalSelectedPages)} صفحة
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFinalSubmit}
                className={`flex-1 min-h-[50px] px-5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  completedCount > 0
                    ? 'bg-[#E65300] hover:bg-[#CC4900] active:scale-[0.99] text-white'
                    : existingForSelectedDate
                    ? 'bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white'
                    : 'bg-neutral-200 text-neutral-500'
                }`}
              >
                {completedCount === 0 && existingForSelectedDate ? (
                  <>
                    <Trash2 size={17} />
                    <span>تأكيد إلغاء وحذف تسجيل اليوم</span>
                  </>
                ) : (
                  <>
                    <Send size={17} />
                    <span>إرسال وتسجيل الورد</span>
                  </>
                )}
              </button>

              {existingForSelectedDate && completedCount > 0 && (
                <button
                  type="button"
                  onClick={handleDeleteEntireDay}
                  title="حذف تسجيل هذا اليوم بالكامل"
                  className="min-h-[50px] px-3.5 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 size={16} />
                  <span>حذف اليوم</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

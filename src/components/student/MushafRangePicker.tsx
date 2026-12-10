/**
 * نافذة اختيار الآيات من المصحف بملء الشاشة (100dvh):
 * - رأس سطر واحد: «‹ تسجيل الحفظ» + زر «انتقال ▾» (يفتح ورقة السورة/الآية/الصفحة) + «Aa» (العرض/الخط/الوضع الليلي) + ✕ (44px)
 * - سطر المطلوب وزر «تحديد الصفحة كاملة» بالبرتقالي (ومسح عند وجود تحديد)
 * - بطاقتا البداية والنهاية تظهر قبل اكتمال الاختيار وتختفي تلقائيًا بعد الاختيار لتوسيع المصحف
 * - ورقة المصحف (15 سطرًا ثابتة أو وضع التكبير المنساب) وتذييل ثابت.
 */
import { useMemo, useRef, useState } from 'react';
import { CheckSquare, ChevronDown, ChevronRight, X } from 'lucide-react';
import { useMushafRange } from '../../hooks/useMushafRange';
import { MushafRangeCalculation, TOTAL_MUSHAF_PAGES } from '../../services/quranApi';
import { VerseSelection, WirdCategoryKey, WirdVerseRange } from '../../types';
import { formatArabicPagesPhrase, formatSingleVerseRange } from '../../utils/wirdFormat';
import { MushafDisplayPopover, MushafLayoutMode } from './MushafDisplayPopover';
import { MushafJumpSheet } from './MushafJumpSheet';
import { MushafPageView } from './MushafPageView';
import { MushafRangeSummaryBar } from './MushafRangeSummaryBar';
import { ComboboxOption } from './SearchableCombobox';

// مفاتيح حفظ تفضيلات العرض في localStorage
const LAYOUT_STORAGE_KEY = 'wird_mushaf_layout_mode_v1';
const NIGHT_STORAGE_KEY = 'wird_mushaf_night_mode_v1';
const MUSHAF_STEP_STORAGE_KEY = 'wird_mushaf_fit_step_v1';
const FLOW_STEP_STORAGE_KEY = 'wird_mushaf_flow_step_v1';

interface MushafRangePickerProps {
  categoryKey: WirdCategoryKey;
  headerTitle: string;
  goalPages?: number;
  isOptionalCategory?: boolean;
  initialStartVerse?: VerseSelection;
  initialEndVerse?: VerseSelection;
  initialRanges?: WirdVerseRange[];
  lastRecordedVerse?: VerseSelection;
  onConfirm: (ranges: WirdVerseRange[]) => void;
  onBack: () => void;
  onClose: () => void;
}

// يحوّل نتيجة الحساب إلى مقدار يُحفظ مع السجل
function calculationToRange(calc: MushafRangeCalculation): WirdVerseRange {
  return {
    pages: calc.pages,
    linesCount: calc.linesCount,
    startVerse: calc.from,
    endVerse: calc.to,
    note: formatSingleVerseRange(calc.from, calc.to),
  };
}

// قراءة التفضيلات المحفوظة (طريقة العرض، الوضع الليلي، حجم الخط)
function readStoredLayout(): MushafLayoutMode {
  try {
    const val = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (val === 'flow' || val === 'mushaf') return val;
  } catch {
    // تجاهل
  }
  return 'mushaf';
}

function readStoredNight(): boolean {
  try {
    return window.localStorage.getItem(NIGHT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function readStoredNumber(key: string, fallback: number, min: number, max: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isInteger(n) && n >= min && n <= max) return n;
    }
  } catch {
    // تجاهل
  }
  return fallback;
}

// واجهة المصحف الكاملة لاختيار مقدار الورد (صفحة، اختيار آيات، إعدادات، ملخص)
export function MushafRangePicker({
  categoryKey,
  headerTitle,
  goalPages = 0,
  isOptionalCategory = false,
  initialStartVerse,
  initialEndVerse,
  initialRanges,
  lastRecordedVerse,
  onConfirm,
  onBack,
  onClose,
}: MushafRangePickerProps) {
  const hasMultipleInitialRanges = Boolean(initialRanges && initialRanges.length > 1);

  const [addedRanges, setAddedRanges] = useState<WirdVerseRange[]>(() =>
    hasMultipleInitialRanges && initialRanges ? [...initialRanges] : [],
  );

  const [isJumpOpen, setIsJumpOpen] = useState(false);
  const [isDisplayOpen, setIsDisplayOpen] = useState(false);
  const [layoutMode, setLayoutMode] = useState<MushafLayoutMode>(readStoredLayout);
  const [nightMode, setNightMode] = useState<boolean>(readStoredNight);
  const [mushafFontStep, setMushafFontStep] = useState<number>(() =>
    readStoredNumber(MUSHAF_STEP_STORAGE_KEY, 1, 0, 2),
  );
  const [flowFontStep, setFlowFontStep] = useState<number>(() =>
    readStoredNumber(FLOW_STEP_STORAGE_KEY, 2, 0, 5),
  );

  const singleInitialStart = hasMultipleInitialRanges
    ? undefined
    : (initialRanges?.[0]?.startVerse ?? initialStartVerse);
  const singleInitialEnd = hasMultipleInitialRanges
    ? undefined
    : (initialRanges?.[0]?.endVerse ?? initialEndVerse);

  const {
    chapters,
    currentPage,
    setCurrentPage,
    pageData,
    loadingPage,
    error,
    pickingSlot,
    setPickingSlot,
    calculation,
    calculating,
    dropdownChapterId,
    dropdownAyahNum,
    activeChapter,
    selectedBounds,
    orderedStart,
    orderedEnd,
    scrollTarget,
    selectVerseOnPage,
    setVerseAsStart,
    setVerseAsEnd,
    selectSurahDropdown,
    selectAyahDropdown,
    jumpToVerse,
    selectWholePage,
    clearStartVerse,
    clearEndVerse,
    resetSelection,
    goToPreviousPage,
    goToNextPage,
    retryLoadPage,
  } = useMushafRange({
    initialStartVerse: singleInitialStart,
    initialEndVerse: singleInitialEnd,
    lastRecordedVerse,
    storageKey: categoryKey,
  });

  const lastSlotTapRef = useRef<{ slot: 'start' | 'end'; time: number } | null>(null);

  // اختيار أي طرف نحدده الآن: البداية أم النهاية
  const handleSlotClick = (slot: 'start' | 'end') => {
    const now = Date.now();
    const prev = lastSlotTapRef.current;
    const hasValue = slot === 'start' ? Boolean(orderedStart) : Boolean(orderedEnd);

    if (hasValue && prev && prev.slot === slot && now - prev.time <= 450) {
      lastSlotTapRef.current = null;
      if (slot === 'start') {
        clearStartVerse();
      } else {
        clearEndVerse();
      }
      return;
    }

    lastSlotTapRef.current = { slot, time: now };
    setPickingSlot(slot);
  };

  // تغيير إعدادات العرض وحفظها
  const handleChangeLayoutMode = (next: MushafLayoutMode) => {
    setLayoutMode(next);
    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, next);
    } catch {
      // تجاهل
    }
  };

  const handleToggleNightMode = (next: boolean) => {
    setNightMode(next);
    try {
      window.localStorage.setItem(NIGHT_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // تجاهل
    }
  };

  // تصغير وتكبير الخط
  const handleDecreaseFont = () => {
    if (layoutMode === 'mushaf') {
      setMushafFontStep((prev) => {
        const next = Math.max(0, prev - 1);
        try {
          window.localStorage.setItem(MUSHAF_STEP_STORAGE_KEY, String(next));
        } catch {
          // تجاهل
        }
        return next;
      });
    } else {
      setFlowFontStep((prev) => {
        const next = Math.max(0, prev - 1);
        try {
          window.localStorage.setItem(FLOW_STEP_STORAGE_KEY, String(next));
        } catch {
          // تجاهل
        }
        return next;
      });
    }
  };

  const handleIncreaseFont = () => {
    if (layoutMode === 'mushaf') {
      if (mushafFontStep >= 2) {
        // الترقية التلقائية إلى وضع «تكبير» المنساب عند تجاوز أقصى حجم لتخطيط المصحف
        handleChangeLayoutMode('flow');
        return;
      }
      setMushafFontStep((prev) => {
        const next = Math.min(2, prev + 1);
        try {
          window.localStorage.setItem(MUSHAF_STEP_STORAGE_KEY, String(next));
        } catch {
          // تجاهل
        }
        return next;
      });
    } else {
      setFlowFontStep((prev) => {
        const next = Math.min(5, prev + 1);
        try {
          window.localStorage.setItem(FLOW_STEP_STORAGE_KEY, String(next));
        } catch {
          // تجاهل
        }
        return next;
      });
    }
  };

  const pageOptions = useMemo<ComboboxOption<number>[]>(
    () =>
      Array.from({ length: TOTAL_MUSHAF_PAGES }, (_, i) => {
        const p = i + 1;
        return {
          value: p,
          label: `الصفحة ${p}`,
          displayLabel: `صفحة ${p}`,
          exactMatchKeys: [String(p)],
        };
      }),
    [],
  );

  const surahOptions = useMemo<ComboboxOption<number>[]>(() => {
    if (chapters.length === 0) {
      return [
        {
          value: 2,
          label: '2. سورة البقرة',
          displayLabel: 'البقرة',
          exactMatchKeys: ['2', 'البقرة'],
          searchKeywords: ['سورة البقرة', 'Al-Baqarah'],
        },
      ];
    }
    return chapters.map((ch) => ({
      value: ch.id,
      label: `${ch.id}. سورة ${ch.nameArabic}`,
      displayLabel: ch.nameArabic,
      secondaryLabel: `${ch.versesCount} آية`,
      exactMatchKeys: [String(ch.id), ch.nameArabic],
      searchKeywords: [`سورة ${ch.nameArabic}`, ch.nameSimple],
    }));
  }, [chapters]);

  const ayahOptions = useMemo<ComboboxOption<number>[]>(() => {
    const count = activeChapter?.versesCount ?? 7;
    return Array.from({ length: count }, (_, i) => {
      const num = i + 1;
      return {
        value: num,
        label: `آية ${num}`,
        displayLabel: `آية ${num}`,
        exactMatchKeys: [String(num)],
      };
    });
  }, [activeChapter]);

  // إضافة مقدار آخر لنفس النوع (مثل مراجعة من سورتين متباعدتين)
  const handleAddAnotherRange = (calc: MushafRangeCalculation) => {
    setAddedRanges((prev) => [...prev, calculationToRange(calc)]);
    resetSelection();
  };

  // حذف مقدار مضاف
  const handleRemoveAddedRange = (index: number) => {
    setAddedRanges((prev) => prev.filter((_, i) => i !== index));
  };

  // تأكيد كل المقادير وإرجاعها لنافذة التسجيل
  const handleConfirmAll = () => {
    const allRanges = calculation
      ? [...addedRanges, calculationToRange(calculation)]
      : [...addedRanges];
    if (allRanges.length === 0) return;
    onConfirm(allRanges);
  };

  const hasCurrentSelection = Boolean(orderedStart || orderedEnd);
  const hasCompleteSelection = Boolean(orderedStart && orderedEnd);
  const canGoPrevious = currentPage > 1 && !loadingPage;
  const canGoNext = currentPage < TOTAL_MUSHAF_PAGES && !loadingPage;

  const activeFontStep = layoutMode === 'mushaf' ? mushafFontStep : flowFontStep;
  const activeMaxStep = layoutMode === 'mushaf' ? 3 : 5;

  return (
    <div
      className={`flex-1 min-h-0 flex flex-col overflow-hidden relative transition-colors ${
        nightMode ? 'bg-[#14181f] text-[#ece7db]' : 'bg-white text-[#0D1117]'
      }`}
    >
      {/* رأس سطر واحد: «‹ تسجيل الحفظ» + «انتقال ▾» + «Aa» + ✕ (44px) */}
      <div
        className={`px-3 sm:px-5 py-1.5 border-b flex items-center justify-between gap-1.5 shrink-0 relative z-30 ${
          nightMode ? 'border-[#283040] bg-[#161b24]' : 'border-neutral-200 bg-white'
        }`}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="العودة إلى أنواع الورد"
          className={`min-h-[44px] -mr-1 px-1.5 rounded-xl flex items-center gap-0.5 font-display text-sm sm:text-base font-bold transition-colors cursor-pointer min-w-0 ${
            nightMode
              ? 'text-[#ece7db] hover:text-[#fdba74]'
              : 'text-[#0D1117] hover:text-[#E65300]'
          }`}
        >
          <ChevronRight size={20} strokeWidth={2.25} className="shrink-0" />
          <span id="wird-modal-title" className="truncate">
            {headerTitle}
          </span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {/* زر «انتقال ▾» الموحّد للسورة والآية والصفحة */}
          <button
            type="button"
            onClick={() => {
              setIsDisplayOpen(false);
              setIsJumpOpen(true);
            }}
            className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
              nightMode
                ? 'border-[#333d50] bg-[#1f2633] hover:bg-[#273041] text-[#ece7db]'
                : 'border-neutral-200 bg-[#F7F8FA] hover:bg-neutral-100 text-[#0D1117]'
            }`}
          >
            <span>انتقال</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>

          {/* أيقونة «Aa» لإعدادات الخط والتكبير والوضع الليلي */}
          <div className="relative">
            <button
              type="button"
              data-mushaf-aa-trigger="true"
              onClick={() => {
                setIsJumpOpen(false);
                setIsDisplayOpen((v) => !v);
              }}
              aria-expanded={isDisplayOpen}
              aria-label="إعدادات الخط والعرض"
              className={`min-w-[38px] min-h-[36px] px-2 rounded-xl border text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                isDisplayOpen
                  ? 'border-[#E65300] bg-[#fff4ec] text-[#E65300]'
                  : nightMode
                    ? 'border-[#333d50] bg-[#1f2633] hover:bg-[#273041] text-[#ece7db]'
                    : 'border-neutral-200 bg-[#F7F8FA] hover:bg-neutral-100 text-[#0D1117]'
              }`}
            >
              Aa
            </button>

            <MushafDisplayPopover
              isOpen={isDisplayOpen}
              onClose={() => setIsDisplayOpen(false)}
              layoutMode={layoutMode}
              onChangeLayoutMode={handleChangeLayoutMode}
              fontSizeStep={activeFontStep}
              minStep={0}
              maxStep={activeMaxStep}
              onDecreaseFont={handleDecreaseFont}
              onIncreaseFont={handleIncreaseFont}
              nightMode={nightMode}
              onToggleNightMode={handleToggleNightMode}
            />
          </div>

          {/* زر إغلاق 44px */}
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة تسجيل الورد"
            className={`w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              nightMode
                ? 'text-neutral-300 hover:bg-white/10 hover:text-white'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-[#0D1117]'
            }`}
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* شريط المطلوب وزر «تحديد الصفحة كاملة» + بطاقتا البداية والنهاية (تُخفى بعد اكتمال الاختيار) */}
      <div
        className={`shrink-0 px-3.5 sm:px-5 py-1.5 border-b space-y-1.5 ${
          nightMode ? 'border-[#252d3c] bg-[#161b24]' : 'border-neutral-200/80 bg-white'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-xs font-semibold tabular-nums truncate ${
              nightMode ? 'text-neutral-300' : 'text-[#4b5563]'
            }`}
          >
            {goalPages > 0
              ? `المطلوب: ${formatArabicPagesPhrase(goalPages)}`
              : isOptionalCategory
                ? 'اختياري'
                : 'حدّد ما أنجزته'}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {hasCurrentSelection && (
              <button
                type="button"
                onClick={resetSelection}
                className={`min-h-[34px] px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  nightMode
                    ? 'border-[#333d50] bg-[#1f2633] text-neutral-300 hover:text-red-400'
                    : 'border-neutral-200 bg-white text-neutral-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700'
                }`}
              >
                مسح
              </button>
            )}

            <button
              type="button"
              onClick={selectWholePage}
              disabled={loadingPage || !pageData}
              className="min-h-[34px] px-3 rounded-xl bg-[#E65300] hover:bg-[#CC4900] active:scale-[0.98] text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <CheckSquare size={14} aria-hidden="true" />
              <span>تحديد الصفحة كاملة</span>
            </button>
          </div>
        </div>

        {/* بطاقتا البداية والنهاية: تظهران قبل اكتمال الاختيار وتختفيان تلقائيًا بعد الاختيار */}
        {!hasCompleteSelection && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSlotClick('start')}
              title={orderedStart ? 'انقر مرتين لإلغاء تحديد آية البداية' : undefined}
              className={`h-[48px] px-2.5 rounded-xl text-right flex flex-col justify-center transition-all cursor-pointer touch-manipulation select-none ${
                pickingSlot === 'start'
                  ? nightMode
                    ? 'border-2 border-[#E65300] bg-[#e8590c]/15'
                    : 'border-2 border-[#E65300] bg-[#fff4ec]/80'
                  : nightMode
                    ? 'border border-[#2f3747] bg-[#1c222e]'
                    : 'border border-neutral-200 bg-[#F7F8FA]/70'
              }`}
            >
              <div
                className={`text-[10px] font-medium flex items-center justify-between gap-1 leading-tight ${
                  nightMode ? 'text-neutral-400' : 'text-neutral-500'
                }`}
              >
                <span>آية البداية</span>
                {pickingSlot === 'start' && (
                  <span className="text-[#E65300] font-bold">اختر الآن</span>
                )}
              </div>
              <div className="text-xs font-bold mt-0.5 truncate leading-tight">
                {orderedStart
                  ? `${orderedStart.chapterNameArabic} · آية ${orderedStart.verseNumber}`
                  : '—'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSlotClick('end')}
              title={orderedEnd ? 'انقر مرتين لإلغاء تحديد آية النهاية' : undefined}
              className={`h-[48px] px-2.5 rounded-xl text-right flex flex-col justify-center transition-all cursor-pointer touch-manipulation select-none ${
                pickingSlot === 'end'
                  ? nightMode
                    ? 'border-2 border-[#E65300] bg-[#e8590c]/15'
                    : 'border-2 border-[#E65300] bg-[#fff4ec]/80'
                  : nightMode
                    ? 'border border-[#2f3747] bg-[#1c222e]'
                    : 'border border-neutral-200 bg-[#F7F8FA]/70'
              }`}
            >
              <div
                className={`text-[10px] font-medium flex items-center justify-between gap-1 leading-tight ${
                  nightMode ? 'text-neutral-400' : 'text-neutral-500'
                }`}
              >
                <span>آية النهاية</span>
                {pickingSlot === 'end' && (
                  <span className="text-[#E65300] font-bold">اختر الآن</span>
                )}
              </div>
              <div className="text-xs font-bold mt-0.5 truncate leading-tight">
                {orderedEnd
                  ? `${orderedEnd.chapterNameArabic} · آية ${orderedEnd.verseNumber}`
                  : '—'}
              </div>
            </button>
          </div>
        )}
      </div>

      {/* منطقة المصحف القابلة للتمرير داخليًا عند الحاجة (بلا شريط تمرير رمادي سميك) */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto wird-scroll-clean px-2 sm:px-4 py-2 ${
          nightMode ? 'bg-[#12161d]' : 'bg-[#f4f1ea]'
        }`}
      >
        <MushafPageView
          currentPage={currentPage}
          loadingPage={loadingPage}
          error={error}
          pageData={pageData}
          chapters={chapters}
          selectedBounds={selectedBounds}
          orderedStart={orderedStart}
          orderedEnd={orderedEnd}
          scrollTarget={scrollTarget}
          layoutMode={layoutMode}
          fontSizeStep={layoutMode === 'mushaf' ? mushafFontStep : flowFontStep}
          nightMode={nightMode}
          canGoPrevious={canGoPrevious}
          canGoNext={canGoNext}
          onTapVerse={selectVerseOnPage}
          onSetVerseAsStart={setVerseAsStart}
          onSetVerseAsEnd={setVerseAsEnd}
          onSwipePreviousPage={goToPreviousPage}
          onSwipeNextPage={goToNextPage}
          onOpenJumpSheet={() => setIsJumpOpen(true)}
          onRetry={retryLoadPage}
        />
      </div>

      {/* التذييل الثابت للملخص الحي وزرّي «+ نطاق آخر» و«تأكيد» */}
      <MushafRangeSummaryBar
        calculating={calculating}
        calculation={calculation}
        addedRanges={addedRanges}
        nightMode={nightMode}
        onAddAnotherRange={handleAddAnotherRange}
        onRemoveAddedRange={handleRemoveAddedRange}
        onConfirmAll={handleConfirmAll}
      />

      {/* ورقة «انتقال ▾» الموحّدة لاختيار السورة والآية والصفحة */}
      <MushafJumpSheet
        isOpen={isJumpOpen}
        nightMode={nightMode}
        surahOptions={surahOptions}
        ayahOptions={ayahOptions}
        pageOptions={pageOptions}
        dropdownChapterId={dropdownChapterId}
        dropdownAyahNum={dropdownAyahNum}
        currentPage={currentPage}
        lastRecordedVerse={lastRecordedVerse}
        onSelectSurah={selectSurahDropdown}
        onSelectAyah={selectAyahDropdown}
        onSelectPage={setCurrentPage}
        onJumpToVerse={jumpToVerse}
        onClose={() => setIsJumpOpen(false)}
      />
    </div>
  );
}

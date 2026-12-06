/**
 * واجهة اختيار نطاق آيات من المصحف (تظهر داخل نافذة التسجيل عند الضغط على خانة).
 *
 * من الأعلى للأسفل: أزرار (رجوع / تحديد الصفحة كاملة / مسح) ← بطاقتا آية البداية والنهاية
 * ← قائمتا السورة والآية ← صفحة المصحف ← التنقل بين الصفحات ← النتيجة وزر الاعتماد.
 *
 * كل المنطق موجود في الهوك useMushafRange؛ هذا المكوّن للعرض فقط.
 */
import { useMemo } from 'react';
import { ChevronRight, ChevronLeft, BookOpen, RotateCcw, CheckSquare } from 'lucide-react';
import { useMushafRange } from '../../hooks/useMushafRange';
import { MushafRangeCalculation, TOTAL_MUSHAF_PAGES } from '../../services/quranApi';
import { VerseSelection } from '../../types';
import { MushafPageView } from './MushafPageView';
import { MushafRangeSummaryBar } from './MushafRangeSummaryBar';

interface MushafRangePickerProps {
  categoryLabel: string;
  initialStartVerse?: VerseSelection;
  initialEndVerse?: VerseSelection;
  onConfirm: (result: MushafRangeCalculation) => void;
  onClear?: () => void;
  onBack: () => void;
  hasExistingValue: boolean;
}

export function MushafRangePicker({
  categoryLabel,
  initialStartVerse,
  initialEndVerse,
  onConfirm,
  onClear,
  onBack,
  hasExistingValue,
}: MushafRangePickerProps) {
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
    orderedStart,
    orderedEnd,
    selectVerseOnPage,
    selectSurahDropdown,
    selectAyahDropdown,
    selectWholePage,
    resetSelection,
    goToPreviousPage,
    goToNextPage,
    retryLoadPage,
  } = useMushafRange(initialStartVerse, initialEndVerse);

  const pageNumbersList = useMemo(
    () => Array.from({ length: TOTAL_MUSHAF_PAGES }, (_, i) => i + 1),
    [],
  );

  // أرقام آيات السورة المختارة في القائمة المنسدلة
  const ayahOptionsList = useMemo(() => {
    const count = activeChapter?.versesCount ?? 7;
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [activeChapter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[38px] px-3 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-1 cursor-pointer"
          >
            <ChevronRight size={15} />
            <span>العودة للخانات</span>
          </button>
          <span className="font-display text-sm sm:text-base font-bold text-[#0D1117]">
            {categoryLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={selectWholePage}
            disabled={loadingPage || !pageData}
            className="min-h-[36px] px-3 rounded-xl bg-emerald-50 border border-emerald-200/80 hover:bg-emerald-100/70 text-xs font-semibold text-emerald-800 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <CheckSquare size={14} />
            <span>تحديد الصفحة كاملة</span>
          </button>

          {orderedStart && (
            <button
              type="button"
              onClick={resetSelection}
              title="إعادة التحديد"
              className="min-h-[36px] px-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs text-neutral-600 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">مسح التحديد</span>
            </button>
          )}
        </div>
      </div>

      {/* مؤشرا آية البداية وآية النهاية */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setPickingSlot('start')}
          className={`p-3 rounded-2xl border text-right transition-all cursor-pointer ${
            pickingSlot === 'start'
              ? 'border-[#E65300] bg-[#FFF3EC]/70 ring-2 ring-[#E65300]/15'
              : 'border-neutral-200 bg-white hover:border-neutral-300'
          }`}
        >
          <div className="text-[11px] font-medium text-neutral-500 flex items-center justify-between">
            <span>آية البداية</span>
            {pickingSlot === 'start' && (
              <span className="text-[#E65300] font-semibold">اختر الآن</span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-bold text-[#0D1117] mt-1 truncate">
            {orderedStart
              ? `${orderedStart.chapterNameArabic} · آية ${orderedStart.verseNumber}`
              : 'اضغط على آية في المصحف'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setPickingSlot('end')}
          className={`p-3 rounded-2xl border text-right transition-all cursor-pointer ${
            pickingSlot === 'end'
              ? 'border-[#E65300] bg-[#FFF3EC]/70 ring-2 ring-[#E65300]/15'
              : 'border-neutral-200 bg-white hover:border-neutral-300'
          }`}
        >
          <div className="text-[11px] font-medium text-neutral-500 flex items-center justify-between">
            <span>آية النهاية</span>
            {pickingSlot === 'end' && (
              <span className="text-[#E65300] font-semibold">اختر الآن</span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-bold text-[#0D1117] mt-1 truncate">
            {orderedEnd
              ? `${orderedEnd.chapterNameArabic} · آية ${orderedEnd.verseNumber}`
              : 'اختر آية النهاية'}
          </div>
        </button>
      </div>

      {/* قوائم السورة والآية */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-neutral-500 flex items-center gap-1.5">
          <BookOpen size={14} className="text-emerald-700" />
          <span>مصحف المدينة المنورة</span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            aria-label="اختيار السورة"
            value={dropdownChapterId}
            onChange={(e) => selectSurahDropdown(Number(e.target.value))}
            className="flex-1 sm:flex-initial min-h-[42px] px-3 rounded-xl bg-white border border-neutral-300 text-xs sm:text-sm font-semibold text-[#0D1117] focus:border-[#E65300] focus:outline-none cursor-pointer"
          >
            {chapters.length === 0 ? (
              <option value={2}>سورة البقرة</option>
            ) : (
              chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.id}. سورة {ch.nameArabic}
                </option>
              ))
            )}
          </select>

          <select
            aria-label="اختيار الآية"
            value={dropdownAyahNum}
            onChange={(e) => selectAyahDropdown(Number(e.target.value))}
            className="w-28 sm:w-32 min-h-[42px] px-3 rounded-xl bg-white border border-neutral-300 text-xs sm:text-sm font-semibold text-[#0D1117] tabular-nums focus:border-[#E65300] focus:outline-none cursor-pointer"
          >
            {ayahOptionsList.map((num) => (
              <option key={num} value={num}>
                آية {num}
              </option>
            ))}
          </select>
        </div>
      </div>

      <MushafPageView
        currentPage={currentPage}
        loadingPage={loadingPage}
        error={error}
        pageData={pageData}
        chapters={chapters}
        orderedStart={orderedStart}
        orderedEnd={orderedEnd}
        onTapVerse={selectVerseOnPage}
        onRetry={retryLoadPage}
      />

      {/* شريط التنقل بين صفحات المصحف */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={goToPreviousPage}
          disabled={currentPage <= 1 || loadingPage}
          aria-label="الصفحة السابقة"
          className="min-w-[44px] min-h-[42px] rounded-xl bg-white border border-neutral-300 hover:bg-neutral-50 flex items-center justify-center text-[#0D1117] disabled:opacity-40 cursor-pointer transition-colors"
        >
          <ChevronRight size={18} />
        </button>

        <select
          aria-label="اختيار رقم الصفحة"
          value={currentPage}
          onChange={(e) => setCurrentPage(Number(e.target.value))}
          className="min-h-[42px] px-4 rounded-xl bg-white border border-neutral-300 text-xs sm:text-sm font-semibold text-[#0D1117] tabular-nums focus:border-[#E65300] focus:outline-none cursor-pointer"
        >
          {pageNumbersList.map((p) => (
            <option key={p} value={p}>
              الصفحة {p} من {TOTAL_MUSHAF_PAGES}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={goToNextPage}
          disabled={currentPage >= TOTAL_MUSHAF_PAGES || loadingPage}
          aria-label="الصفحة التالية"
          className="min-w-[44px] min-h-[42px] rounded-xl bg-white border border-neutral-300 hover:bg-neutral-50 flex items-center justify-center text-[#0D1117] disabled:opacity-40 cursor-pointer transition-colors"
        >
          <ChevronLeft size={18} />
        </button>
      </div>

      <MushafRangeSummaryBar
        categoryLabel={categoryLabel}
        calculating={calculating}
        calculation={calculation}
        hasExistingValue={hasExistingValue}
        onConfirm={onConfirm}
        onClear={onClear}
      />
    </div>
  );
}

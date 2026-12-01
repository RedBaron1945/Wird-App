import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  Check,
  Loader2,
  AlertCircle,
  BookOpen,
  RotateCcw,
  CheckSquare,
} from 'lucide-react';
import {
  calculateMushafRange,
  getChapterNameFromList,
  getMushafChapters,
  getMushafPage,
  getVerseSelectionByKey,
  MushafChapter,
  MushafPageData,
  MushafRangeCalculation,
  TOTAL_MUSHAF_PAGES,
} from '../services/quranApi';
import { VerseSelection } from '../types';
import { formatPages } from '../data/mockData';

interface MushafRangePickerProps {
  categoryLabel: string;
  initialStartVerse?: VerseSelection;
  initialEndVerse?: VerseSelection;
  onConfirm: (result: MushafRangeCalculation) => void;
  onClear?: () => void;
  onBack: () => void;
  hasExistingValue: boolean;
}

const BISMILLAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

export function MushafRangePicker({
  categoryLabel,
  initialStartVerse,
  initialEndVerse,
  onConfirm,
  onClear,
  onBack,
  hasExistingValue,
}: MushafRangePickerProps) {
  const [chapters, setChapters] = useState<MushafChapter[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(
    initialStartVerse?.pageNumber ?? 2
  );
  const [pageData, setPageData] = useState<MushafPageData | null>(null);
  const [loadingPage, setLoadingPage] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const [startVerse, setStartVerse] = useState<VerseSelection | null>(
    initialStartVerse ?? null
  );
  const [endVerse, setEndVerse] = useState<VerseSelection | null>(
    initialEndVerse ?? null
  );
  // Which endpoint the next click/dropdown selection updates
  const [pickingSlot, setPickingSlot] = useState<'start' | 'end'>(
    initialStartVerse && !initialEndVerse ? 'end' : 'start'
  );

  const [calculation, setCalculation] = useState<MushafRangeCalculation | null>(
    null
  );
  const [calculating, setCalculating] = useState<boolean>(false);

  // Dropdown state synced with current page / selection
  const [dropdownChapterId, setDropdownChapterId] = useState<number>(
    initialStartVerse?.chapterId ?? 2
  );
  const [dropdownAyahNum, setDropdownAyahNum] = useState<number>(
    initialStartVerse?.verseNumber ?? 1
  );

  // Load 114 surahs once
  useEffect(() => {
    let active = true;
    getMushafChapters()
      .then((list) => {
        if (active) setChapters(list);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'تعذّر الاتصال بمصدر المصحف.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Load current Mushaf page
  useEffect(() => {
    let active = true;
    setLoadingPage(true);
    setError(null);
    getMushafPage(currentPage)
      .then((data) => {
        if (!active) return;
        setPageData(data);
        setLoadingPage(false);
        // Sync top dropdowns to first verse on page if dropdown chapter isn't on this page
        if (data.verses.length > 0) {
          const matchingOnPage = data.verses.find(
            (v) => v.chapterId === dropdownChapterId
          );
          if (!matchingOnPage) {
            setDropdownChapterId(data.verses[0].chapterId);
            setDropdownAyahNum(data.verses[0].verseNumber);
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadingPage(false);
        setError(
          err instanceof Error
            ? err.message
            : 'تعذّر تحميل صفحة المصحف، يرجى المحاولة مجددًا.'
        );
      });

    return () => {
      active = false;
    };
  }, [currentPage, reloadTick]);

  // Recalculate exact lines & pages automatically whenever startVerse / endVerse changes
  useEffect(() => {
    let active = true;
    if (!startVerse) {
      setCalculation(null);
      return;
    }
    const effectiveEnd = endVerse ?? startVerse;
    setCalculating(true);
    calculateMushafRange(startVerse, effectiveEnd)
      .then((result) => {
        if (!active) return;
        setCalculation(result);
        setCalculating(false);
      })
      .catch(() => {
        if (!active) return;
        setCalculating(false);
      });
    return () => {
      active = false;
    };
  }, [startVerse, endVerse]);

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === dropdownChapterId),
    [chapters, dropdownChapterId]
  );

  // Normalized selected verse ID bounds for highlighting
  const selectedBounds = useMemo(() => {
    if (!startVerse) return null;
    const end = endVerse ?? startVerse;
    return {
      minId: Math.min(startVerse.verseId, end.verseId),
      maxId: Math.max(startVerse.verseId, end.verseId),
    };
  }, [startVerse, endVerse]);

  const applyVerseSelection = (selection: VerseSelection) => {
    setDropdownChapterId(selection.chapterId);
    setDropdownAyahNum(selection.verseNumber);

    if (pickingSlot === 'start') {
      setStartVerse(selection);
      // If user picks a fresh start while an old end exists, clear old end so they pick the new end naturally
      if (endVerse) {
        setEndVerse(null);
      }
      setPickingSlot('end');
    } else {
      if (!startVerse) {
        setStartVerse(selection);
        setPickingSlot('end');
      } else {
        setEndVerse(selection);
        setPickingSlot('start');
      }
    }
  };

  const handleTapVerseOnPage = (verseKey: string) => {
    if (!pageData) return;
    const summary = pageData.verses.find((v) => v.verseKey === verseKey);
    if (!summary) return;
    const selection: VerseSelection = {
      verseId: summary.verseId,
      verseKey: summary.verseKey,
      chapterId: summary.chapterId,
      chapterNameArabic: getChapterNameFromList(chapters, summary.chapterId),
      verseNumber: summary.verseNumber,
      pageNumber: summary.pageNumber,
    };
    applyVerseSelection(selection);
  };

  const handleSelectSurahDropdown = async (newChapterId: number) => {
    setDropdownChapterId(newChapterId);
    setDropdownAyahNum(1);
    const ch = chapters.find((c) => c.id === newChapterId);
    if (ch) {
      setCurrentPage(ch.startPage);
    }
  };

  const handleSelectAyahDropdown = async (newAyahNum: number) => {
    setDropdownAyahNum(newAyahNum);
    if (!chapters.length) return;
    try {
      const sel = await getVerseSelectionByKey(
        dropdownChapterId,
        newAyahNum,
        chapters
      );
      setCurrentPage(sel.pageNumber);
      applyVerseSelection(sel);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذّر الانتقال إلى الآية.'
      );
    }
  };

  const handleSelectWholePage = () => {
    if (!pageData || pageData.verses.length === 0) return;
    const first = pageData.verses[0];
    const last = pageData.verses[pageData.verses.length - 1];

    const firstSel: VerseSelection = {
      verseId: first.verseId,
      verseKey: first.verseKey,
      chapterId: first.chapterId,
      chapterNameArabic: getChapterNameFromList(chapters, first.chapterId),
      verseNumber: first.verseNumber,
      pageNumber: first.pageNumber,
    };
    const lastSel: VerseSelection = {
      verseId: last.verseId,
      verseKey: last.verseKey,
      chapterId: last.chapterId,
      chapterNameArabic: getChapterNameFromList(chapters, last.chapterId),
      verseNumber: last.verseNumber,
      pageNumber: last.pageNumber,
    };

    setStartVerse(firstSel);
    setEndVerse(lastSel);
    setPickingSlot('start');
  };

  const handleResetSelection = () => {
    setStartVerse(null);
    setEndVerse(null);
    setCalculation(null);
    setPickingSlot('start');
  };

  const pageNumbersList = useMemo(
    () => Array.from({ length: TOTAL_MUSHAF_PAGES }, (_, i) => i + 1),
    []
  );

  const ayahOptionsList = useMemo(() => {
    const count = activeChapter?.versesCount ?? 7;
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [activeChapter]);

  // Determine ordered display start/end
  const orderedStart =
    startVerse && endVerse
      ? startVerse.verseId <= endVerse.verseId
        ? startVerse
        : endVerse
      : startVerse;
  const orderedEnd =
    startVerse && endVerse
      ? startVerse.verseId <= endVerse.verseId
        ? endVerse
        : startVerse
      : startVerse;

  return (
    <div className="space-y-4">
      {/* Header row with Back + Category name + Quick Whole-Page button */}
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
            onClick={handleSelectWholePage}
            disabled={loadingPage || !pageData}
            className="min-h-[36px] px-3 rounded-xl bg-emerald-50 border border-emerald-200/80 hover:bg-emerald-100/70 text-xs font-semibold text-emerald-800 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <CheckSquare size={14} />
            <span>تحديد الصفحة كاملة</span>
          </button>

          {startVerse && (
            <button
              type="button"
              onClick={handleResetSelection}
              title="إعادة التحديد"
              className="min-h-[36px] px-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs text-neutral-600 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">مسح التحديد</span>
            </button>
          )}
        </div>
      </div>

      {/* Start & End Ayah Selector Indicators */}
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

      {/* Top Mushaf Dropdown Controls (matching reference: Surah dropdown + Ayah dropdown) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-neutral-500 flex items-center gap-1.5">
          <BookOpen size={14} className="text-emerald-700" />
          <span>مصحف المدينة المنورة</span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            aria-label="اختيار السورة"
            value={dropdownChapterId}
            onChange={(e) => handleSelectSurahDropdown(Number(e.target.value))}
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
            onChange={(e) => handleSelectAyahDropdown(Number(e.target.value))}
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

      {/* Main Mushaf Page Frame (exact Madinah Mushaf line-by-line display) */}
      <div className="rounded-2xl bg-[#EBF6E5] border border-[#C6DFBA] p-3.5 sm:p-5">
        {loadingPage ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-neutral-600">
            <Loader2 size={24} className="animate-spin text-emerald-700" />
            <span className="text-xs font-medium">
              جارٍ تحميل صفحة المصحف {currentPage}...
            </span>
          </div>
        ) : error ? (
          <div className="py-10 px-4 flex flex-col items-center justify-center gap-2 text-center text-red-700">
            <AlertCircle size={22} />
            <p className="text-xs sm:text-sm font-medium">{error}</p>
            <button
              type="button"
              onClick={() => setReloadTick((t) => t + 1)}
              className="mt-1 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : pageData ? (
          <div className="space-y-1.5">
            {pageData.lines.map((line) => {
              const startingChapters =
                pageData.surahStartsByLine[line.lineNumber] ?? [];

              // Group consecutive words on this line by verseKey for clean click targets
              const verseSegments: {
                verseKey: string;
                verseId: number;
                words: typeof line.words;
              }[] = [];

              for (const w of line.words) {
                const lastSeg = verseSegments[verseSegments.length - 1];
                if (lastSeg && lastSeg.verseKey === w.verseKey) {
                  lastSeg.words.push(w);
                } else {
                  verseSegments.push({
                    verseKey: w.verseKey,
                    verseId: w.verseId,
                    words: [w],
                  });
                }
              }

              return (
                <React.Fragment key={line.lineNumber}>
                  {/* Surah Header Banner + Bismillah before verse 1 */}
                  {startingChapters.map((chId) => {
                    const ch = chapters.find((c) => c.id === chId);
                    return (
                      <div key={`surah-banner-${chId}`} className="mb-3 mt-1">
                        <div className="w-full py-2 px-4 rounded-xl bg-white/90 border border-[#CFE3C5] text-center">
                          <span className="font-display text-sm sm:text-base font-bold text-[#2E3A2F]">
                            سورة {ch?.nameArabic ?? chId}
                          </span>
                          {ch?.nameSimple && (
                            <span className="text-xs text-neutral-500 mr-2 font-sans">
                              {ch.nameSimple}
                            </span>
                          )}
                        </div>
                        {ch?.bismillahPre && (
                          <div className="font-mushaf text-center text-lg sm:text-xl text-[#0F4266] mt-2 leading-loose">
                            {BISMILLAH_TEXT}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Single Mushaf Line (1..15) */}
                  <div className="flex items-baseline gap-2 py-0.5 border-b border-[#D7E9CE]/60 last:border-b-0">
                    <span
                      title={`السطر ${line.lineNumber} من المصحف`}
                      className="text-[10px] font-mono tabular-nums text-[#638063] w-4 text-center shrink-0 select-none"
                    >
                      {line.lineNumber}
                    </span>
                    <div
                      dir="rtl"
                      className="flex-1 text-center font-mushaf text-[20px] sm:text-[23px] leading-[2.05] tracking-normal"
                    >
                      {verseSegments.map((seg, segIdx) => {
                        const isSelected =
                          selectedBounds !== null &&
                          seg.verseId >= selectedBounds.minId &&
                          seg.verseId <= selectedBounds.maxId;
                        const isEndpoint =
                          (orderedStart &&
                            seg.verseId === orderedStart.verseId) ||
                          (orderedEnd && seg.verseId === orderedEnd.verseId);

                        return (
                          <span
                            key={`${line.lineNumber}-${seg.verseKey}-${segIdx}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleTapVerseOnPage(seg.verseKey)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleTapVerseOnPage(seg.verseKey);
                              }
                            }}
                            title={`سورة ${getChapterNameFromList(chapters, seg.words[0].chapterId)} - آية ${seg.words[0].verseNumber}`}
                            className={`inline cursor-pointer rounded-md px-1 py-0.5 transition-colors ${
                              isSelected
                                ? isEndpoint
                                  ? 'text-[#146C2E] bg-[#16A34A]/20 font-normal'
                                  : 'text-[#15803D] bg-[#16A34A]/12'
                                : 'text-[#0E4A73] hover:bg-white/70'
                            }`}
                          >
                            {seg.words.map((w) =>
                              w.charType === 'end' ? (
                                <span
                                  key={w.id}
                                  className="inline-block mx-0.5 text-[16px] sm:text-[18px] opacity-90"
                                >
                                  ({w.textUthmani})
                                </span>
                              ) : (
                                <React.Fragment key={w.id}>
                                  {w.textUthmani}{' '}
                                </React.Fragment>
                              )
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Bottom Mushaf Page Navigator (<  الصفحة N  >) matching screenshot */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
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
          onClick={() =>
            setCurrentPage((p) => Math.min(TOTAL_MUSHAF_PAGES, p + 1))
          }
          disabled={currentPage >= TOTAL_MUSHAF_PAGES || loadingPage}
          aria-label="الصفحة التالية"
          className="min-w-[44px] min-h-[42px] rounded-xl bg-white border border-neutral-300 hover:bg-neutral-50 flex items-center justify-center text-[#0D1117] disabled:opacity-40 cursor-pointer transition-colors"
        >
          <ChevronLeft size={18} />
        </button>
      </div>

      {/* Live Automatic Page Calculation Bar */}
      <div className="p-4 rounded-2xl bg-[#F7F8FA] border border-neutral-200 space-y-3">
        {calculating ? (
          <div className="flex items-center justify-center gap-2 py-2 text-xs text-neutral-600">
            <Loader2 size={15} className="animate-spin text-[#E65300]" />
            <span>جارٍ احتساب عدد الصفحات...</span>
          </div>
        ) : calculation ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-medium text-neutral-700">
                {calculation.formattedSummary}
              </div>
              <span className="font-display text-base font-bold text-[#E65300] tabular-nums">
                {formatPages(calculation.pages)} صفحة
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onConfirm(calculation)}
                className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#0D1117] hover:bg-[#1F2733] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Check size={17} />
                <span>
                  اعتماد {categoryLabel} ({formatPages(calculation.pages)} صفحة)
                </span>
              </button>

              {hasExistingValue && onClear && (
                <button
                  type="button"
                  onClick={onClear}
                  className="min-h-[46px] px-3.5 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  حذف
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="text-xs text-neutral-500 text-center py-1">
            انقر على <strong>آية البداية</strong> ثم <strong>آية النهاية</strong> في المصحف أعلاه ليتم احتساب عدد الصفحات تلقائيًا.
          </p>
        )}
      </div>
    </div>
  );
}

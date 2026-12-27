/**
 * هوك إدارة منطق اختيار نطاق الآيات من المصحف والتحقق من ترتيبه وحساب عدد الصفحات.
 * يفصل حالة جلب صفحات المصحف والسور والتحديد عن مكونات العرض المرئية.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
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

// المدة القصوى بين نقرتين على نفس الآية لاعتبارهما «نقرة مزدوجة»
const DOUBLE_TAP_MS = 450;
// بادئة مفتاح حفظ آخر صفحة تصفّحها الطالب في localStorage
const LAST_PAGE_STORAGE_PREFIX = 'wird_mushaf_last_page_v1_';

// يقرأ آخر صفحة محفوظة (ويتأكد أنها رقم صفحة صحيح بين 1 و 604)
function readSavedPage(storageKey?: string): number | null {
  if (!storageKey) return null;
  try {
    const raw = window.localStorage.getItem(`${LAST_PAGE_STORAGE_PREFIX}${storageKey}`);
    if (!raw) return null;
    const num = Number(raw);
    if (Number.isInteger(num) && num >= 1 && num <= TOTAL_MUSHAF_PAGES) {
      return num;
    }
  } catch {
    // تجاهل تعذر الوصول إلى localStorage
  }
  return null;
}

// يحفظ رقم الصفحة الحالية ليفتح المصحف عليها في المرة القادمة
function writeSavedPage(storageKey: string | undefined, page: number) {
  if (!storageKey) return;
  try {
    window.localStorage.setItem(`${LAST_PAGE_STORAGE_PREFIX}${storageKey}`, String(page));
  } catch {
    // تجاهل
  }
}

// خيارات الهوك: بداية ونهاية محددة مسبقًا (عند التعديل) ومفتاح حفظ الصفحة
interface UseMushafRangeOptions {
  initialStartVerse?: VerseSelection;
  initialEndVerse?: VerseSelection;
  /** آخر موضع سجّله الطالب سابقًا (للاختصار داخل نافذة الانتقال) */
  lastRecordedVerse?: VerseSelection;
  /** مفتاح الفئة لحفظ آخر صفحة تصفّحها الطالب (الافتراضي صفحة 2 عند عدم وجود حفظ سابق) */
  storageKey?: string;
}

/**
 * هوك نافذة المصحف: يحمّل الصفحات وأسماء السور، ويدير اختيار آية البداية والنهاية،
 * ثم يحسب عدد الصفحات والأسطر بين الآيتين.
 */
export function useMushafRange({
  initialStartVerse,
  initialEndVerse,
  storageKey,
}: UseMushafRangeOptions) {
  const [chapters, setChapters] = useState<MushafChapter[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(
    () => initialStartVerse?.pageNumber ?? readSavedPage(storageKey) ?? 2,
  );
  const [pageData, setPageData] = useState<MushafPageData | null>(null);
  const [loadingPage, setLoadingPage] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const [startVerse, setStartVerse] = useState<VerseSelection | null>(initialStartVerse ?? null);
  const [endVerse, setEndVerse] = useState<VerseSelection | null>(initialEndVerse ?? null);
  const [pickingSlot, setPickingSlot] = useState<'start' | 'end'>(
    initialStartVerse && !initialEndVerse ? 'end' : 'start',
  );

  const [calculation, setCalculation] = useState<MushafRangeCalculation | null>(null);
  const [calculating, setCalculating] = useState<boolean>(false);

  const [dropdownChapterId, setDropdownChapterId] = useState<number>(
    initialStartVerse?.chapterId ?? 2,
  );
  const [dropdownAyahNum, setDropdownAyahNum] = useState<number>(
    initialStartVerse?.verseNumber ?? 1,
  );

  const [scrollTarget, setScrollTarget] = useState<{
    verseKey: string;
    token: number;
  } | null>(() => (initialStartVerse ? { verseKey: initialStartVerse.verseKey, token: 1 } : null));

  const [selectingSurahId, setSelectingSurahId] = useState<number | null>(null);
  const surahSelectSeqRef = useRef<number>(0);

  const lastVerseTapRef = useRef<{
    verseKey: string;
    time: number;
    preStart: VerseSelection | null;
    preEnd: VerseSelection | null;
  } | null>(null);

  // تحميل قائمة السور مرة واحدة عند فتح النافذة
  useEffect(() => {
    let active = true;
    getMushafChapters()
      .then((list) => {
        if (active) setChapters(list);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذّر الاتصال بمصدر المصحف.');
      });
    return () => {
      active = false;
    };
  }, []);

  // تحميل بيانات الصفحة الحالية كلما تغيّر رقمها
  useEffect(() => {
    let active = true;
    setLoadingPage(true);
    setError(null);

    getMushafPage(currentPage)
      .then((data) => {
        if (!active) return;
        setPageData(data);
        setLoadingPage(false);

        if (data.verses.length === 0) return;
        const matchingOnPage = data.verses.find((v) => v.chapterId === dropdownChapterId);
        if (!matchingOnPage) {
          setDropdownChapterId(data.verses[0].chapterId);
          setDropdownAyahNum(data.verses[0].verseNumber);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadingPage(false);
        setError(
          err instanceof Error ? err.message : 'تعذّر تحميل صفحة المصحف، يرجى المحاولة مجددًا.',
        );
      });

    return () => {
      active = false;
    };
  }, [currentPage, reloadTick]);

  // حفظ آخر صفحة زارها الطالب في هذه الفئة تلقائيًا
  useEffect(() => {
    writeSavedPage(storageKey, currentPage);
  }, [storageKey, currentPage]);

  // إعادة احتساب الصفحات تلقائيًا كلما تغيّرت آية البداية أو النهاية
  useEffect(() => {
    let active = true;
    const effectiveStart = startVerse ?? endVerse;
    const effectiveEnd = endVerse ?? startVerse;
    if (!effectiveStart || !effectiveEnd) {
      setCalculation(null);
      return;
    }

    setCalculating(true);
    calculateMushafRange(effectiveStart, effectiveEnd)
      .then((result) => {
        if (!active) return;
        setCalculation(result);
        setCalculating(false);
      })
      .catch(() => {
        if (active) setCalculating(false);
      });

    return () => {
      active = false;
    };
  }, [startVerse, endVerse]);

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === dropdownChapterId),
    [chapters, dropdownChapterId],
  );

  const selectedBounds = useMemo(() => {
    const a = startVerse ?? endVerse;
    const b = endVerse ?? startVerse;
    if (!a || !b) return null;
    return {
      minId: Math.min(a.verseId, b.verseId),
      maxId: Math.max(a.verseId, b.verseId),
    };
  }, [startVerse, endVerse]);

  // ترتيب آيتي البداية والنهاية تصاعديًا عند وجود الطرفين مع السماح بإلغاء أحدهما بشكل مستقل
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
      : endVerse;

  const clearStartVerse = () => {
    lastVerseTapRef.current = null;
    if (!orderedStart) return;
    if (orderedEnd && orderedEnd.verseId !== orderedStart.verseId) {
      setStartVerse(null);
      setEndVerse(orderedEnd);
      setPickingSlot('start');
    } else {
      setStartVerse(null);
      setEndVerse(null);
      setCalculation(null);
      setPickingSlot('start');
    }
  };

  const clearEndVerse = () => {
    lastVerseTapRef.current = null;
    if (!orderedEnd) return;
    if (orderedStart && orderedStart.verseId !== orderedEnd.verseId) {
      setStartVerse(orderedStart);
      setEndVerse(null);
      setPickingSlot('end');
    } else {
      setStartVerse(null);
      setEndVerse(null);
      setCalculation(null);
      setPickingSlot('start');
    }
  };

  const applyVerseSelection = (selection: VerseSelection) => {
    setDropdownChapterId(selection.chapterId);
    setDropdownAyahNum(selection.verseNumber);

    if (pickingSlot === 'start') {
      // إذا كانت النهاية محددة والبداية فارغة (بعد إلغاء البداية)، نُبقي النهاية ونعبّئ البداية
      if (!startVerse && endVerse) {
        setStartVerse(selection);
        setPickingSlot('end');
        return;
      }
      setStartVerse(selection);
      if (endVerse) setEndVerse(null);
      setPickingSlot('end');
      return;
    }

    if (!startVerse && !endVerse) {
      setStartVerse(selection);
      setPickingSlot('end');
      return;
    }

    setEndVerse(selection);
    setPickingSlot('start');
  };

  const selectVerseOnPage = (verseKey: string) => {
    if (!pageData) return;
    const summary = pageData.verses.find((v) => v.verseKey === verseKey);
    if (!summary) return;

    const now = Date.now();
    const prevTap = lastVerseTapRef.current;

    // نقرتان على آية البداية أو النهاية تُلغيان تحديدها مباشرة دون فقدان الطرف الآخر
    if (prevTap && prevTap.verseKey === verseKey && now - prevTap.time <= DOUBLE_TAP_MS) {
      lastVerseTapRef.current = null;
      const preStart = prevTap.preStart;
      const preEnd = prevTap.preEnd;
      const preOrderedStart =
        preStart && preEnd ? (preStart.verseId <= preEnd.verseId ? preStart : preEnd) : preStart;
      const preOrderedEnd =
        preStart && preEnd ? (preStart.verseId <= preEnd.verseId ? preEnd : preStart) : preEnd;

      const wasStart = preOrderedStart?.verseKey === verseKey;
      const wasEnd = preOrderedEnd?.verseKey === verseKey;

      if (wasStart && wasEnd) {
        setStartVerse(null);
        setEndVerse(null);
        setCalculation(null);
        setPickingSlot('start');
        return;
      }
      if (wasStart) {
        if (preOrderedEnd && preOrderedEnd.verseKey !== verseKey) {
          setStartVerse(null);
          setEndVerse(preOrderedEnd);
          setPickingSlot('start');
        } else {
          setStartVerse(null);
          setEndVerse(null);
          setCalculation(null);
          setPickingSlot('start');
        }
        return;
      }
      if (wasEnd) {
        if (preOrderedStart && preOrderedStart.verseKey !== verseKey) {
          setStartVerse(preOrderedStart);
          setEndVerse(null);
          setPickingSlot('end');
        } else {
          setStartVerse(null);
          setEndVerse(null);
          setCalculation(null);
          setPickingSlot('start');
        }
        return;
      }

      if (orderedStart?.verseKey === verseKey) {
        clearStartVerse();
        return;
      }
      if (orderedEnd?.verseKey === verseKey) {
        clearEndVerse();
        return;
      }
    }

    lastVerseTapRef.current = {
      verseKey,
      time: now,
      preStart: startVerse,
      preEnd: endVerse,
    };

    applyVerseSelection({
      verseId: summary.verseId,
      verseKey: summary.verseKey,
      chapterId: summary.chapterId,
      chapterNameArabic: getChapterNameFromList(chapters, summary.chapterId),
      verseNumber: summary.verseNumber,
      pageNumber: summary.pageNumber,
    });
  };

  const triggerScrollToVerse = (verseKey: string) => {
    setScrollTarget((prev) => ({
      verseKey,
      token: (prev?.token ?? 0) + 1,
    }));
  };

  const selectSurahDropdown = (newChapterId: number) => {
    setDropdownChapterId(newChapterId);
    setDropdownAyahNum(1);
    const ch = chapters.find((c) => c.id === newChapterId);
    if (ch) {
      setCurrentPage(ch.startPage);
      triggerScrollToVerse(`${newChapterId}:1`);
    }
  };

  const selectAyahDropdown = async (newAyahNum: number, chapterIdOverride?: number) => {
    const targetChapterId = chapterIdOverride ?? dropdownChapterId;
    if (chapterIdOverride !== undefined) {
      setDropdownChapterId(chapterIdOverride);
    }
    setDropdownAyahNum(newAyahNum);
    if (!chapters.length) return;
    try {
      const sel = await getVerseSelectionByKey(targetChapterId, newAyahNum, chapters);
      setCurrentPage(sel.pageNumber);
      applyVerseSelection(sel);
      triggerScrollToVerse(sel.verseKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر الانتقال إلى الآية.');
    }
  };

  const jumpToVerse = (verse: VerseSelection) => {
    setCurrentPage(verse.pageNumber);
    setDropdownChapterId(verse.chapterId);
    setDropdownAyahNum(verse.verseNumber);
    triggerScrollToVerse(verse.verseKey);
  };

  const selectWholePage = () => {
    if (!pageData || pageData.verses.length === 0) return;
    lastVerseTapRef.current = null;
    const first = pageData.verses[0];
    const last = pageData.verses[pageData.verses.length - 1];

    setStartVerse({
      verseId: first.verseId,
      verseKey: first.verseKey,
      chapterId: first.chapterId,
      chapterNameArabic: getChapterNameFromList(chapters, first.chapterId),
      verseNumber: first.verseNumber,
      pageNumber: first.pageNumber,
    });
    setEndVerse({
      verseId: last.verseId,
      verseKey: last.verseKey,
      chapterId: last.chapterId,
      chapterNameArabic: getChapterNameFromList(chapters, last.chapterId),
      verseNumber: last.verseNumber,
      pageNumber: last.pageNumber,
    });
    setPickingSlot('start');
  };

  // تحديد السورة كاملة من أول آية حتى آخر آية في السورة
  const selectWholeSurah = async (chapterId: number) => {
    const chapter = chapters.find((c) => c.id === chapterId);
    if (!chapter || chapter.versesCount <= 0) return;

    const seq = ++surahSelectSeqRef.current;
    lastVerseTapRef.current = null;

    const buildFromSummary = (summary: {
      verseId: number;
      verseKey: string;
      chapterId: number;
      verseNumber: number;
      pageNumber: number;
    }): VerseSelection => ({
      verseId: summary.verseId,
      verseKey: summary.verseKey,
      chapterId: summary.chapterId,
      chapterNameArabic: chapter.nameArabic,
      verseNumber: summary.verseNumber,
      pageNumber: summary.pageNumber,
    });

    // مسار فوري إذا كانت السورة بأكملها ضمن الصفحة المعروضة حاليًا
    if (
      pageData &&
      pageData.pageNumber === chapter.startPage &&
      chapter.startPage === chapter.endPage
    ) {
      const firstSummary = pageData.verses.find(
        (v) => v.chapterId === chapterId && v.verseNumber === 1,
      );
      const lastSummary = pageData.verses.find(
        (v) => v.chapterId === chapterId && v.verseNumber === chapter.versesCount,
      );
      if (firstSummary && lastSummary) {
        setStartVerse(buildFromSummary(firstSummary));
        setEndVerse(buildFromSummary(lastSummary));
        setDropdownChapterId(chapterId);
        setDropdownAyahNum(1);
        setPickingSlot('start');
        return;
      }
    }

    setSelectingSurahId(chapterId);
    try {
      const [startPageData, endPageData] = await Promise.all([
        pageData && pageData.pageNumber === chapter.startPage
          ? Promise.resolve(pageData)
          : getMushafPage(chapter.startPage),
        chapter.endPage === chapter.startPage
          ? pageData && pageData.pageNumber === chapter.startPage
            ? Promise.resolve(pageData)
            : getMushafPage(chapter.startPage)
          : pageData && pageData.pageNumber === chapter.endPage
            ? Promise.resolve(pageData)
            : getMushafPage(chapter.endPage),
      ]);

      const firstSummary = startPageData.verses.find(
        (v) => v.chapterId === chapterId && v.verseNumber === 1,
      );
      const lastSummary = endPageData.verses.find(
        (v) => v.chapterId === chapterId && v.verseNumber === chapter.versesCount,
      );

      const [startSel, endSel] = await Promise.all([
        firstSummary
          ? Promise.resolve(buildFromSummary(firstSummary))
          : getVerseSelectionByKey(chapterId, 1, chapters),
        lastSummary
          ? Promise.resolve(buildFromSummary(lastSummary))
          : getVerseSelectionByKey(chapterId, chapter.versesCount, chapters),
      ]);

      if (surahSelectSeqRef.current !== seq) return;
      setStartVerse(startSel);
      setEndVerse(endSel);
      setDropdownChapterId(chapterId);
      setDropdownAyahNum(1);
      setPickingSlot('start');
    } catch (err) {
      if (surahSelectSeqRef.current !== seq) return;
      setError(err instanceof Error ? err.message : 'تعذّر تحديد السورة كاملة.');
    } finally {
      if (surahSelectSeqRef.current === seq) {
        setSelectingSurahId(null);
      }
    }
  };

  const resetSelection = () => {
    lastVerseTapRef.current = null;
    setStartVerse(null);
    setEndVerse(null);
    setCalculation(null);
    setPickingSlot('start');
  };

  // يحوّل مفتاح الآية (مثل 2:255) إلى معلومات اختيار كاملة من بيانات الصفحة المعروضة
  const buildSelectionFromPage = (verseKey: string): VerseSelection | null => {
    if (!pageData) return null;
    const summary = pageData.verses.find((v) => v.verseKey === verseKey);
    if (!summary) return null;
    return {
      verseId: summary.verseId,
      verseKey: summary.verseKey,
      chapterId: summary.chapterId,
      chapterNameArabic: getChapterNameFromList(chapters, summary.chapterId),
      verseNumber: summary.verseNumber,
      pageNumber: summary.pageNumber,
    };
  };

  const setVerseAsStart = (verseKey: string) => {
    const sel = buildSelectionFromPage(verseKey);
    if (!sel) return;
    lastVerseTapRef.current = null;
    setDropdownChapterId(sel.chapterId);
    setDropdownAyahNum(sel.verseNumber);
    setStartVerse(sel);
    if (!endVerse) {
      setPickingSlot('end');
    }
  };

  const setVerseAsEnd = (verseKey: string) => {
    const sel = buildSelectionFromPage(verseKey);
    if (!sel) return;
    lastVerseTapRef.current = null;
    setDropdownChapterId(sel.chapterId);
    setDropdownAyahNum(sel.verseNumber);
    setEndVerse(sel);
    setPickingSlot(startVerse ? 'start' : 'start');
  };

  const goToPreviousPage = () => setCurrentPage((p) => Math.max(1, p - 1));
  const goToNextPage = () => setCurrentPage((p) => Math.min(TOTAL_MUSHAF_PAGES, p + 1));
  const retryLoadPage = () => setReloadTick((t) => t + 1);

  return {
    chapters,
    currentPage,
    setCurrentPage,
    pageData,
    loadingPage,
    error,
    startVerse,
    endVerse,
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
    selectWholeSurah,
    selectingSurahId,
    clearStartVerse,
    clearEndVerse,
    resetSelection,
    goToPreviousPage,
    goToNextPage,
    retryLoadPage,
  };
}

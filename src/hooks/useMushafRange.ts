/**
 * هوك منطق «اختيار نطاق آيات من المصحف» (يستخدمه المكوّن MushafRangePicker).
 *
 * يدير:
 *  - الصفحة الحالية وتحميل بياناتها من Quran.com.
 *  - آية البداية وآية النهاية، وأيّهما يختار المستخدم الآن (pickingSlot).
 *  - إعادة حساب عدد الصفحات تلقائيًا كلما تغيّرت الآيتان.
 *  - القوائم المنسدلة (السورة / الآية) للقفز السريع.
 *
 * فصل المنطق عن العرض يجعل المكوّن المرئي بسيطًا: يستدعي الهوك ويرسم النتائج فقط.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  calculateMushafRange,
  getChapterNameFromList,
  getMushafChapters,
  getMushafPage,
  getVerseSelectionByKey,
  MushafChapter,
  MushafPageData,
  MushafRangeCalculation,
  MushafVerseSummary,
  TOTAL_MUSHAF_PAGES,
} from '../services/quranApi';
import { VerseSelection } from '../types';

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function useMushafRange(
  initialStartVerse?: VerseSelection,
  initialEndVerse?: VerseSelection,
) {
  const [chapters, setChapters] = useState<MushafChapter[]>([]);
  // نبدأ من صفحة الآية المحفوظة سابقًا، أو من الصفحة 2 (بداية البقرة)
  const [currentPage, setCurrentPage] = useState(initialStartVerse?.pageNumber ?? 2);
  const [pageData, setPageData] = useState<MushafPageData | null>(null);
  const [loadingPage, setLoadingPage] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0); // زيادته تعيد تحميل الصفحة

  const [startVerse, setStartVerse] = useState<VerseSelection | null>(initialStartVerse ?? null);
  const [endVerse, setEndVerse] = useState<VerseSelection | null>(initialEndVerse ?? null);
  // أي الآيتين ستُحدَّد عند النقرة التالية
  const [pickingSlot, setPickingSlot] = useState<'start' | 'end'>(
    initialStartVerse && !initialEndVerse ? 'end' : 'start',
  );

  const [calculation, setCalculation] = useState<MushafRangeCalculation | null>(null);
  const [calculating, setCalculating] = useState(false);

  const [dropdownChapterId, setDropdownChapterId] = useState(initialStartVerse?.chapterId ?? 2);
  const [dropdownAyahNum, setDropdownAyahNum] = useState(initialStartVerse?.verseNumber ?? 1);

  // ── تحميل قائمة السور مرة واحدة ──
  // (المتغير active يمنع تحديث الحالة إن أُغلق المكوّن قبل وصول الرد)
  useEffect(() => {
    let active = true;
    getMushafChapters()
      .then((list) => active && setChapters(list))
      .catch((err) => active && setError(errorText(err, 'تعذّر الاتصال بمصدر المصحف.')));
    return () => {
      active = false;
    };
  }, []);

  // ── تحميل الصفحة الحالية عند تغيّر رقمها ──
  useEffect(() => {
    let active = true;
    setLoadingPage(true);
    setError(null);

    getMushafPage(currentPage)
      .then((data) => {
        if (!active) return;
        setPageData(data);
        setLoadingPage(false);
        // مزامنة قائمة السور المنسدلة مع السورة الظاهرة في الصفحة
        const first = data.verses[0];
        if (first && !data.verses.some((v) => v.chapterId === dropdownChapterId)) {
          setDropdownChapterId(first.chapterId);
          setDropdownAyahNum(first.verseNumber);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadingPage(false);
        setError(errorText(err, 'تعذّر تحميل صفحة المصحف، يرجى المحاولة مجددًا.'));
      });

    return () => {
      active = false;
    };
  }, [currentPage, reloadTick]);

  // ── إعادة حساب الصفحات كلما تغيّرت آية البداية أو النهاية ──
  useEffect(() => {
    if (!startVerse) {
      setCalculation(null);
      return;
    }
    let active = true;
    setCalculating(true);
    calculateMushafRange(startVerse, endVerse ?? startVerse)
      .then((result) => active && setCalculation(result))
      .catch(() => {}) // عند الفشل نُبقي آخر نتيجة
      .finally(() => active && setCalculating(false));
    return () => {
      active = false;
    };
  }, [startVerse, endVerse]);

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === dropdownChapterId),
    [chapters, dropdownChapterId],
  );

  // البداية والنهاية مرتّبتان تصاعديًا مهما كان ترتيب النقر.
  // إن اختيرت آية واحدة فقط فهي البداية والنهاية معًا.
  const [orderedStart, orderedEnd] = useMemo<[VerseSelection | null, VerseSelection | null]>(() => {
    if (!startVerse) return [null, null];
    const end = endVerse ?? startVerse;
    return startVerse.verseId <= end.verseId ? [startVerse, end] : [end, startVerse];
  }, [startVerse, endVerse]);

  /** ملخص آية من الصفحة ← VerseSelection كاملة (مع اسم السورة) */
  const toSelection = (v: MushafVerseSummary): VerseSelection => ({
    verseId: v.verseId,
    verseKey: v.verseKey,
    chapterId: v.chapterId,
    chapterNameArabic: getChapterNameFromList(chapters, v.chapterId),
    verseNumber: v.verseNumber,
    pageNumber: v.pageNumber,
  });

  /**
   * يضع الآية المختارة في الخانة الحالية:
   *  - خانة البداية: تصبح آية البداية، تُمسح النهاية، وننتقل لاختيار النهاية.
   *  - خانة النهاية: تصبح آية النهاية، ونعود لاختيار البداية في النقرة التالية.
   */
  const applyVerseSelection = (selection: VerseSelection) => {
    setDropdownChapterId(selection.chapterId);
    setDropdownAyahNum(selection.verseNumber);

    if (pickingSlot === 'start' || !startVerse) {
      setStartVerse(selection);
      setEndVerse(null);
      setPickingSlot('end');
    } else {
      setEndVerse(selection);
      setPickingSlot('start');
    }
  };

  /** عند النقر على آية في صفحة المصحف */
  const selectVerseOnPage = (verseKey: string) => {
    const summary = pageData?.verses.find((v) => v.verseKey === verseKey);
    if (summary) applyVerseSelection(toSelection(summary));
  };

  /** عند اختيار سورة من القائمة: ننتقل لأول صفحة فيها */
  const selectSurahDropdown = (chapterId: number) => {
    setDropdownChapterId(chapterId);
    setDropdownAyahNum(1);
    const chapter = chapters.find((c) => c.id === chapterId);
    if (chapter) setCurrentPage(chapter.startPage);
  };

  /** عند اختيار آية من القائمة: نجلب صفحتها، ننتقل إليها، ونحددها */
  const selectAyahDropdown = async (verseNumber: number) => {
    setDropdownAyahNum(verseNumber);
    if (!chapters.length) return;
    try {
      const selection = await getVerseSelectionByKey(dropdownChapterId, verseNumber, chapters);
      setCurrentPage(selection.pageNumber);
      applyVerseSelection(selection);
    } catch (err) {
      setError(errorText(err, 'تعذّر الانتقال إلى الآية.'));
    }
  };

  /** تحديد الصفحة الحالية كاملة: من أول آية فيها إلى آخر آية */
  const selectWholePage = () => {
    const verses = pageData?.verses ?? [];
    if (verses.length === 0) return;
    setStartVerse(toSelection(verses[0]));
    setEndVerse(toSelection(verses[verses.length - 1]));
    setPickingSlot('start');
  };

  const resetSelection = () => {
    setStartVerse(null);
    setEndVerse(null);
    setPickingSlot('start');
  };

  return {
    chapters,
    activeChapter,
    pageData,
    loadingPage,
    error,
    currentPage,
    setCurrentPage,
    goToPreviousPage: () => setCurrentPage((p) => Math.max(1, p - 1)),
    goToNextPage: () => setCurrentPage((p) => Math.min(TOTAL_MUSHAF_PAGES, p + 1)),
    retryLoadPage: () => setReloadTick((t) => t + 1),
    pickingSlot,
    setPickingSlot,
    orderedStart,
    orderedEnd,
    calculation,
    calculating,
    dropdownChapterId,
    dropdownAyahNum,
    selectVerseOnPage,
    selectSurahDropdown,
    selectAyahDropdown,
    selectWholePage,
    resetSelection,
  };
}

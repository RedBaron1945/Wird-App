/**
 * عارض صفحة المصحف بالرسم العثماني بخط قرآني محلي مضمّن:
 * - عرض الآيات كعناصر display:inline داخل فقرة واحدة بمحاذاة طبيعية (يمين أو توسيط) وبلا justify أو تمديد للسطر الأخير
 * - تغليف آخر كلمة في كل آية مع رقمها ﴿N﴾ داخل span.ayah-tail (white-space: nowrap) لمنع انفصال الرقم عن كلمته
 * - البسملة بتوسيط متوازن (text-align: center; text-wrap: balance)
 * - تظليل برتقالي فاتح للآيات المحددة مع box-decoration-break: clone وعلامتي «البداية» و«النهاية»
 * - زر «حدد السورة كاملة» بجانب اسم السورة، ولمس آمن وسحب لتقليب الصفحات وضغط طويل لقائمة البداية/النهاية.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, CheckSquare, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import {
  getChapterNameFromList,
  MushafChapter,
  MushafPageData,
  MushafPageVerseWords,
  MushafWord,
} from '../../services/quranApi';
import { VerseSelection } from '../../types';
import { MushafTextAlign } from './MushafDisplayPopover';

// نص البسملة الذي يظهر في بداية السور
const BISMILLAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
// إعدادات اللمس: أقل مسافة للسحب، نسبة الاتجاه، حد الحركة للنقر، ومدة الضغط الطويل
const SWIPE_MIN_X = 48;
const SWIPE_AXIS_RATIO = 1.35;
const TAP_MOVE_THRESHOLD_PX = 8;
const LONG_PRESS_MS = 460;

// أحجام الخط المتاحة لكل درجة (في وضع المصحف ووضع النص المتصل)
// معاملات التكبير والتصغير فوق الحجم الافتراضي clamp(1.35rem, 1.05rem + 1.4vw, 1.9rem)
const FONT_SCALE_BY_STEP = [0.88, 1, 1.12, 1.24, 1.38] as const;

// عتبة عدد الكلمات لاعتبار المقطع قصيرًا (سورة قصيرة أو بضع آيات) وتطبيق text-wrap: balance عليه
const SHORT_PARAGRAPH_WORD_LIMIT = 45;

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

// تحويل رقم الآية الرقمي إلى أرقام عربية مشرقية دقيقة (يضمن ظهور ١ كـ ١ دائمًا دون التباس)
function toArabicIndicDigits(value: number): string {
  return String(value).replace(/\d/g, (d) => ARABIC_INDIC_DIGITS[Number(d)]);
}

// القائمة التي تظهر عند الضغط الطويل على آية
interface VerseContextMenu {
  verseKey: string;
  chapterName: string;
  verseNumber: number;
  x: number;
  y: number;
}

interface SurahSection {
  chapterId: number;
  startsHere: boolean;
  verses: MushafPageVerseWords[];
}

interface MushafPageViewProps {
  currentPage: number;
  loadingPage: boolean;
  error: string | null;
  pageData: MushafPageData | null;
  chapters: MushafChapter[];
  selectedBounds: { minId: number; maxId: number } | null;
  orderedStart: VerseSelection | null;
  orderedEnd: VerseSelection | null;
  scrollTarget: { verseKey: string; token: number } | null;
  textAlign: MushafTextAlign;
  fontSizeStep: number;
  nightMode: boolean;
  canGoPrevious: boolean;
  canGoNext: boolean;
  selectingSurahId?: number | null;
  onTapVerse: (verseKey: string) => void;
  onSelectWholeSurah: (chapterId: number) => void;
  onSetVerseAsStart: (verseKey: string) => void;
  onSetVerseAsEnd: (verseKey: string) => void;
  onSwipePreviousPage: () => void;
  onSwipeNextPage: () => void;
  onOpenJumpSheet: () => void;
  onRetry: () => void;
}

// يجمّع آيات الصفحة في مقاطع حسب السورة بحيث تكون آيات كل سورة داخل فقرة واحدة نظيفة
function groupVerseBlocksBySurah(verseBlocks: MushafPageVerseWords[]): SurahSection[] {
  const sections: SurahSection[] = [];
  for (const vb of verseBlocks) {
    const last = sections[sections.length - 1];
    if (last && last.chapterId === vb.chapterId && vb.verseNumber !== 1) {
      last.verses.push(vb);
    } else {
      sections.push({
        chapterId: vb.chapterId,
        startsHere: vb.verseNumber === 1,
        verses: [vb],
      });
    }
  }
  return sections;
}

// عرض صفحة المصحف: الأسطر والآيات، السحب للتنقل، والنقر لاختيار الآيات
export function MushafPageView({
  currentPage,
  loadingPage,
  error,
  pageData,
  chapters,
  selectedBounds,
  orderedStart,
  orderedEnd,
  scrollTarget,
  textAlign,
  fontSizeStep,
  nightMode,
  canGoPrevious,
  canGoNext,
  selectingSurahId = null,
  onTapVerse,
  onSelectWholeSurah,
  onSetVerseAsStart,
  onSetVerseAsEnd,
  onSwipePreviousPage,
  onSwipeNextPage,
  onOpenJumpSheet,
  onRetry,
}: MushafPageViewProps) {
  const [swipeOffsetX, setSwipeOffsetX] = useState<number>(0);
  const [contextMenu, setContextMenu] = useState<VerseContextMenu | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const lastScrolledTokenRef = useRef<number>(0);

  // تتبّع السحب الأفقي لتقليب الصفحات
  const pageTouchRef = useRef<{
    x: number;
    y: number;
    isHorizontal: boolean | null;
  } | null>(null);

  // تتبّع اللمسة على الآية (عتبة حركة 8px + مؤقت الضغط الطويل)
  const verseGestureRef = useRef<{
    verseKey: string;
    startX: number;
    startY: number;
    moved: boolean;
    longPressed: boolean;
    timerId: number | null;
  } | null>(null);

  const suppressNextClickRef = useRef<boolean>(false);

  const clearLongPressTimer = () => {
    if (
      verseGestureRef.current?.timerId !== null &&
      verseGestureRef.current?.timerId !== undefined
    ) {
      window.clearTimeout(verseGestureRef.current.timerId);
      verseGestureRef.current.timerId = null;
    }
  };

  useEffect(() => {
    return () => clearLongPressTimer();
  }, []);

  // إغلاق قائمة الضغط الطويل عند تبديل الصفحة أو الضغط على Escape
  useEffect(() => {
    setContextMenu(null);
  }, [currentPage]);

  useEffect(() => {
    if (!contextMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [contextMenu]);

  // الانزلاق التلقائي إلى الآية المختارة أو المستهدفة عند تحميل الصفحة
  useEffect(() => {
    if (loadingPage || !pageData || !scrollTarget) return;
    if (lastScrolledTokenRef.current === scrollTarget.token) return;

    const root = containerRef.current;
    if (!root) return;

    const safeKey = scrollTarget.verseKey.replace(/"/g, '\\"');
    const targetEl = root.querySelector<HTMLElement>(`[data-verse-key="${safeKey}"]`);
    if (!targetEl) return;

    lastScrolledTokenRef.current = scrollTarget.token;
    window.requestAnimationFrame(() => {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [loadingPage, pageData, scrollTarget]);

  const surahSections = useMemo(
    () => (pageData ? groupVerseBlocksBySurah(pageData.verseBlocks) : []),
    [pageData],
  );

  const openVerseContextMenu = (
    verseKey: string,
    chapterId: number,
    verseNumber: number,
    clientX: number,
    clientY: number,
  ) => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const clampedX = Math.max(115, Math.min(vw - 115, clientX));
    const clampedY = Math.max(90, Math.min(vh - 140, clientY));

    setContextMenu({
      verseKey,
      chapterName: getChapterNameFromList(chapters, chapterId),
      verseNumber,
      x: clampedX,
      y: clampedY,
    });
  };

  // أحداث اللمس على مستوى الصفحة (السحب الأفقي لتقليب الصفحات)
  const handlePageTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    pageTouchRef.current = { x: t.clientX, y: t.clientY, isHorizontal: null };
    setSwipeOffsetX(0);
  };

  // تتبّع حركة الإصبع، ثم الانتقال للصفحة التالية أو السابقة عند السحب أفقيًا
  const handlePageTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = pageTouchRef.current;
    if (!start || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (start.isHorizontal === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      start.isHorizontal = Math.abs(dx) > Math.abs(dy) * SWIPE_AXIS_RATIO;
    }

    if (start.isHorizontal) {
      // في المصحف RTL: السحب لليمين (dx > 0) يعرض الصفحة التالية (على اليسار)، ولليسار (dx < 0) السابقة
      const allowed = (dx > 0 && canGoNext) || (dx < 0 && canGoPrevious);
      const dampened = allowed
        ? Math.max(-26, Math.min(26, dx * 0.26))
        : Math.max(-8, Math.min(8, dx * 0.1));
      setSwipeOffsetX(dampened);
    }
  };

  const handlePageTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = pageTouchRef.current;
    pageTouchRef.current = null;
    setSwipeOffsetX(0);

    if (!start || e.changedTouches.length === 0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (Math.abs(dx) >= SWIPE_MIN_X && Math.abs(dx) > Math.abs(dy) * SWIPE_AXIS_RATIO) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 220);
      if (dx > 0 && canGoNext) {
        onSwipeNextPage();
      } else if (dx < 0 && canGoPrevious) {
        onSwipePreviousPage();
      }
    }
  };

  // أحداث اللمس/المؤشر على مستوى الآية (عتبة 8px + ضغط طويل)
  const handleVersePointerDown = (
    e: React.PointerEvent<HTMLSpanElement>,
    verseKey: string,
    chapterId: number,
    verseNumber: number,
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearLongPressTimer();

    const startX = e.clientX;
    const startY = e.clientY;

    const timerId = window.setTimeout(() => {
      if (!verseGestureRef.current || verseGestureRef.current.moved) return;
      verseGestureRef.current.longPressed = true;
      suppressNextClickRef.current = true;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(14);
        } catch {
          // تجاهل
        }
      }
      openVerseContextMenu(verseKey, chapterId, verseNumber, startX, startY);
    }, LONG_PRESS_MS);

    verseGestureRef.current = {
      verseKey,
      startX,
      startY,
      moved: false,
      longPressed: false,
      timerId,
    };
  };

  // أحداث الضغط على الآية: إلغاء الضغط الطويل إذا تحرك الإصبع، ثم معالجة النقر
  const handleVersePointerMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const g = verseGestureRef.current;
    if (!g || g.moved) return;
    const dist = Math.hypot(e.clientX - g.startX, e.clientY - g.startY);
    if (dist > TAP_MOVE_THRESHOLD_PX) {
      g.moved = true;
      clearLongPressTimer();
    }
  };

  const handleVersePointerUp = () => {
    const g = verseGestureRef.current;
    clearLongPressTimer();
    if (!g) return;
    if (g.moved || g.longPressed) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 220);
    }
    verseGestureRef.current = null;
  };

  const handleVersePointerCancel = () => {
    clearLongPressTimer();
    verseGestureRef.current = null;
  };

  // النقر على آية لاختيارها كبداية أو نهاية
  const handleVerseClick = (verseKey: string) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (contextMenu) {
      setContextMenu(null);
      return;
    }
    onTapVerse(verseKey);
  };

  // اسم السورة الظاهرة في أعلى الصفحة
  const pageSurahLabel = (() => {
    if (!pageData || pageData.verses.length === 0) return null;
    const firstCh = pageData.verses[0].chapterId;
    const lastCh = pageData.verses[pageData.verses.length - 1].chapterId;
    const firstName = getChapterNameFromList(chapters, firstCh);
    if (firstCh === lastCh) return `سورة ${firstName}`;
    return `سورة ${firstName} · ${getChapterNameFromList(chapters, lastCh)}`;
  })();

  // التحقق إن كانت السورة محددة بالكامل حاليًا (من الآية 1 إلى آخر آية)
  const isSurahFullySelected = (chId: number): boolean => {
    const chapter = chapters.find((c) => c.id === chId);
    if (!chapter || !orderedStart || !orderedEnd) return false;
    return (
      orderedStart.chapterId === chId &&
      orderedStart.verseNumber === 1 &&
      orderedEnd.chapterId === chId &&
      orderedEnd.verseNumber === chapter.versesCount
    );
  };

  // السور التي يظهر لها عنوان داخل الصفحة (لتفادي تكرار الزر في رأس الصفحة وعنوان السورة معًا)
  const headerSurahAction = (() => {
    if (loadingPage || !pageData || pageData.verses.length === 0 || chapters.length === 0) {
      return null;
    }
    const startingChapterIds = new Set(Object.values(pageData.surahStartsByLine).flat());
    const firstCh = pageData.verses[0].chapterId;
    if (startingChapterIds.has(firstCh)) return null;
    const lastCh = pageData.verses[pageData.verses.length - 1].chapterId;
    const firstName = getChapterNameFromList(chapters, firstCh);
    return {
      chapterId: firstCh,
      chapterName: firstName,
      label: firstCh === lastCh ? 'حدد السورة كاملة' : `حدد ${firstName} كاملة`,
    };
  })();

  const juzHizbLabel = (() => {
    if (!pageData) return null;
    const parts: string[] = [];
    if (pageData.juzNumber) parts.push(`الجزء ${pageData.juzNumber}`);
    if (pageData.hizbNumber) parts.push(`الحزب ${pageData.hizbNumber}`);
    return parts.length > 0 ? parts.join(' · ') : null;
  })();

  const fontScale =
    FONT_SCALE_BY_STEP[Math.max(0, Math.min(FONT_SCALE_BY_STEP.length - 1, fontSizeStep))];
  const scaledFontSize =
    fontScale === 1 ? undefined : `calc(clamp(1.35rem, 1.05rem + 1.4vw, 1.9rem) * ${fontScale})`;

  const getVerseHighlightBg = (
    isSelected: boolean,
    isStart: boolean,
    isEnd: boolean,
  ): string | undefined => {
    if (!isSelected) return undefined;
    if (isStart || isEnd) {
      return nightMode ? 'rgba(232, 89, 12, 0.28)' : 'rgba(232, 89, 12, 0.14)';
    }
    return nightMode ? 'rgba(232, 89, 12, 0.14)' : 'rgba(232, 89, 12, 0.065)';
  };

  const renderBadge = (label: 'البداية' | 'النهاية') => (
    <span className="font-sans text-[10px] font-bold bg-[#e8590c] text-white rounded px-1.5 py-0.5 leading-none align-middle mx-1 select-none inline-block">
      {label}
    </span>
  );

  // رمز نهاية الآية القياسي ۝ (U+06DD) متبوعًا بالرقم مباشرة ليرسمه خط Amiri Quran موسّطًا تلقائيًا
  const renderAyahEndMarker = (verseNumber: number) => (
    <span
      className="mushaf-ayah-end"
      style={{
        color: nightMode ? '#d4b15e' : '#a88332',
      }}
    >
      {'\u06DD'}
      {toArabicIndicDigits(verseNumber)}
    </span>
  );

  // تغليف آخر كلمة في كل آية مع رمز نهايتها ۝N داخل span.ayah-tail (white-space: nowrap)
  const renderVerseWords = (words: MushafWord[], verseNumber: number) => {
    if (words.length === 0) return null;

    const lastWord = words[words.length - 1];
    const hasTrailingEnd = lastWord.charType === 'end';

    if (hasTrailingEnd) {
      if (words.length === 1) {
        return (
          <span className="ayah-tail" style={{ whiteSpace: 'nowrap' }}>
            {renderAyahEndMarker(verseNumber)}
          </span>
        );
      }

      const precedingWord = words[words.length - 2];
      const leadingWords = words.slice(0, -2);

      return (
        <>
          {leadingWords.map((w) =>
            w.charType === 'end' ? (
              <React.Fragment key={w.id}>{renderAyahEndMarker(w.verseNumber)} </React.Fragment>
            ) : (
              <React.Fragment key={w.id}>{w.textUthmani} </React.Fragment>
            ),
          )}
          <span className="ayah-tail" style={{ whiteSpace: 'nowrap' }}>
            {precedingWord.textUthmani} {renderAyahEndMarker(verseNumber)}
          </span>
        </>
      );
    }

    return words.map((w, idx) => (
      <React.Fragment key={w.id}>
        {w.charType === 'end' ? renderAyahEndMarker(w.verseNumber) : w.textUthmani}
        {idx < words.length - 1 ? ' ' : ''}
      </React.Fragment>
    ));
  };

  const renderSelectSurahButton = (chId: number, label: string, chapterName: string) => {
    const isLoading = selectingSurahId === chId;
    const isFullySelected = isSurahFullySelected(chId);
    const isDisabled = chapters.length === 0 || selectingSurahId !== null;

    return (
      <button
        type="button"
        disabled={isDisabled}
        onClick={(e) => {
          e.stopPropagation();
          onSelectWholeSurah(chId);
        }}
        aria-label={`حدد سورة ${chapterName} كاملة`}
        aria-pressed={isFullySelected}
        className={`min-h-[26px] px-2 py-0.5 rounded-md border text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
          isFullySelected
            ? 'bg-[#E65300] border-[#E65300] text-white'
            : nightMode
              ? 'bg-[#E65300]/15 border-[#E65300]/40 text-[#fdba74] hover:bg-[#E65300] hover:text-white'
              : 'bg-[#fff4ec] border-[#f0c5a6] text-[#C2410C] hover:bg-[#E65300] hover:border-[#E65300] hover:text-white'
        }`}
      >
        {isLoading ? (
          <Loader2 size={12} className="animate-spin shrink-0" aria-hidden="true" />
        ) : isFullySelected ? (
          <Check size={12} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
        ) : (
          <CheckSquare size={12} className="shrink-0" aria-hidden="true" />
        )}
        <span>{isFullySelected ? 'تم تحديد السورة' : label}</span>
      </button>
    );
  };

  const renderSurahBanner = (chId: number) => {
    const chapter = chapters.find((c) => c.id === chId);
    const chapterName = chapter?.nameArabic ?? String(chId);
    return (
      <div key={`surah-banner-${chId}`} className="max-w-[38rem] mx-auto mt-2 mb-1.5">
        <div
          className={`w-full py-1 px-2.5 sm:px-3 rounded-lg border flex items-center justify-between gap-2 relative ${
            nightMode
              ? 'bg-[#222836] border-[#3d4759] text-[#ece7db]'
              : 'bg-[#f5ecd7]/90 border-[#d6c294] text-[#2a2215]'
          }`}
        >
          <span className="font-display text-xs sm:text-sm font-bold truncate">
            سورة {chapterName}
          </span>
          {renderSelectSurahButton(chId, 'حدد السورة كاملة', chapterName)}
        </div>
        {chapter?.bismillahPre && (
          <p
            dir="rtl"
            className={`mushaf-bismillah font-mushaf mt-1.5 mb-0.5 ${
              nightMode ? 'text-[#ece7db]' : 'text-[#1f2937]'
            }`}
            style={{
              fontSize: scaledFontSize ?? 'clamp(1.25rem, 1rem + 1.2vw, 1.75rem)',
            }}
          >
            {BISMILLAH_TEXT}
          </p>
        )}
      </div>
    );
  };

  const isCenteredSpecialPage = currentPage === 1 || currentPage === 2;
  const resolvedParagraphAlign: MushafTextAlign = isCenteredSpecialPage ? 'center' : textAlign;

  return (
    <div
      ref={containerRef}
      onTouchStart={handlePageTouchStart}
      onTouchMove={handlePageTouchMove}
      onTouchEnd={handlePageTouchEnd}
      onTouchCancel={() => {
        pageTouchRef.current = null;
        setSwipeOffsetX(0);
      }}
      className={`rounded-2xl border px-3 sm:px-6 pt-2 pb-2.5 flex flex-col min-h-full justify-between transition-transform duration-150 ease-out ${
        nightMode
          ? 'bg-[#1a1f29] border-[#2d3545] text-[#ece7db]'
          : 'bg-[#fbf7ee] border-[#e4d9c3] text-[#1f2937]'
      }`}
      style={swipeOffsetX !== 0 ? { transform: `translateX(${swipeOffsetX}px)` } : undefined}
    >
      {/* رأس الصفحة الصغير بإطار زخرفي رفيع (السورة + زر تحديد السورة كاملة + الجزء/الحزب) */}
      <div
        className={`flex items-center justify-between gap-2 pb-1.5 mb-2 border-b shrink-0 ${
          nightMode ? 'border-[#2e3748]' : 'border-[#e5d8bc]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded-md border truncate ${
              nightMode
                ? 'border-[#3d4759] bg-[#222836] text-[#e8dfc8]'
                : 'border-[#d7c49b] bg-[#f5ecd7]/70 text-[#4a3b20]'
            }`}
          >
            {pageSurahLabel ?? `صفحة ${currentPage}`}
          </span>

          {headerSurahAction &&
            renderSelectSurahButton(
              headerSurahAction.chapterId,
              headerSurahAction.label,
              headerSurahAction.chapterName,
            )}
        </div>

        {juzHizbLabel && (
          <span
            className={`text-[11px] font-semibold tabular-nums shrink-0 ${
              nightMode ? 'text-[#b6a98a]' : 'text-[#7c6946]'
            }`}
          >
            {juzHizbLabel}
          </span>
        )}
      </div>

      {/* متن الصفحة: فقرة نصية طبيعية بآيات display:inline بلا justify أو تمديد للسطر الأخير */}
      {loadingPage ? (
        <div
          className={`flex-1 py-16 flex flex-col items-center justify-center gap-2.5 ${
            nightMode ? 'text-neutral-400' : 'text-[#6f624c]'
          }`}
        >
          <Loader2 size={22} className="animate-spin text-[#E65300]" />
          <span className="text-xs font-medium">جارٍ تحميل الصفحة {currentPage}...</span>
        </div>
      ) : error ? (
        <div className="flex-1 py-10 px-4 flex flex-col items-center justify-center gap-2 text-center text-red-600">
          <AlertCircle size={22} />
          <p className="text-xs sm:text-sm font-medium">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-1 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : pageData ? (
        <div className="flex-1 py-1 space-y-3">
          {surahSections.map((section, sectionIdx) => {
            const sectionWordCount = section.verses.reduce(
              (sum, vb) => sum + vb.words.filter((w) => w.charType !== 'end').length,
              0,
            );
            const isShortParagraph = sectionWordCount <= SHORT_PARAGRAPH_WORD_LIMIT;

            return (
              <div key={`${section.chapterId}-${sectionIdx}`}>
                {section.startsHere && renderSurahBanner(section.chapterId)}

                <p
                  dir="rtl"
                  className={`mushaf-text-flow font-mushaf ${
                    isShortParagraph ? 'mushaf-text-balance' : 'mushaf-text-pretty'
                  } ${resolvedParagraphAlign === 'center' ? 'text-center' : 'text-right'}`}
                  style={scaledFontSize ? { fontSize: scaledFontSize } : undefined}
                >
                  {section.verses.map((vb, verseIdx) => {
                    const isSelected =
                      selectedBounds !== null &&
                      vb.verseId >= selectedBounds.minId &&
                      vb.verseId <= selectedBounds.maxId;
                    const isStart = Boolean(orderedStart && vb.verseId === orderedStart.verseId);
                    const isEnd = Boolean(orderedEnd && vb.verseId === orderedEnd.verseId);
                    const bgColor = getVerseHighlightBg(isSelected, isStart, isEnd);

                    return (
                      <React.Fragment key={vb.verseKey}>
                        <span
                          data-verse-key={vb.verseKey}
                          role="button"
                          tabIndex={0}
                          onPointerDown={(e) =>
                            handleVersePointerDown(e, vb.verseKey, vb.chapterId, vb.verseNumber)
                          }
                          onPointerMove={handleVersePointerMove}
                          onPointerUp={handleVersePointerUp}
                          onPointerCancel={handleVersePointerCancel}
                          onClick={() => handleVerseClick(vb.verseKey)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            openVerseContextMenu(
                              vb.verseKey,
                              vb.chapterId,
                              vb.verseNumber,
                              e.clientX,
                              e.clientY,
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onTapVerse(vb.verseKey);
                            }
                          }}
                          style={bgColor ? { backgroundColor: bgColor } : undefined}
                          className="mushaf-verse-span inline cursor-pointer px-[0.14em] py-[0.06em] transition-colors touch-manipulation select-none"
                        >
                          {isStart && renderBadge('البداية')}
                          {renderVerseWords(vb.words, vb.verseNumber)}
                          {isEnd && renderBadge('النهاية')}
                        </span>
                        {verseIdx < section.verses.length - 1 ? ' ' : ''}
                      </React.Fragment>
                    );
                  })}
                </p>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* رقم الصفحة وأسهم التنقل البديلة (في RTL: السابقة على اليمين ›، التالية على اليسار ‹) */}
      <div
        className={`flex items-center justify-between gap-2 pt-1.5 mt-2 border-t shrink-0 ${
          nightMode ? 'border-[#2e3748]' : 'border-[#e5d8bc]'
        }`}
      >
        <button
          type="button"
          onClick={onSwipePreviousPage}
          disabled={!canGoPrevious}
          aria-label="الصفحة السابقة"
          className={`min-w-[38px] min-h-[34px] rounded-lg flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 ${
            nightMode ? 'text-[#d4c8ae] hover:bg-white/10' : 'text-[#5b4a2b] hover:bg-[#efe4cc]'
          }`}
        >
          <ChevronRight size={18} />
        </button>

        <button
          type="button"
          onClick={onOpenJumpSheet}
          aria-label={`الصفحة ${currentPage} — اضغط للانتقال`}
          className={`min-h-[34px] px-3 rounded-lg text-xs font-bold tabular-nums flex items-center gap-2 transition-colors cursor-pointer ${
            nightMode ? 'text-[#d4b15e] hover:bg-white/10' : 'text-[#6c5730] hover:bg-[#efe4cc]'
          }`}
        >
          <span aria-hidden="true" className="w-5 h-px bg-current opacity-35" />
          <span>{currentPage}</span>
          <span aria-hidden="true" className="w-5 h-px bg-current opacity-35" />
        </button>

        <button
          type="button"
          onClick={onSwipeNextPage}
          disabled={!canGoNext}
          aria-label="الصفحة التالية"
          className={`min-w-[38px] min-h-[34px] rounded-lg flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 ${
            nightMode ? 'text-[#d4c8ae] hover:bg-white/10' : 'text-[#5b4a2b] hover:bg-[#efe4cc]'
          }`}
        >
          <ChevronLeft size={18} />
        </button>
      </div>

      {/* قائمة الضغط الطويل: «اجعلها البداية / النهاية» */}
      {contextMenu && (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setContextMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu(null);
          }}
        >
          <div
            role="menu"
            aria-label="خيارات الآية"
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${contextMenu.x}px`,
              top: `${contextMenu.y}px`,
              transform: 'translate(-50%, -100%)',
            }}
            className={`fixed z-50 w-52 rounded-2xl border shadow-2xl p-2 space-y-1 ${
              nightMode
                ? 'bg-[#1f2633] border-[#384357] text-[#ece7db]'
                : 'bg-white border-neutral-200 text-[#0D1117]'
            }`}
          >
            <div
              className={`px-2.5 py-1 text-[11px] font-bold border-b ${
                nightMode
                  ? 'border-[#313b4d] text-[#d4b15e]'
                  : 'border-neutral-100 text-neutral-500'
              }`}
            >
              {contextMenu.chapterName} · آية {contextMenu.verseNumber}
            </div>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onSetVerseAsStart(contextMenu.verseKey);
                setContextMenu(null);
              }}
              className={`w-full min-h-[40px] px-2.5 rounded-xl text-right text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                nightMode
                  ? 'hover:bg-[#e8590c]/20 text-[#ece7db]'
                  : 'hover:bg-[#fff4ec] text-[#0D1117]'
              }`}
            >
              <span>اجعلها البداية</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#e8590c]/15 text-[#e8590c]">
                البداية
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onSetVerseAsEnd(contextMenu.verseKey);
                setContextMenu(null);
              }}
              className={`w-full min-h-[40px] px-2.5 rounded-xl text-right text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                nightMode
                  ? 'hover:bg-[#e8590c]/20 text-[#ece7db]'
                  : 'hover:bg-[#fff4ec] text-[#0D1117]'
              }`}
            >
              <span>اجعلها النهاية</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#e8590c]/15 text-[#e8590c]">
                النهاية
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

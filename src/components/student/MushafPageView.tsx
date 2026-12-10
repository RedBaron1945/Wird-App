/**
 * عارض صفحة المصحف بالرسم العثماني:
 * - تخطيط المصحف (15 سطرًا بضبط كامل للأسطر وتوزيع ثابت مع clamp() لعرض الصفحة كاملة دون تمرير)
 * - وضع «تكبير» يحوّل العرض إلى نص منساب مريح للقراءة
 * - رأس زخرفي رفيع (السورة + الجزء/الحزب) ورقم الصفحة وأسهم RTL أسفل الصفحة
 * - علامة نهاية الآية ﴿N﴾ بحجم 0.8em ولون #b08d3c
 * - تظليل برتقالي فاتح مع علامتي «البداية» و«النهاية» وbox-decoration-break: clone
 * - لمس آمن (تجاهل الحركة > 8px)، سحب أفقي لتقليب الصفحات، وضغط طويل لقائمة «اجعلها البداية / النهاية»
 * - وضع نهاري كريمي (#fbf7ee / #1f2937) ووضع ليلي اختياري.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import {
  getChapterNameFromList,
  MushafChapter,
  MushafLine,
  MushafPageData,
} from '../../services/quranApi';
import { VerseSelection } from '../../types';
import { MushafLayoutMode } from './MushafDisplayPopover';

// نص البسملة الذي يظهر في بداية السور
const BISMILLAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
// إعدادات اللمس: أقل مسافة للسحب، نسبة الاتجاه، حد الحركة للنقر، ومدة الضغط الطويل
const SWIPE_MIN_X = 48;
const SWIPE_AXIS_RATIO = 1.35;
const TAP_MOVE_THRESHOLD_PX = 8;
const LONG_PRESS_MS = 460;

// أحجام الخط المتاحة لكل درجة (في وضع المصحف ووضع النص المتصل)
const MUSHAF_CLAMP_BY_STEP = [
  'clamp(13px, 3.65vw, 19px)',
  'clamp(14.5px, 4.05vw, 21px)',
  'clamp(16px, 4.45vw, 23px)',
] as const;

const FLOW_SIZE_BY_STEP = [20, 22, 24, 27, 30, 34] as const;

// القائمة التي تظهر عند الضغط الطويل على آية
interface VerseContextMenu {
  verseKey: string;
  chapterName: string;
  verseNumber: number;
  x: number;
  y: number;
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
  layoutMode: MushafLayoutMode;
  fontSizeStep: number;
  nightMode: boolean;
  canGoPrevious: boolean;
  canGoNext: boolean;
  onTapVerse: (verseKey: string) => void;
  onSetVerseAsStart: (verseKey: string) => void;
  onSetVerseAsEnd: (verseKey: string) => void;
  onSwipePreviousPage: () => void;
  onSwipeNextPage: () => void;
  onOpenJumpSheet: () => void;
  onRetry: () => void;
}

// يجمّع كلمات السطر المتجاورة حسب الآية لجعل النقر على أي جزء من الآية يحددها كاملة
function groupLineWordsByVerse(line: MushafLine) {
  const segments: {
    verseKey: string;
    verseId: number;
    chapterId: number;
    verseNumber: number;
    words: MushafLine['words'];
  }[] = [];

  for (const w of line.words) {
    const lastSeg = segments[segments.length - 1];
    if (lastSeg && lastSeg.verseKey === w.verseKey) {
      lastSeg.words.push(w);
    } else {
      segments.push({
        verseKey: w.verseKey,
        verseId: w.verseId,
        chapterId: w.chapterId,
        verseNumber: w.verseNumber,
        words: [w],
      });
    }
  }
  return segments;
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
  layoutMode,
  fontSizeStep,
  nightMode,
  canGoPrevious,
  canGoNext,
  onTapVerse,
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

  // خريطة أول وآخر سطر لكل آية على الصفحة لوضع علامتي «البداية» و«النهاية» مرة واحدة بدقة
  const verseLineOccurrence = useMemo(() => {
    const map = new Map<string, { firstLine: number; lastLine: number }>();
    if (!pageData) return map;
    for (const v of pageData.verses) {
      map.set(v.verseKey, { firstLine: v.firstLine, lastLine: v.lastLine });
    }
    return map;
  }, [pageData]);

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

  const juzHizbLabel = (() => {
    if (!pageData) return null;
    const parts: string[] = [];
    if (pageData.juzNumber) parts.push(`الجزء ${pageData.juzNumber}`);
    if (pageData.hizbNumber) parts.push(`الحزب ${pageData.hizbNumber}`);
    return parts.length > 0 ? parts.join(' · ') : null;
  })();

  const mushafFontSize =
    MUSHAF_CLAMP_BY_STEP[Math.max(0, Math.min(MUSHAF_CLAMP_BY_STEP.length - 1, fontSizeStep))];
  const flowFontSize =
    FLOW_SIZE_BY_STEP[Math.max(0, Math.min(FLOW_SIZE_BY_STEP.length - 1, fontSizeStep))];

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

  const renderVerseWords = (words: MushafLine['words']) =>
    words.map((w) =>
      w.charType === 'end' ? (
        <span
          key={w.id}
          className="inline whitespace-nowrap mx-[0.15em]"
          style={{
            fontSize: '0.8em',
            color: nightMode ? '#d4b15e' : '#b08d3c',
          }}
        >
          ﴿{w.textUthmani}﴾
        </span>
      ) : (
        <React.Fragment key={w.id}>{w.textUthmani} </React.Fragment>
      ),
    );

  const renderSurahBanner = (chId: number) => {
    const chapter = chapters.find((c) => c.id === chId);
    return (
      <div key={`surah-banner-${chId}`} className="my-1.5">
        <div
          className={`w-full py-1 px-3 rounded-lg border text-center relative ${
            nightMode
              ? 'bg-[#222836] border-[#3d4759] text-[#ece7db]'
              : 'bg-[#f5ecd7]/90 border-[#d6c294] text-[#2a2215]'
          }`}
        >
          <span className="font-display text-xs sm:text-sm font-bold">
            سورة {chapter?.nameArabic ?? chId}
          </span>
        </div>
        {chapter?.bismillahPre && (
          <div
            className={`font-mushaf text-center mt-0.5 leading-[2.0] ${
              nightMode ? 'text-[#ece7db]' : 'text-[#1f2937]'
            }`}
            style={{
              fontSize:
                layoutMode === 'mushaf' ? mushafFontSize : `${Math.max(19, flowFontSize - 2)}px`,
            }}
          >
            {BISMILLAH_TEXT}
          </div>
        )}
      </div>
    );
  };

  const isCenteredSpecialPage = currentPage === 1 || currentPage === 2;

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
      className={`rounded-2xl border px-3 sm:px-5 pt-2 pb-2 flex flex-col transition-transform duration-150 ease-out ${
        layoutMode === 'mushaf' ? 'min-h-full justify-between' : ''
      } ${
        nightMode
          ? 'bg-[#1a1f29] border-[#2d3545] text-[#ece7db]'
          : 'bg-[#fbf7ee] border-[#e4d9c3] text-[#1f2937]'
      }`}
      style={swipeOffsetX !== 0 ? { transform: `translateX(${swipeOffsetX}px)` } : undefined}
    >
      {/* رأس الصفحة الصغير بإطار زخرفي رفيع (السورة + الجزء/الحزب) */}
      <div
        className={`flex items-center justify-between gap-2 pb-1.5 mb-1 border-b shrink-0 ${
          nightMode ? 'border-[#2e3748]' : 'border-[#e5d8bc]'
        }`}
      >
        <span
          className={`text-[11px] font-bold px-2 py-0.5 rounded-md border truncate ${
            nightMode
              ? 'border-[#3d4759] bg-[#222836] text-[#e8dfc8]'
              : 'border-[#d7c49b] bg-[#f5ecd7]/70 text-[#4a3b20]'
          }`}
        >
          {pageSurahLabel ?? `صفحة ${currentPage}`}
        </span>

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

      {/* متن الصفحة: تخطيط المصحف (15 سطرًا ثابتة) أو وضع التكبير المنساب */}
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
        layoutMode === 'mushaf' ? (
          <div className="flex-1 flex flex-col justify-between py-0.5">
            {pageData.lines.map((line) => {
              const startingChapters = pageData.surahStartsByLine[line.lineNumber] ?? [];
              const verseSegments = groupLineWordsByVerse(line);
              const wordCount = line.words.filter((w) => w.charType !== 'end').length;
              const useCentered = isCenteredSpecialPage || wordCount < 3;

              return (
                <React.Fragment key={line.lineNumber}>
                  {startingChapters.map((chId) => renderSurahBanner(chId))}

                  <div
                    dir="rtl"
                    className={`font-mushaf overflow-visible ${
                      useCentered ? 'mushaf-line-centered' : 'mushaf-line-justified'
                    }`}
                    style={{
                      fontSize: mushafFontSize,
                      lineHeight: 2.1,
                    }}
                  >
                    {verseSegments.map((seg, segIdx) => {
                      const isSelected =
                        selectedBounds !== null &&
                        seg.verseId >= selectedBounds.minId &&
                        seg.verseId <= selectedBounds.maxId;
                      const isStart = Boolean(orderedStart && seg.verseId === orderedStart.verseId);
                      const isEnd = Boolean(orderedEnd && seg.verseId === orderedEnd.verseId);
                      const occ = verseLineOccurrence.get(seg.verseKey);
                      const showStartBadge = isStart && (!occ || occ.firstLine === line.lineNumber);
                      const showEndBadge = isEnd && (!occ || occ.lastLine === line.lineNumber);
                      const bgColor = getVerseHighlightBg(isSelected, isStart, isEnd);

                      return (
                        <span
                          key={`${line.lineNumber}-${seg.verseKey}-${segIdx}`}
                          data-verse-key={seg.verseKey}
                          role="button"
                          tabIndex={0}
                          onPointerDown={(e) =>
                            handleVersePointerDown(e, seg.verseKey, seg.chapterId, seg.verseNumber)
                          }
                          onPointerMove={handleVersePointerMove}
                          onPointerUp={handleVersePointerUp}
                          onPointerCancel={handleVersePointerCancel}
                          onClick={() => handleVerseClick(seg.verseKey)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            openVerseContextMenu(
                              seg.verseKey,
                              seg.chapterId,
                              seg.verseNumber,
                              e.clientX,
                              e.clientY,
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onTapVerse(seg.verseKey);
                            }
                          }}
                          style={bgColor ? { backgroundColor: bgColor } : undefined}
                          className="mushaf-verse-span inline cursor-pointer px-[0.16em] py-[0.06em] transition-colors touch-manipulation select-none"
                        >
                          {showStartBadge && renderBadge('البداية')}
                          {renderVerseWords(seg.words)}
                          {showEndBadge && renderBadge('النهاية')}
                        </span>
                      );
                    })}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        ) : (
          /* وضع «تكبير»: نص منساب مريح بـ span واحد لكل آية مع box-decoration-break: clone */
          <div
            dir="rtl"
            className="py-1.5 font-mushaf text-justify overflow-visible"
            style={{
              fontSize: `${flowFontSize}px`,
              lineHeight: 2.1,
            }}
          >
            {pageData.verseBlocks.map((vb) => {
              const isSelected =
                selectedBounds !== null &&
                vb.verseId >= selectedBounds.minId &&
                vb.verseId <= selectedBounds.maxId;
              const isStart = Boolean(orderedStart && vb.verseId === orderedStart.verseId);
              const isEnd = Boolean(orderedEnd && vb.verseId === orderedEnd.verseId);
              const bgColor = getVerseHighlightBg(isSelected, isStart, isEnd);

              return (
                <React.Fragment key={vb.verseKey}>
                  {vb.verseNumber === 1 && renderSurahBanner(vb.chapterId)}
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
                    className="mushaf-verse-span inline cursor-pointer px-[0.2em] py-[0.08em] transition-colors touch-manipulation select-none"
                  >
                    {isStart && renderBadge('البداية')}
                    {renderVerseWords(vb.words)}
                    {isEnd && renderBadge('النهاية')}
                  </span>{' '}
                </React.Fragment>
              );
            })}
          </div>
        )
      ) : null}

      {/* رقم الصفحة وأسهم التنقل البديلة (في RTL: السابقة على اليمين ›، التالية على اليسار ‹) */}
      <div
        className={`flex items-center justify-between gap-2 pt-1.5 mt-1 border-t shrink-0 ${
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

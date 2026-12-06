/**
 * عارض صفحة المصحف بالرسم العثماني، سطرًا بسطر كما في مصحف المدينة.
 *  - قبل السطر الذي تبدأ فيه سورة نعرض اسمها والبسملة.
 *  - كل آية قابلة للنقر، والآيات داخل النطاق المختار تُلوَّن بالأخضر.
 */
import React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import {
  getChapterNameFromList,
  MushafChapter,
  MushafLine,
  MushafPageData,
} from '../../services/quranApi';
import { VerseSelection } from '../../types';

const BISMILLAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

interface MushafPageViewProps {
  currentPage: number;
  loadingPage: boolean;
  error: string | null;
  pageData: MushafPageData | null;
  chapters: MushafChapter[];
  orderedStart: VerseSelection | null;
  orderedEnd: VerseSelection | null;
  onTapVerse: (verseKey: string) => void;
  onRetry: () => void;
}

// يجمّع كلمات السطر المتجاورة حسب الآية لجعل النقر على أي جزء من الآية يحددها كاملة
function groupLineWordsByVerse(line: MushafLine) {
  const segments: {
    verseKey: string;
    verseId: number;
    words: MushafLine['words'];
  }[] = [];

  for (const w of line.words) {
    const lastSeg = segments[segments.length - 1];
    if (lastSeg && lastSeg.verseKey === w.verseKey) {
      lastSeg.words.push(w);
    } else {
      segments.push({ verseKey: w.verseKey, verseId: w.verseId, words: [w] });
    }
  }
  return segments;
}

export function MushafPageView({
  currentPage,
  loadingPage,
  error,
  pageData,
  chapters,
  orderedStart,
  orderedEnd,
  onTapVerse,
  onRetry,
}: MushafPageViewProps) {
  return (
    <div className="rounded-2xl bg-[#EBF6E5] border border-[#C6DFBA] p-3.5 sm:p-5">
      {loadingPage ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-neutral-600">
          <Loader2 size={24} className="animate-spin text-emerald-700" />
          <span className="text-xs font-medium">جارٍ تحميل صفحة المصحف {currentPage}...</span>
        </div>
      ) : error ? (
        <div className="py-10 px-4 flex flex-col items-center justify-center gap-2 text-center text-red-700">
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
        <div className="space-y-1.5">
          {pageData.lines.map((line) => {
            const startingChapters = pageData.surahStartsByLine[line.lineNumber] ?? [];
            const verseSegments = groupLineWordsByVerse(line);

            return (
              <React.Fragment key={line.lineNumber}>
                {startingChapters.map((chId) => {
                  const chapter = chapters.find((c) => c.id === chId);
                  return (
                    <div key={`surah-banner-${chId}`} className="mb-3 mt-1">
                      <div className="w-full py-2 px-4 rounded-xl bg-white/90 border border-[#CFE3C5] text-center">
                        <span className="font-display text-sm sm:text-base font-bold text-[#2E3A2F]">
                          سورة {chapter?.nameArabic ?? chId}
                        </span>
                        {chapter?.nameSimple && (
                          <span className="text-xs text-neutral-500 mr-2 font-sans">
                            {chapter.nameSimple}
                          </span>
                        )}
                      </div>
                      {chapter?.bismillahPre && (
                        <div className="font-mushaf text-center text-lg sm:text-xl text-[#0F4266] mt-2 leading-loose">
                          {BISMILLAH_TEXT}
                        </div>
                      )}
                    </div>
                  );
                })}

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
                      // داخل النطاق المختار؟ وهل هي آية البداية أو النهاية نفسها؟
                      const isSelected =
                        orderedStart !== null &&
                        orderedEnd !== null &&
                        seg.verseId >= orderedStart.verseId &&
                        seg.verseId <= orderedEnd.verseId;
                      const isEndpoint =
                        seg.verseId === orderedStart?.verseId ||
                        seg.verseId === orderedEnd?.verseId;

                      return (
                        <span
                          key={`${line.lineNumber}-${seg.verseKey}-${segIdx}`}
                          role="button"
                          tabIndex={0}
                          onClick={() => onTapVerse(seg.verseKey)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onTapVerse(seg.verseKey);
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
                            // علامة نهاية الآية تُعرض برقمها بين قوسين
                            w.charType === 'end' ? (
                              <span
                                key={w.id}
                                className="inline-block mx-0.5 text-[16px] sm:text-[18px] opacity-90"
                              >
                                ({w.textUthmani})
                              </span>
                            ) : (
                              <React.Fragment key={w.id}>{w.textUthmani} </React.Fragment>
                            ),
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
  );
}

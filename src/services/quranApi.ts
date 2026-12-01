import { VerseSelection } from '../types';

const API_BASE = 'https://api.quran.com/api/v4';
export const TOTAL_MUSHAF_PAGES = 604;
export const LINES_PER_PAGE = 15;

export interface MushafChapter {
  id: number;
  nameArabic: string;
  nameSimple: string;
  versesCount: number;
  startPage: number;
  endPage: number;
  bismillahPre: boolean;
}

export interface MushafWord {
  id: number;
  verseId: number;
  verseKey: string;
  chapterId: number;
  verseNumber: number;
  textUthmani: string;
  charType: 'word' | 'end' | string;
  lineNumber: number;
  pageNumber: number;
}

export interface MushafVerseSummary {
  verseId: number;
  verseKey: string;
  chapterId: number;
  verseNumber: number;
  pageNumber: number;
  firstLine: number;
  lastLine: number;
}

export interface MushafLine {
  lineNumber: number;
  words: MushafWord[];
}

export interface MushafPageData {
  pageNumber: number;
  verses: MushafVerseSummary[];
  lines: MushafLine[];
  surahStartsByLine: Record<number, number[]>; // lineNumber -> chapterIds starting at that line
}

export interface MushafRangeCalculation {
  from: VerseSelection;
  to: VerseSelection;
  linesCount: number;
  pages: number;
  formattedSummary: string;
}

interface RawChapter {
  id: number;
  name_arabic: string;
  name_simple: string;
  verses_count: number;
  pages: [number, number];
  bismillah_pre: boolean;
}

interface RawWord {
  id: number;
  char_type_name: string;
  text_uthmani: string;
  line_number: number;
  page_number: number;
}

interface RawVerse {
  id: number;
  verse_number: number;
  verse_key: string;
  page_number: number;
  words: RawWord[];
}

let chaptersCache: MushafChapter[] | null = null;
let chaptersPromise: Promise<MushafChapter[]> | null = null;
const pageCache = new Map<number, MushafPageData>();
const pagePromiseCache = new Map<number, Promise<MushafPageData>>();
const verseLocationCache = new Map<string, VerseSelection>();

export async function getMushafChapters(): Promise<MushafChapter[]> {
  if (chaptersCache) return chaptersCache;
  if (chaptersPromise) return chaptersPromise;

  chaptersPromise = fetch(`${API_BASE}/chapters?language=ar`)
    .then((res) => {
      if (!res.ok) throw new Error('تعذّر تحميل قائمة السور من مصدر المصحف.');
      return res.json();
    })
    .then((data: { chapters: RawChapter[] }) => {
      const mapped: MushafChapter[] = (data.chapters ?? []).map((ch) => ({
        id: ch.id,
        nameArabic: ch.name_arabic,
        nameSimple: ch.name_simple,
        versesCount: ch.verses_count,
        startPage: ch.pages?.[0] ?? 1,
        endPage: ch.pages?.[1] ?? 1,
        bismillahPre: Boolean(ch.bismillah_pre),
      }));
      chaptersCache = mapped;
      return mapped;
    })
    .catch((err) => {
      chaptersPromise = null;
      throw err;
    });

  return chaptersPromise;
}

export function getChapterNameFromList(
  chapters: MushafChapter[],
  chapterId: number
): string {
  return chapters.find((c) => c.id === chapterId)?.nameArabic ?? `سورة ${chapterId}`;
}

export async function getMushafPage(
  pageNumber: number
): Promise<MushafPageData> {
  const safePage = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, Math.floor(pageNumber)));
  const cached = pageCache.get(safePage);
  if (cached) return cached;

  const inflight = pagePromiseCache.get(safePage);
  if (inflight) return inflight;

  const url = `${API_BASE}/verses/by_page/${safePage}?words=true&word_fields=text_uthmani,line_number,page_number&fields=verse_key,page_number`;

  const promise = fetch(url)
    .then((res) => {
      if (!res.ok) {
        throw new Error(`تعذّر تحميل صفحة المصحف رقم ${safePage}.`);
      }
      return res.json();
    })
    .then((data: { verses: RawVerse[] }) => {
      const lineMap = new Map<number, MushafWord[]>();
      const verses: MushafVerseSummary[] = [];
      const surahStartsByLine: Record<number, number[]> = {};

      for (const rawVerse of data.verses ?? []) {
        const [chStr] = rawVerse.verse_key.split(':');
        const chapterId = Number(chStr) || 1;
        const pageWords: MushafWord[] = [];

        for (const rawWord of rawVerse.words ?? []) {
          // Ensure word belongs to this Mushaf page
          if (rawWord.page_number && rawWord.page_number !== safePage) continue;
          const lineNum = rawWord.line_number || 1;

          const word: MushafWord = {
            id: rawWord.id,
            verseId: rawVerse.id,
            verseKey: rawVerse.verse_key,
            chapterId,
            verseNumber: rawVerse.verse_number,
            textUthmani: rawWord.text_uthmani,
            charType: rawWord.char_type_name,
            lineNumber: lineNum,
            pageNumber: safePage,
          };

          pageWords.push(word);
          const existingLine = lineMap.get(lineNum);
          if (existingLine) {
            existingLine.push(word);
          } else {
            lineMap.set(lineNum, [word]);
          }
        }

        if (pageWords.length > 0) {
          const lineNums = pageWords.map((w) => w.lineNumber);
          const firstLine = Math.min(...lineNums);
          const lastLine = Math.max(...lineNums);

          verses.push({
            verseId: rawVerse.id,
            verseKey: rawVerse.verse_key,
            chapterId,
            verseNumber: rawVerse.verse_number,
            pageNumber: safePage,
            firstLine,
            lastLine,
          });

          if (rawVerse.verse_number === 1) {
            if (!surahStartsByLine[firstLine]) {
              surahStartsByLine[firstLine] = [];
            }
            if (!surahStartsByLine[firstLine].includes(chapterId)) {
              surahStartsByLine[firstLine].push(chapterId);
            }
          }
        }
      }

      const lines: MushafLine[] = Array.from(lineMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([lineNumber, words]) => ({ lineNumber, words }));

      const pageData: MushafPageData = {
        pageNumber: safePage,
        verses,
        lines,
        surahStartsByLine,
      };

      pageCache.set(safePage, pageData);
      pagePromiseCache.delete(safePage);
      return pageData;
    })
    .catch((err) => {
      pagePromiseCache.delete(safePage);
      throw err;
    });

  pagePromiseCache.set(safePage, promise);
  return promise;
}

export async function getVerseSelectionByKey(
  chapterId: number,
  verseNumber: number,
  chapters: MushafChapter[]
): Promise<VerseSelection> {
  const key = `${chapterId}:${verseNumber}`;
  const cached = verseLocationCache.get(key);
  if (cached) return cached;

  const url = `${API_BASE}/verses/by_key/${key}?fields=verse_key,page_number`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`تعذّر الوصول إلى الآية ${verseNumber}.`);
  }
  const data: { verse: { id: number; verse_key: string; verse_number: number; page_number: number } } =
    await res.json();

  const selection: VerseSelection = {
    verseId: data.verse.id,
    verseKey: data.verse.verse_key,
    chapterId,
    chapterNameArabic: getChapterNameFromList(chapters, chapterId),
    verseNumber: data.verse.verse_number,
    pageNumber: data.verse.page_number,
  };

  verseLocationCache.set(key, selection);
  return selection;
}

export function formatLinesArabic(lines: number): string {
  if (lines === 1) return 'سطر واحد';
  if (lines === 2) return 'سطران';
  if (lines >= 3 && lines <= 10) return `${lines} أسطر`;
  return `${lines} سطرًا`;
}

export function buildRangeSummaryText(
  from: VerseSelection,
  to: VerseSelection,
  _linesCount?: number
): string {
  if (from.verseId === to.verseId) {
    return `سورة ${from.chapterNameArabic} (آية ${from.verseNumber})`;
  }
  if (from.chapterId === to.chapterId) {
    return `سورة ${from.chapterNameArabic} (من آية ${from.verseNumber} إلى ${to.verseNumber})`;
  }
  return `من ${from.chapterNameArabic} (${from.verseNumber}) إلى ${to.chapterNameArabic} (${to.verseNumber})`;
}

/**
 * Calculates exact Madinah Mushaf line count and page count (15 lines = 1 page)
 * between any two verses across the entire Quran.
 */
export async function calculateMushafRange(
  a: VerseSelection,
  b: VerseSelection
): Promise<MushafRangeCalculation> {
  const [from, to] = a.verseId <= b.verseId ? [a, b] : [b, a];

  let linesCount = 0;

  if (from.pageNumber === to.pageNumber) {
    const pageData = await getMushafPage(from.pageNumber);
    const lineSet = new Set<number>();
    for (const line of pageData.lines) {
      const touchesRange = line.words.some(
        (w) => w.verseId >= from.verseId && w.verseId <= to.verseId
      );
      if (touchesRange) {
        lineSet.add(line.lineNumber);
      }
    }
    linesCount = lineSet.size;
  } else {
    const [startPageData, endPageData] = await Promise.all([
      getMushafPage(from.pageNumber),
      getMushafPage(to.pageNumber),
    ]);

    const startLineSet = new Set<number>();
    for (const line of startPageData.lines) {
      if (line.words.some((w) => w.verseId >= from.verseId)) {
        startLineSet.add(line.lineNumber);
      }
    }

    const endLineSet = new Set<number>();
    for (const line of endPageData.lines) {
      if (line.words.some((w) => w.verseId <= to.verseId)) {
        endLineSet.add(line.lineNumber);
      }
    }

    let middleLines = 0;
    for (let p = from.pageNumber + 1; p < to.pageNumber; p++) {
      // Standard Madinah Mushaf pages are 15 lines; pages 1 & 2 have decorative frames (7 & 6 text lines)
      if (p === 1) middleLines += 7;
      else if (p === 2) middleLines += 6;
      else middleLines += LINES_PER_PAGE;
    }

    linesCount = startLineSet.size + middleLines + endLineSet.size;
  }

  const safeLines = Math.max(1, linesCount);
  const pages = Math.round((safeLines / LINES_PER_PAGE) * 100) / 100;

  return {
    from,
    to,
    linesCount: safeLines,
    pages,
    formattedSummary: buildRangeSummaryText(from, to, safeLines),
  };
}

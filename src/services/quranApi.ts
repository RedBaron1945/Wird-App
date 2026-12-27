/**
 * خدمة الاتصال بواجهة Quran.com (v4) لجلب السور وصفحات مصحف المدينة ومواقع الآيات.
 * توفّر دالة مستقلة ومخزّنة مؤقتًا (cached) لكل نوع طلب مع حساب عدد الأسطر والصفحات.
 */
import { VerseSelection } from '../types';

/**
 * عنوان واجهة Quran.com العامة (الإصدار 4).
 * ملاحظة: هذه الواجهة بدون مفتاح قديمة (deprecated)؛ يُفضَّل مستقبلًا نقلها لواجهة Quran Foundation عبر وسيط.
 */
const API_BASE = 'https://api.quran.com/api/v4';
// عدد صفحات مصحف المدينة، وعدد الأسطر في كل صفحة
export const TOTAL_MUSHAF_PAGES = 604;
export const LINES_PER_PAGE = 15;

// سورة واحدة: اسمها وعدد آياتها وصفحة بدايتها ونهايتها
export interface MushafChapter {
  id: number;
  nameArabic: string;
  nameSimple: string;
  versesCount: number;
  startPage: number;
  endPage: number;
  bismillahPre: boolean;
}

// كلمة واحدة في الصفحة مع رقم السطر والآية التي تتبعها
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

// ملخص آية في الصفحة (رقمها وسورتها)
export interface MushafVerseSummary {
  verseId: number;
  verseKey: string;
  chapterId: number;
  verseNumber: number;
  pageNumber: number;
  firstLine: number;
  lastLine: number;
}

// سطر واحد من الصفحة وكلماته
export interface MushafLine {
  lineNumber: number;
  words: MushafWord[];
}

// كلمات آية واحدة كما تظهر في الصفحة
export interface MushafPageVerseWords {
  verseId: number;
  verseKey: string;
  chapterId: number;
  verseNumber: number;
  words: MushafWord[];
}

// بيانات صفحة كاملة جاهزة للعرض
export interface MushafPageData {
  pageNumber: number;
  juzNumber?: number;
  hizbNumber?: number;
  verses: MushafVerseSummary[];
  verseBlocks: MushafPageVerseWords[];
  lines: MushafLine[];
  surahStartsByLine: Record<number, number[]>;
}

// نتيجة حساب المقدار بين آيتين (الصفحات والأسطر والنص الوصفي)
export interface MushafRangeCalculation {
  from: VerseSelection;
  to: VerseSelection;
  linesCount: number;
  pages: number;
  formattedSummary: string;
}

// الأشكال الخام كما ترجعها واجهة Quran.com (قبل تحويلها)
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
  v1_page?: number;
}

interface RawVerse {
  id: number;
  verse_number: number;
  verse_key: string;
  page_number: number;
  v1_page?: number;
  juz_number?: number;
  hizb_number?: number;
  words: RawWord[];
}

// ذاكرة مؤقتة داخل الجلسة حتى لا نطلب نفس السورة أو الصفحة مرتين
let chaptersCache: MushafChapter[] | null = null;
let chaptersPromise: Promise<MushafChapter[]> | null = null;
const pageCache = new Map<number, MushafPageData>();
const pagePromiseCache = new Map<number, Promise<MushafPageData>>();
const verseLocationCache = new Map<string, VerseSelection>();

// طلب نوع 1: جلب قائمة سور القرآن (114 سورة) مع تخزينها لتفادي تكرار الطلب في الجلسة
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

// يرجع اسم السورة بالعربية من رقمها
export function getChapterNameFromList(chapters: MushafChapter[], chapterId: number): string {
  return chapters.find((c) => c.id === chapterId)?.nameArabic ?? `سورة ${chapterId}`;
}

// يجمع كلمات الآية الموجودة في هذه الصفحة فقط ويوزعها على أسطرها
function collectVerseWordsForPage(
  rawVerse: RawVerse,
  chapterId: number,
  safePage: number,
  lineMap: Map<number, MushafWord[]>,
): MushafWord[] {
  const pageWords: MushafWord[] = [];

  for (const rawWord of rawVerse.words ?? []) {
    const wordPage = rawWord.v1_page ?? rawWord.page_number;
    if (wordPage && wordPage !== safePage) continue;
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
    if (existingLine) existingLine.push(word);
    else lineMap.set(lineNum, [word]);
  }

  return pageWords;
}

// يبني بيانات الصفحة (الأسطر، الآيات، بدايات السور، رقم الجزء) من رد الواجهة
function buildMushafPageData(safePage: number, rawVerses: RawVerse[]): MushafPageData {
  const lineMap = new Map<number, MushafWord[]>();
  const verses: MushafVerseSummary[] = [];
  const verseBlocks: MushafPageVerseWords[] = [];
  const surahStartsByLine: Record<number, number[]> = {};
  let juzNumber: number | undefined;
  let hizbNumber: number | undefined;

  for (const rawVerse of rawVerses) {
    if (juzNumber === undefined && typeof rawVerse.juz_number === 'number') {
      juzNumber = rawVerse.juz_number;
    }
    if (hizbNumber === undefined && typeof rawVerse.hizb_number === 'number') {
      hizbNumber = rawVerse.hizb_number;
    }

    const [chStr] = rawVerse.verse_key.split(':');
    const chapterId = Number(chStr) || 1;
    const pageWords = collectVerseWordsForPage(rawVerse, chapterId, safePage, lineMap);
    if (pageWords.length === 0) continue;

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

    verseBlocks.push({
      verseId: rawVerse.id,
      verseKey: rawVerse.verse_key,
      chapterId,
      verseNumber: rawVerse.verse_number,
      words: pageWords,
    });

    if (rawVerse.verse_number === 1) {
      surahStartsByLine[firstLine] ??= [];
      if (!surahStartsByLine[firstLine].includes(chapterId)) {
        surahStartsByLine[firstLine].push(chapterId);
      }
    }
  }

  const lines: MushafLine[] = Array.from(lineMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([lineNumber, words]) => ({ lineNumber, words }));

  return {
    pageNumber: safePage,
    juzNumber,
    hizbNumber,
    verses,
    verseBlocks,
    lines,
    surahStartsByLine,
  };
}

// طلب نوع 2: جلب كلمات وأسطر صفحة مصحف محددة (1..604) لعرضها وحساب نطاق الأسطر بدقة
export async function getMushafPage(pageNumber: number): Promise<MushafPageData> {
  const safePage = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, Math.floor(pageNumber)));
  const cached = pageCache.get(safePage);
  if (cached) return cached;

  const inflight = pagePromiseCache.get(safePage);
  if (inflight) return inflight;

  const url = `${API_BASE}/verses/by_page/${safePage}?mushaf=2&per_page=50&words=true&word_fields=text_uthmani,line_number,v1_page,page_number&fields=verse_key,page_number,v1_page,juz_number,hizb_number`;

  const promise = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`تعذّر تحميل صفحة المصحف رقم ${safePage}.`);
      return res.json();
    })
    .then((data: { verses: RawVerse[] }) => {
      const pageData = buildMushafPageData(safePage, data.verses ?? []);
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

// طلب نوع 3: جلب رقم الصفحة والمعرّف العام لآية مختارة (سورة:آية)
export async function getVerseSelectionByKey(
  chapterId: number,
  verseNumber: number,
  chapters: MushafChapter[],
): Promise<VerseSelection> {
  const key = `${chapterId}:${verseNumber}`;
  const cached = verseLocationCache.get(key);
  if (cached) return cached;

  const url = `${API_BASE}/verses/by_key/${key}?fields=verse_key,page_number,v1_page`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`تعذّر الوصول إلى الآية ${verseNumber}.`);
  }

  const data: {
    verse: {
      id: number;
      verse_key: string;
      verse_number: number;
      page_number: number;
      v1_page?: number;
    };
  } = await res.json();

  const selection: VerseSelection = {
    verseId: data.verse.id,
    verseKey: data.verse.verse_key,
    chapterId,
    chapterNameArabic: getChapterNameFromList(chapters, chapterId),
    verseNumber: data.verse.verse_number,
    pageNumber: data.verse.v1_page ?? data.verse.page_number,
  };

  verseLocationCache.set(key, selection);
  return selection;
}

export function buildRangeSummaryText(from: VerseSelection, to: VerseSelection): string {
  if (from.verseId === to.verseId) {
    return `سورة ${from.chapterNameArabic} (آية ${from.verseNumber})`;
  }
  if (from.chapterId === to.chapterId) {
    return `سورة ${from.chapterNameArabic} (من آية ${from.verseNumber} إلى ${to.verseNumber})`;
  }
  return `من ${from.chapterNameArabic} (${from.verseNumber}) إلى ${to.chapterNameArabic} (${to.verseNumber})`;
}

// يعدّ الأسطر في الصفحة التي تحتوي على كلمة واحدة على الأقل من المقدار المختار
function countMatchingLines(
  pageData: MushafPageData,
  matchesWord: (verseId: number) => boolean,
): number {
  const lineSet = new Set<number>();
  for (const line of pageData.lines) {
    if (line.words.some((w) => matchesWord(w.verseId))) {
      lineSet.add(line.lineNumber);
    }
  }
  return lineSet.size;
}

// تحويل عدد الأسطر في الصفحة الجزئية إلى أرباع صفحات منطقية
export function linesToQuarterPages(linesCount: number): number {
  if (linesCount <= 0) return 0;
  if (linesCount <= 3) return 0.25;
  if (linesCount <= 7) return 0.5;
  if (linesCount <= 11) return 0.75;
  return 1;
}

// يحسب عدد الأسطر والصفحات بنظام الأرباع (1–3=0.25، 4–7=0.5، 8–11=0.75، 12–15=1؛ والصفحتان 1 و2 نصف صفحة لكل منهما)
export async function calculateMushafRange(
  a: VerseSelection,
  b: VerseSelection,
): Promise<MushafRangeCalculation> {
  const [from, to] = a.verseId <= b.verseId ? [a, b] : [b, a];
  let linesCount = 0;
  let pages = 0;

  if (from.pageNumber === to.pageNumber) {
    const pageData = await getMushafPage(from.pageNumber);
    linesCount = countMatchingLines(
      pageData,
      (verseId) => verseId >= from.verseId && verseId <= to.verseId,
    );
    const safeLines = Math.max(1, linesCount);
    pages = linesToQuarterPages(safeLines);
  } else {
    const [startPageData, endPageData] = await Promise.all([
      getMushafPage(from.pageNumber),
      getMushafPage(to.pageNumber),
    ]);

    const startLines = countMatchingLines(startPageData, (verseId) => verseId >= from.verseId);
    const endLines = countMatchingLines(endPageData, (verseId) => verseId <= to.verseId);

    let middleLines = 0;
    let middlePages = 0;
    for (let p = from.pageNumber + 1; p < to.pageNumber; p++) {
      if (p === 1) {
        middleLines += 7;
        middlePages += 0.5;
      } else if (p === 2) {
        middleLines += 6;
        middlePages += 0.5;
      } else {
        middleLines += LINES_PER_PAGE;
        middlePages += 1;
      }
    }

    linesCount = startLines + middleLines + endLines;
    pages =
      Math.round(
        (linesToQuarterPages(startLines) + middlePages + linesToQuarterPages(endLines)) * 100,
      ) / 100;
  }

  const safeLines = Math.max(1, linesCount);

  return {
    from,
    to,
    linesCount: safeLines,
    pages,
    formattedSummary: buildRangeSummaryText(from, to),
  };
}

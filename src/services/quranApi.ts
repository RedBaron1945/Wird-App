/**
 * خدمة الاتصال بواجهة Quran.com (الإصدار v4) لجلب بيانات مصحف المدينة.
 *
 * ثلاثة أنواع من الطلبات:
 *  1) getMushafChapters      → قائمة السور الـ114.
 *  2) getMushafPage          → كلمات صفحة معيّنة مقسّمة على أسطرها الـ15.
 *  3) getVerseSelectionByKey → رقم صفحة آية معيّنة (عند اختيارها من القائمة المنسدلة).
 *
 * ثم calculateMushafRange: تحسب عدد الأسطر بين آيتين ← عدد الصفحات (السطر = 1/15 صفحة).
 *
 * كل طلب يُخزَّن في ذاكرة الجلسة (Cache) كي لا نطلب نفس الصفحة مرتين.
 * نخزّن الـ Promise نفسه، فلو طُلبت الصفحة مرتين في نفس اللحظة يُرسَل طلب واحد فقط.
 */
import { VerseSelection } from '../types';
import { formatVerseRange } from '../utils/wirdFormat';

const API_BASE = 'https://api.quran.com/api/v4';
export const TOTAL_MUSHAF_PAGES = 604;
const LINES_PER_PAGE = 15;
// الصفحتان 1 (الفاتحة) و2 (بداية البقرة) أقصر من باقي الصفحات في مصحف المدينة
const SPECIAL_PAGE_LINES: Record<number, number> = { 1: 7, 2: 6 };

// ─────────────────────────── الأنواع ───────────────────────────

export interface MushafChapter {
  id: number;
  nameArabic: string;
  nameSimple: string; // الاسم بالحروف اللاتينية
  versesCount: number;
  startPage: number;
  bismillahPre: boolean; // هل تبدأ السورة بالبسملة؟
}

/** كلمة واحدة في الصفحة (أو علامة نهاية آية حين charType = 'end') */
export interface MushafWord {
  id: number;
  verseId: number;
  verseKey: string;
  chapterId: number;
  verseNumber: number;
  textUthmani: string;
  charType: string;
  lineNumber: number;
}

/** ملخص آية في الصفحة: مكانها وأول سطر تظهر فيه */
export interface MushafVerseSummary {
  verseId: number;
  verseKey: string;
  chapterId: number;
  verseNumber: number;
  pageNumber: number;
  firstLine: number;
}

export interface MushafLine {
  lineNumber: number;
  words: MushafWord[];
}

export interface MushafPageData {
  pageNumber: number;
  verses: MushafVerseSummary[];
  lines: MushafLine[];
  /** رقم السطر ← السور التي تبدأ عنده (لعرض عنوان السورة والبسملة فوقه) */
  surahStartsByLine: Record<number, number[]>;
}

/** نتيجة احتساب نطاق آيات */
export interface MushafRangeCalculation {
  from: VerseSelection;
  to: VerseSelection;
  linesCount: number;
  pages: number;
  formattedSummary: string;
}

// شكل البيانات كما تُرجعها الواجهة (بأسماء snake_case)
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
  words: RawWord[];
}

// ─────────────────────────── أداة مساعدة ───────────────────────────

/** يجلب JSON ويرمي خطأ برسالة عربية مفهومة عند الفشل */
async function fetchJson<T>(url: string, errorMessage: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(errorMessage);
  return res.json();
}

/**
 * يغلّف دالة غير متزامنة بذاكرة مؤقتة حسب المفتاح.
 * إن فشل الطلب نحذفه من الذاكرة حتى تنجح المحاولة التالية.
 */
function cached<K, V>(load: (key: K) => Promise<V>): (key: K) => Promise<V> {
  const cache = new Map<K, Promise<V>>();
  return (key) => {
    let promise = cache.get(key);
    if (!promise) {
      promise = load(key);
      cache.set(key, promise);
      promise.catch(() => cache.delete(key));
    }
    return promise;
  };
}

// ─────────────────────────── 1) قائمة السور ───────────────────────────

const loadChapters = cached(async (_: 'all') => {
  const data = await fetchJson<{ chapters: RawChapter[] }>(
    `${API_BASE}/chapters?language=ar`,
    'تعذّر تحميل قائمة السور من مصدر المصحف.',
  );
  return (data.chapters ?? []).map((ch): MushafChapter => ({
    id: ch.id,
    nameArabic: ch.name_arabic,
    nameSimple: ch.name_simple,
    versesCount: ch.verses_count,
    startPage: ch.pages?.[0] ?? 1,
    bismillahPre: Boolean(ch.bismillah_pre),
  }));
});

export function getMushafChapters(): Promise<MushafChapter[]> {
  return loadChapters('all');
}

export function getChapterNameFromList(chapters: MushafChapter[], chapterId: number): string {
  return chapters.find((c) => c.id === chapterId)?.nameArabic ?? `سورة ${chapterId}`;
}

// ─────────────────────────── 2) صفحة المصحف ───────────────────────────

/**
 * يحوّل استجابة الواجهة (قائمة آيات، لكل آية كلماتها) إلى شكل مناسب للعرض:
 * قائمة أسطر، لكل سطر كلماته بالترتيب، إضافةً إلى ملخص للآيات وبدايات السور.
 */
function buildMushafPageData(pageNumber: number, rawVerses: RawVerse[]): MushafPageData {
  const wordsByLine = new Map<number, MushafWord[]>();
  const verses: MushafVerseSummary[] = [];
  const surahStartsByLine: Record<number, number[]> = {};

  for (const rawVerse of rawVerses) {
    const chapterId = Number(rawVerse.verse_key.split(':')[0]) || 1;

    // كلمات هذه الآية التي تقع في هذه الصفحة فقط (الآية قد تمتد لصفحتين)
    const words: MushafWord[] = (rawVerse.words ?? [])
      .filter((w) => !w.page_number || w.page_number === pageNumber)
      .map((w) => ({
        id: w.id,
        verseId: rawVerse.id,
        verseKey: rawVerse.verse_key,
        chapterId,
        verseNumber: rawVerse.verse_number,
        textUthmani: w.text_uthmani,
        charType: w.char_type_name,
        lineNumber: w.line_number || 1,
      }));
    if (words.length === 0) continue;

    for (const word of words) {
      const line = wordsByLine.get(word.lineNumber) ?? [];
      line.push(word);
      wordsByLine.set(word.lineNumber, line);
    }

    const firstLine = Math.min(...words.map((w) => w.lineNumber));
    verses.push({
      verseId: rawVerse.id,
      verseKey: rawVerse.verse_key,
      chapterId,
      verseNumber: rawVerse.verse_number,
      pageNumber,
      firstLine,
    });

    // الآية رقم 1 تعني بداية سورة جديدة في هذا السطر
    if (rawVerse.verse_number === 1) {
      const starts = (surahStartsByLine[firstLine] ??= []);
      if (!starts.includes(chapterId)) starts.push(chapterId);
    }
  }

  const lines = [...wordsByLine.entries()]
    .sort(([a], [b]) => a - b)
    .map(([lineNumber, words]) => ({ lineNumber, words }));

  return { pageNumber, verses, lines, surahStartsByLine };
}

const loadPage = cached(async (pageNumber: number) => {
  const url =
    `${API_BASE}/verses/by_page/${pageNumber}` +
    '?words=true&word_fields=text_uthmani,line_number,page_number&fields=verse_key,page_number';
  const data = await fetchJson<{ verses: RawVerse[] }>(
    url,
    `تعذّر تحميل صفحة المصحف رقم ${pageNumber}.`,
  );
  return buildMushafPageData(pageNumber, data.verses ?? []);
});

/** يجلب صفحة مصحف (1..604) بكلماتها وأسطرها */
export function getMushafPage(pageNumber: number): Promise<MushafPageData> {
  const safePage = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, Math.floor(pageNumber)));
  return loadPage(safePage);
}

// ─────────────────────────── 3) موقع آية ───────────────────────────

const loadVerseLocation = cached(async (verseKey: string) => {
  const data = await fetchJson<{
    verse: { id: number; verse_key: string; verse_number: number; page_number: number };
  }>(
    `${API_BASE}/verses/by_key/${verseKey}?fields=verse_key,page_number`,
    `تعذّر الوصول إلى الآية ${verseKey}.`,
  );
  return data.verse;
});

/** يحوّل «سورة + رقم آية» إلى VerseSelection كاملة (مع رقم الصفحة والمعرّف العام) */
export async function getVerseSelectionByKey(
  chapterId: number,
  verseNumber: number,
  chapters: MushafChapter[],
): Promise<VerseSelection> {
  const verse = await loadVerseLocation(`${chapterId}:${verseNumber}`);
  return {
    verseId: verse.id,
    verseKey: verse.verse_key,
    chapterId,
    chapterNameArabic: getChapterNameFromList(chapters, chapterId),
    verseNumber: verse.verse_number,
    pageNumber: verse.page_number,
  };
}

// ─────────────────────────── حساب عدد الصفحات ───────────────────────────

/** عدد الأسطر في صفحة التي تحتوي على كلمة واحدة على الأقل تحقق الشرط */
function countMatchingLines(page: MushafPageData, includesVerse: (verseId: number) => boolean) {
  return page.lines.filter((line) => line.words.some((w) => includesVerse(w.verseId))).length;
}

/**
 * يحسب عدد الأسطر بين آيتين ثم يحوّلها إلى صفحات:
 *  - نفس الصفحة: نعدّ الأسطر التي فيها آيات من النطاق.
 *  - صفحات مختلفة: أسطر صفحة البداية (من آية البداية للنهاية)
 *                  + 15 سطرًا لكل صفحة كاملة في المنتصف
 *                  + أسطر صفحة النهاية (حتى آية النهاية).
 * الصفحات = الأسطر ÷ 15 (مقربة لمنزلتين).
 */
export async function calculateMushafRange(
  a: VerseSelection,
  b: VerseSelection,
): Promise<MushafRangeCalculation> {
  // نرتّب الآيتين بحيث تكون from قبل to مهما كان ترتيب اختيار المستخدم
  const [from, to] = a.verseId <= b.verseId ? [a, b] : [b, a];
  let linesCount: number;

  if (from.pageNumber === to.pageNumber) {
    const page = await getMushafPage(from.pageNumber);
    linesCount = countMatchingLines(page, (id) => id >= from.verseId && id <= to.verseId);
  } else {
    const [startPage, endPage] = await Promise.all([
      getMushafPage(from.pageNumber),
      getMushafPage(to.pageNumber),
    ]);
    linesCount =
      countMatchingLines(startPage, (id) => id >= from.verseId) +
      countMatchingLines(endPage, (id) => id <= to.verseId);
    for (let p = from.pageNumber + 1; p < to.pageNumber; p++) {
      linesCount += SPECIAL_PAGE_LINES[p] ?? LINES_PER_PAGE;
    }
  }

  linesCount = Math.max(1, linesCount);
  return {
    from,
    to,
    linesCount,
    pages: Math.round((linesCount / LINES_PER_PAGE) * 100) / 100,
    formattedSummary: formatVerseRange(from, to),
  };
}

/**
 * نافذة «انتقال» العلوية للانتقال السريع إلى سورة أو آية أو رقم صفحة داخل المصحف.
 * - تظهر في أعلى الشاشة لتفادي التعارض مع لوحة مفاتيح الهاتف
 * - حقول بحجم خط 16px لمنع التكبير التلقائي (auto-zoom) في متصفحات الهواتف
 * - بلا قوائم منسدلة تفتح تلقائيًا؛ تظهر نتائج السور المضمّنة فقط عند الكتابة أو عند طلب تصفح السور.
 */
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, BookOpen, ChevronDown, Search, X } from 'lucide-react';
import { MushafChapter, TOTAL_MUSHAF_PAGES } from '../../services/quranApi';
import { VerseSelection } from '../../types';
import { normalizeArabicSearch } from './SearchableCombobox';

interface MushafJumpSheetProps {
  isOpen: boolean;
  nightMode: boolean;
  chapters: MushafChapter[];
  activeChapter?: MushafChapter;
  dropdownChapterId: number;
  dropdownAyahNum: number;
  currentPage: number;
  lastRecordedVerse?: VerseSelection;
  onSelectSurah: (chapterId: number) => void;
  onSelectAyah: (ayahNum: number, chapterIdOverride?: number) => void;
  onSelectPage: (pageNum: number) => void;
  onJumpToVerse: (verse: VerseSelection) => void;
  onClose: () => void;
}

function stripLeadingAl(text: string): string {
  return text.startsWith('ال') ? text.slice(2) : text;
}

function parsePositiveInt(raw: string): number | null {
  const latin = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');
  if (!latin) return null;
  const n = Number(latin);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// نافذة الانتقال السريع في المصحف (إلى سورة أو صفحة أو جزء)
export function MushafJumpSheet({
  isOpen,
  nightMode,
  chapters,
  activeChapter,
  dropdownChapterId,
  lastRecordedVerse,
  onSelectSurah,
  onSelectAyah,
  onSelectPage,
  onJumpToVerse,
  onClose,
}: MushafJumpSheetProps) {
  const [surahQuery, setSurahQuery] = useState('');
  const [showAllSurahs, setShowAllSurahs] = useState(false);
  const [ayahInput, setAyahInput] = useState('');
  const [pageInput, setPageInput] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSurahQuery('');
    setShowAllSurahs(false);
    setAyahInput('');
    setPageInput('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // دعم البحث بصيغة «سورة + رقم آية» مثل «البقرة 255» أو «2:255»
  const parsedQuery = useMemo(() => {
    const normalized = normalizeArabicSearch(surahQuery);
    if (!normalized) {
      return { textPart: '', ayahNumber: null as number | null };
    }

    const colonMatch = normalized.match(/^(\d+)\s*[:：]\s*(\d+)$/);
    if (colonMatch) {
      return {
        textPart: colonMatch[1],
        ayahNumber: Number(colonMatch[2]),
      };
    }

    const trailingNumMatch = normalized.match(/^(.+?)\s+(\d+)$/);
    if (trailingNumMatch) {
      return {
        textPart: trailingNumMatch[1].trim(),
        ayahNumber: Number(trailingNumMatch[2]),
      };
    }

    return { textPart: normalized, ayahNumber: null as number | null };
  }, [surahQuery]);

  const matchedSurahs = useMemo(() => {
    const raw = parsedQuery.textPart;
    if (!raw) return showAllSurahs ? chapters : [];

    const cleaned = raw.replace(/^سوره\s+/, '');
    const noAl = stripLeadingAl(cleaned);

    const scored: { ch: MushafChapter; rank: number }[] = [];

    for (const ch of chapters) {
      const idStr = String(ch.id);
      const arNorm = normalizeArabicSearch(ch.nameArabic);
      const arNoAl = stripLeadingAl(arNorm);
      const enNorm = normalizeArabicSearch(ch.nameSimple);

      let rank = -1;
      if (idStr === cleaned || arNorm === cleaned || (noAl.length > 0 && arNoAl === noAl)) {
        rank = 0;
      } else if (
        arNorm.startsWith(cleaned) ||
        (noAl.length > 0 && arNoAl.startsWith(noAl)) ||
        enNorm.startsWith(cleaned)
      ) {
        rank = 1;
      } else if (
        arNorm.includes(cleaned) ||
        (noAl.length > 0 && arNoAl.includes(noAl)) ||
        enNorm.includes(cleaned)
      ) {
        rank = 2;
      }

      if (rank !== -1) scored.push({ ch, rank });
    }

    scored.sort((a, b) => a.rank - b.rank || a.ch.id - b.ch.id);
    return scored.map((item) => item.ch);
  }, [chapters, parsedQuery.textPart, showAllSurahs]);

  if (!isOpen) return null;

  const hasSearchQuery = surahQuery.trim().length > 0;
  const maxAyahs = activeChapter?.versesCount ?? 286;

  const handleChooseSurah = (ch: MushafChapter) => {
    if (
      parsedQuery.ayahNumber &&
      parsedQuery.ayahNumber >= 1 &&
      parsedQuery.ayahNumber <= ch.versesCount
    ) {
      onSelectAyah(parsedQuery.ayahNumber, ch.id);
      onClose();
      return;
    }
    onSelectSurah(ch.id);
    onClose();
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (matchedSurahs.length > 0) {
      handleChooseSurah(matchedSurahs[0]);
    }
  };

  const handleAyahSubmit = (e: FormEvent) => {
    e.preventDefault();
    const num = parsePositiveInt(ayahInput);
    if (!num) return;
    const clamped = Math.max(1, Math.min(maxAyahs, num));
    onSelectAyah(clamped);
    onClose();
  };

  const handlePageSubmit = (e: FormEvent) => {
    e.preventDefault();
    const num = parsePositiveInt(pageInput);
    if (!num) return;
    const clamped = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, num));
    onSelectPage(clamped);
    onClose();
  };

  const surfaceClass = nightMode
    ? 'bg-[#1a1f29] border-[#2e3646] text-[#ece7db]'
    : 'bg-white border-neutral-200 text-[#0D1117]';

  const inputWrapperClass = nightMode
    ? 'bg-[#12161f] border-[#333d50] focus-within:border-[#E65300] text-[#ece7db]'
    : 'bg-[#F7F8FA] border-neutral-300 focus-within:bg-white focus-within:border-[#E65300] text-[#0D1117]';

  const mutedTextClass = nightMode ? 'text-neutral-400' : 'text-neutral-500';

  return (
    <div
      className="absolute inset-0 z-40 flex items-start justify-center bg-[#0D1117]/50 backdrop-blur-[1px] overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="الانتقال في المصحف"
        className={`w-full rounded-b-3xl border-b px-4 sm:px-6 pt-3 pb-4 space-y-3 shadow-2xl max-h-[82dvh] flex flex-col ${surfaceClass}`}
      >
        {/* رأس اللوحة */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <h3 className="font-display text-base font-bold">الانتقال في المصحف</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الانتقال"
            className={`w-[42px] h-[42px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              nightMode
                ? 'text-neutral-300 hover:bg-white/10'
                : 'text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            <X size={19} />
          </button>
        </div>

        {/* مربع البحث عن السورة في الأعلى مباشرة (16px لمنع زوم الهاتف، وبلا قائمة منسدلة تلقائية) */}
        <form onSubmit={handleSearchSubmit} className="shrink-0 space-y-1.5">
          <div
            className={`flex items-center gap-2 rounded-xl border px-3 transition-colors ${inputWrapperClass}`}
          >
            <Search
              size={16}
              className="text-[#E65300] shrink-0 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="ابحث باسم السورة أو رقمها"
              value={surahQuery}
              onChange={(e) => setSurahQuery(e.target.value)}
              placeholder="ابحث باسم السورة أو رقمها"
              className="w-full min-h-[46px] bg-transparent text-[16px] font-medium placeholder:text-neutral-400 focus:outline-none"
            />
            {hasSearchQuery && (
              <button
                type="button"
                aria-label="مسح البحث"
                onClick={() => {
                  setSurahQuery('');
                  searchInputRef.current?.focus();
                }}
                className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-neutral-400 hover:text-neutral-600 cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </form>

        {/* نتائج البحث المضمّنة — تظهر فقط عند الكتابة أو عند طلب تصفح السور */}
        {hasSearchQuery || showAllSurahs ? (
          <div
            className={`flex-1 min-h-0 overflow-y-auto wird-scroll-clean rounded-2xl border divide-y ${
              nightMode
                ? 'border-[#2c3445] divide-[#252d3c] bg-[#14181f]'
                : 'border-neutral-200 divide-neutral-100 bg-white'
            }`}
          >
            {matchedSurahs.length === 0 ? (
              <div className={`py-6 px-4 text-center text-sm ${mutedTextClass}`}>
                لا توجد سورة مطابقة لـ «{surahQuery}»
              </div>
            ) : (
              matchedSurahs.map((ch) => {
                const isCurrent = ch.id === dropdownChapterId;
                const directAyah =
                  parsedQuery.ayahNumber &&
                  parsedQuery.ayahNumber >= 1 &&
                  parsedQuery.ayahNumber <= ch.versesCount
                    ? parsedQuery.ayahNumber
                    : null;

                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleChooseSurah(ch)}
                    className={`w-full min-h-[48px] px-3.5 py-2.5 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isCurrent
                        ? nightMode
                          ? 'bg-[#e8590c]/15 text-[#fdba74]'
                          : 'bg-[#FFF3EC] text-[#C2410C]'
                        : nightMode
                          ? 'hover:bg-white/5 text-[#ece7db]'
                          : 'hover:bg-neutral-50 text-[#0D1117]'
                    }`}
                  >
                    <span className="text-sm font-bold truncate">
                      {ch.id}. سورة {ch.nameArabic}
                      {directAyah && (
                        <span className="text-[#E65300] font-bold"> · آية {directAyah}</span>
                      )}
                    </span>
                    <span className={`text-xs tabular-nums shrink-0 ${mutedTextClass}`}>
                      {directAyah ? 'انتقال مباشر' : `صفحة ${ch.startPage} · ${ch.versesCount} آية`}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        ) : (
          /* الوضع الافتراضي النظيف: انتقال مباشر بالصفحة أو الآية + آخر موضع مسجّل */
          <div className="space-y-3 overflow-y-auto wird-scroll-clean">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* الانتقال لرقم صفحة */}
              <form onSubmit={handlePageSubmit} className="space-y-1">
                <label
                  htmlFor="jump-page-input"
                  className={`block text-xs font-semibold ${mutedTextClass}`}
                >
                  رقم الصفحة (1 – {TOTAL_MUSHAF_PAGES})
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="jump-page-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9٠-٩]*"
                    enterKeyHint="go"
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value)}
                    placeholder="اكتب رقم الصفحة هنا"
                    className={`w-full min-h-[44px] px-3 rounded-xl border text-[16px] font-semibold tabular-nums placeholder:font-normal placeholder:text-neutral-400 focus:outline-none ${inputWrapperClass}`}
                  />
                  <button
                    type="submit"
                    disabled={!parsePositiveInt(pageInput)}
                    aria-label="انتقال إلى الصفحة"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                  >
                    <span>انتقال</span>
                    <ArrowLeft size={14} />
                  </button>
                </div>
              </form>

              {/* الانتقال لرقم آية في السورة الحالية */}
              <form onSubmit={handleAyahSubmit} className="space-y-1">
                <label
                  htmlFor="jump-ayah-input"
                  className={`block text-xs font-semibold truncate ${mutedTextClass}`}
                >
                  رقم الآية في {activeChapter ? `سورة ${activeChapter.nameArabic}` : 'السورة'} (1 –{' '}
                  {maxAyahs})
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="jump-ayah-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9٠-٩]*"
                    enterKeyHint="go"
                    value={ayahInput}
                    onChange={(e) => setAyahInput(e.target.value)}
                    placeholder="اكتب رقم الآية"
                    className={`w-full min-h-[44px] px-3 rounded-xl border text-[16px] font-semibold tabular-nums placeholder:font-normal placeholder:text-neutral-400 focus:outline-none ${inputWrapperClass}`}
                  />
                  <button
                    type="submit"
                    disabled={!parsePositiveInt(ayahInput)}
                    aria-label="انتقال إلى الآية"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                  >
                    <span>انتقال</span>
                    <ArrowLeft size={14} />
                  </button>
                </div>
              </form>
            </div>

            {lastRecordedVerse && (
              <button
                type="button"
                onClick={() => {
                  onJumpToVerse(lastRecordedVerse);
                  onClose();
                }}
                className={`w-full min-h-[44px] px-3.5 rounded-xl border text-right text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  nightMode
                    ? 'bg-[#e8590c]/15 border-[#e8590c]/35 text-[#fed7aa] hover:bg-[#e8590c]/25'
                    : 'bg-[#fff4ec] border-[#f3cdb2] text-[#9a3412] hover:bg-[#ffe8d6]'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Bookmark size={14} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    آخر موضع مسجّل: {lastRecordedVerse.chapterNameArabic} · آية{' '}
                    {lastRecordedVerse.verseNumber}
                  </span>
                </span>
                <span className="tabular-nums shrink-0 opacity-85">
                  صفحة {lastRecordedVerse.pageNumber}
                </span>
              </button>
            )}
          </div>
        )}

        {/* زر اختياري لعرض أو إخفاء فهرس السور دون فتحه تلقائيًا */}
        {!hasSearchQuery && (
          <button
            type="button"
            onClick={() => setShowAllSurahs((v) => !v)}
            className={`w-full min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
              nightMode
                ? 'border-[#333d50] bg-[#1f2633] hover:bg-[#273041] text-neutral-200'
                : 'border-neutral-200 bg-[#F7F8FA] hover:bg-neutral-100 text-[#0D1117]'
            }`}
          >
            <BookOpen size={14} className="text-[#E65300]" />
            <span>
              {showAllSurahs ? 'إخفاء فهرس السور' : `تصفح فهرس السور (${chapters.length || 114})`}
            </span>
            <ChevronDown
              size={14}
              className={`transition-transform ${showAllSurahs ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>
    </div>
  );
}

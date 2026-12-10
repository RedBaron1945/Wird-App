/**
 * ورقة «انتقال» الموحّدة لاختيار السورة أو الآية أو رقم الصفحة داخل نافذة المصحف.
 */
import { Bookmark, X } from 'lucide-react';
import { TOTAL_MUSHAF_PAGES } from '../../services/quranApi';
import { VerseSelection } from '../../types';
import { ComboboxOption, SearchableCombobox } from './SearchableCombobox';

interface MushafJumpSheetProps {
  isOpen: boolean;
  nightMode: boolean;
  surahOptions: ComboboxOption<number>[];
  ayahOptions: ComboboxOption<number>[];
  pageOptions: ComboboxOption<number>[];
  dropdownChapterId: number;
  dropdownAyahNum: number;
  currentPage: number;
  lastRecordedVerse?: VerseSelection;
  onSelectSurah: (chapterId: number) => void;
  onSelectAyah: (ayahNum: number) => void;
  onSelectPage: (pageNum: number) => void;
  onJumpToVerse: (verse: VerseSelection) => void;
  onClose: () => void;
}

// نافذة الانتقال السريع في المصحف (إلى سورة أو صفحة أو جزء)
export function MushafJumpSheet({
  isOpen,
  nightMode,
  surahOptions,
  ayahOptions,
  pageOptions,
  dropdownChapterId,
  dropdownAyahNum,
  currentPage,
  lastRecordedVerse,
  onSelectSurah,
  onSelectAyah,
  onSelectPage,
  onJumpToVerse,
  onClose,
}: MushafJumpSheetProps) {
  if (!isOpen) return null;

  return (
    <div
      className="absolute inset-0 z-40 flex items-end justify-center bg-[#0D1117]/50 backdrop-blur-[1px] overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="الانتقال في المصحف"
        className={`w-full rounded-t-3xl border-t px-4 sm:px-6 pt-3 pb-4 pb-safe space-y-3.5 shadow-2xl animate-wird-panel ${
          nightMode
            ? 'bg-[#1a1f29] border-[#2e3646] text-[#ece7db]'
            : 'bg-white border-neutral-200 text-[#0D1117]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold">الانتقال في المصحف</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الانتقال"
            className={`w-[44px] h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              nightMode
                ? 'text-neutral-300 hover:bg-white/10'
                : 'text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            <X size={19} />
          </button>
        </div>

        {lastRecordedVerse && (
          <button
            type="button"
            onClick={() => {
              onJumpToVerse(lastRecordedVerse);
              onClose();
            }}
            className={`w-full min-h-[42px] px-3.5 rounded-xl border text-right text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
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

        <div className="space-y-3">
          <div className="space-y-1">
            <label
              className={`block text-xs font-semibold ${
                nightMode ? 'text-neutral-300' : 'text-neutral-600'
              }`}
            >
              السورة
            </label>
            <SearchableCombobox
              ariaLabel="اختيار السورة"
              options={surahOptions}
              value={dropdownChapterId}
              onChange={(chId) => {
                onSelectSurah(chId);
              }}
              placeholder="ابحث باسم السورة أو رقمها"
              emptyText="لا توجد سورة مطابقة"
              className="w-full"
              dropdownClassName="w-full max-h-52"
              alignDropdown="start"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label
                className={`block text-xs font-semibold ${
                  nightMode ? 'text-neutral-300' : 'text-neutral-600'
                }`}
              >
                الآية
              </label>
              <SearchableCombobox
                ariaLabel="اختيار الآية"
                options={ayahOptions}
                value={dropdownAyahNum}
                onChange={(ayah) => {
                  onSelectAyah(ayah);
                  onClose();
                }}
                placeholder="رقم الآية"
                emptyText="لا توجد آية"
                numericMode
                dropdownDirection="up"
                alignDropdown="start"
                className="w-full"
                dropdownClassName="w-full max-h-48"
                inputClassName="tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label
                className={`block text-xs font-semibold ${
                  nightMode ? 'text-neutral-300' : 'text-neutral-600'
                }`}
              >
                رقم الصفحة
              </label>
              <SearchableCombobox
                ariaLabel="اختيار رقم الصفحة"
                options={pageOptions}
                value={currentPage}
                onChange={(page) => {
                  onSelectPage(page);
                  onClose();
                }}
                placeholder={`1–${TOTAL_MUSHAF_PAGES}`}
                emptyText={`1 إلى ${TOTAL_MUSHAF_PAGES}`}
                numericMode
                dropdownDirection="up"
                alignDropdown="end"
                className="w-full"
                dropdownClassName="w-full max-h-48"
                inputClassName="tabular-nums"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[46px] rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          عرض الصفحة
        </button>
      </div>
    </div>
  );
}

/**
 * التذييل الثابت لنافذة اختيار الآيات من المصحف:
 * يعرض السطر الحي «من [السورة] [الآية] إلى [السورة] [الآية] · [المقدار]» مع أيقونة ⓘ تشرح الحساب بالأسطر،
 * والنطاقات المضافة إن وُجدت، وزري «+ نطاق آخر» و«تأكيد».
 */
import { useState } from 'react';
import { Info, Loader2, Plus, Trash2, X } from 'lucide-react';
import { MushafRangeCalculation } from '../../services/quranApi';
import { WirdVerseRange } from '../../types';
import { formatPages, formatSingleVerseRange } from '../../utils/wirdFormat';

interface MushafRangeSummaryBarProps {
  calculating: boolean;
  calculation: MushafRangeCalculation | null;
  addedRanges: WirdVerseRange[];
  nightMode?: boolean;
  onAddAnotherRange: (result: MushafRangeCalculation) => void;
  onRemoveAddedRange: (index: number) => void;
  onConfirmAll: () => void;
}

// الشريط السفلي في المصحف: يعرض البداية والنهاية والمقدار المحسوب
export function MushafRangeSummaryBar({
  calculating,
  calculation,
  addedRanges,
  nightMode = false,
  onAddAnotherRange,
  onRemoveAddedRange,
  onConfirmAll,
}: MushafRangeSummaryBarProps) {
  const [showCalcInfo, setShowCalcInfo] = useState(false);

  const addedPagesTotal = addedRanges.reduce((sum, r) => sum + r.pages, 0);
  const combinedTotalPages =
    Math.round((addedPagesTotal + (calculation ? calculation.pages : 0)) * 100) / 100;
  const totalRangeCount = addedRanges.length + (calculation ? 1 : 0);
  const canConfirm = !calculating && totalRangeCount > 0;
  const canAddAnother = Boolean(calculation && !calculating);

  return (
    <div
      className={`shrink-0 border-t px-4 sm:px-6 pt-2 pb-2.5 pb-safe space-y-2 relative z-20 transition-colors ${
        nightMode
          ? 'border-[#2b3342] bg-[#161b24] text-[#ece7db]'
          : 'border-neutral-200 bg-white text-[#0D1117]'
      }`}
    >
      {/* النطاقات المضافة مسبقًا (عند وجود أكثر من نطاق غير مترابط) */}
      {addedRanges.length > 0 && (
        <div
          className={`max-h-20 overflow-y-auto wird-scroll-clean space-y-1 pb-1.5 border-b ${
            nightMode ? 'border-[#283040]' : 'border-neutral-100'
          }`}
        >
          {addedRanges.map((range, idx) => (
            <div
              key={`${range.startVerse.verseKey}-${range.endVerse.verseKey}-${idx}`}
              className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1 text-[11px] ${
                nightMode
                  ? 'bg-[#1f2532] border-[#313b4d] text-[#ece7db]'
                  : 'bg-[#F7F8FA] border-neutral-200/80 text-[#0D1117]'
              }`}
            >
              <span className="font-semibold truncate">
                {idx + 1}. {formatSingleVerseRange(range.startVerse, range.endVerse)} ·{' '}
                <span
                  className={`tabular-nums ${nightMode ? 'text-neutral-300' : 'text-[#4b5563]'}`}
                >
                  {formatPages(range.pages)} صفحة
                </span>
              </span>
              <button
                type="button"
                onClick={() => onRemoveAddedRange(idx)}
                aria-label={`حذف النطاق ${idx + 1}`}
                className="w-6 h-6 rounded-md text-red-500 hover:bg-red-500/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* شرح طريقة الحساب بالأسطر عند الضغط على ⓘ */}
      {showCalcInfo && (
        <div
          role="note"
          className={`rounded-xl border px-3 py-2 text-[11px] leading-relaxed flex items-start justify-between gap-2 ${
            nightMode
              ? 'bg-[#1f2532] border-[#364054] text-[#d6cebc]'
              : 'bg-[#fbf7ee] border-[#e7decb] text-[#3f3526]'
          }`}
        >
          <div className="space-y-0.5">
            <p className={`font-semibold ${nightMode ? 'text-[#f3ede0]' : 'text-[#1f1a14]'}`}>
              طريقة حساب الصفحات بالأسطر
            </p>
            <p>
              تُحسب الصفحة الجزئية حسب عدد الأسطر المختارة: 1–3 أسطر = 0.25 صفحة، 4–7 أسطر = 0.5
              صفحة، 8–11 سطرًا = 0.75 صفحة، و12–15 سطرًا = صفحة كاملة (والصفحتان 1 و2 بنصف صفحة لكل
              منهما).
            </p>
            {calculation && (
              <p
                className={`font-semibold tabular-nums pt-0.5 ${
                  nightMode ? 'text-[#fdba74]' : 'text-[#9a3412]'
                }`}
              >
                النطاق الحالي: {calculation.linesCount} سطر = {formatPages(calculation.pages)} صفحة
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowCalcInfo(false)}
            aria-label="إغلاق الشرح"
            className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 cursor-pointer ${
              nightMode ? 'text-neutral-300 hover:bg-white/10' : 'text-[#6f624c] hover:bg-[#efe6d2]'
            }`}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* السطر الحي للملخص مع أيقونة ⓘ */}
      <div className="flex items-center justify-between gap-2 min-h-[26px]">
        <div
          className={`min-w-0 flex-1 text-xs font-semibold truncate tabular-nums ${
            nightMode ? 'text-[#ece7db]' : 'text-[#1f2937]'
          }`}
        >
          {calculating ? (
            <span className="inline-flex items-center gap-1.5 text-neutral-400">
              <Loader2 size={13} className="animate-spin text-[#E65300]" />
              <span>جارٍ احتساب المقدار...</span>
            </span>
          ) : calculation ? (
            <span>
              من {calculation.from.chapterNameArabic} {calculation.from.verseNumber} إلى{' '}
              {calculation.to.chapterNameArabic} {calculation.to.verseNumber} ·{' '}
              <span className="text-[#E65300] font-bold">
                {formatPages(calculation.pages)} صفحة
              </span>
            </span>
          ) : addedRanges.length > 0 ? (
            <span>
              {addedRanges.length} نطاقات ·{' '}
              <span className="text-[#E65300] font-bold">
                {formatPages(combinedTotalPages)} صفحة
              </span>
            </span>
          ) : (
            <span className={`font-medium ${nightMode ? 'text-neutral-400' : 'text-neutral-500'}`}>
              اختر آية البداية والنهاية
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowCalcInfo((v) => !v)}
          aria-expanded={showCalcInfo}
          aria-label="شرح طريقة حساب الصفحات بالأسطر"
          title="طريقة حساب الصفحات بالأسطر"
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            showCalcInfo
              ? nightMode
                ? 'bg-[#e8590c]/25 text-[#fdba74]'
                : 'bg-[#fff4ec] text-[#E65300]'
              : nightMode
                ? 'text-neutral-400 hover:bg-white/10 hover:text-white'
                : 'text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117]'
          }`}
        >
          <Info size={16} />
        </button>
      </div>

      {/* أزرار التذييل: «+ نطاق آخر» و«تأكيد» */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!canAddAnother}
          onClick={() => {
            if (calculation) onAddAnotherRange(calculation);
          }}
          className={`min-h-[44px] px-3.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 shrink-0 transition-colors ${
            canAddAnother
              ? nightMode
                ? 'border-[#e8590c]/40 bg-[#e8590c]/15 hover:bg-[#e8590c]/25 text-[#fdba74] cursor-pointer'
                : 'border-[#f3cdb2] bg-[#fff4ec] hover:bg-[#ffe8d6] text-[#9a3412] cursor-pointer'
              : nightMode
                ? 'border-[#2a3242] bg-[#1b202b] text-neutral-500 cursor-not-allowed'
                : 'border-neutral-200 bg-neutral-50 text-neutral-400 cursor-not-allowed'
          }`}
        >
          <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
          <span>نطاق آخر</span>
        </button>

        <button
          type="button"
          disabled={!canConfirm}
          onClick={onConfirmAll}
          className={`flex-1 min-h-[44px] px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-all tabular-nums ${
            canConfirm
              ? 'bg-[#E65300] hover:bg-[#CC4900] active:scale-[0.99] text-white cursor-pointer'
              : nightMode
                ? 'bg-[#262d3b] text-neutral-500 cursor-not-allowed'
                : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
          }`}
        >
          <span>{canConfirm ? `تأكيد (${formatPages(combinedTotalPages)} صفحة)` : 'تأكيد'}</span>
        </button>
      </div>
    </div>
  );
}

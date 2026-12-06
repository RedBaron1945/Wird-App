/**
 * نافذة تسجيل الورد — أهم شاشة للطالب.
 *
 * لها وضعان:
 *  1) شاشة الخانات: اختيار اليوم (WirdDateStrip) + الخانات الأربع (WirdCategoryGrid) + زر الإرسال.
 *  2) شاشة المصحف: عند الضغط على خانة يظهر MushafRangePicker لتحديد آية البداية والنهاية.
 *
 * التعديلات تُحفظ في «مسودة» (draft) داخل النافذة، ولا تُرسل إلا عند الضغط على «إرسال».
 * إرسال كل الخانات فارغة لليوم المسجَّل سابقًا = حذف تسجيل ذلك اليوم.
 */
import { useEffect, useState } from 'react';
import { Send, Trash2, X } from 'lucide-react';
import {
  DailyWirdEntry,
  WIRD_CATEGORIES,
  WirdCategoryItem,
  WirdCategoryKey,
  WirdEntryPayload,
} from '../../types';
import { MushafRangeCalculation } from '../../services/quranApi';
import {
  formatArabicDateFull,
  formatPages,
  getLastNDates,
  getTodayISO,
} from '../../utils/wirdFormat';
import { getEntryTotalPages } from '../../utils/wirdStats';
import { MushafRangePicker } from './MushafRangePicker';
import { WirdCategoryGrid } from './WirdCategoryGrid';
import { WirdDateStrip } from './WirdDateStrip';

interface WirdRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDate: string;
  existingEntryForDate: (date: string) => DailyWirdEntry | undefined;
  onSubmit: (date: string, payload: WirdEntryPayload) => void;
}

const EMPTY_ITEM: WirdCategoryItem = { completed: false, pages: 0, note: '' };

const EMPTY_DRAFT: WirdEntryPayload = {
  hifz: EMPTY_ITEM,
  dabt: EMPTY_ITEM,
  majorReview: EMPTY_ITEM,
  minorReview: EMPTY_ITEM,
};

/** مسودة من تسجيل محفوظ سابقًا (أو مسودة فارغة) */
function draftFromEntry(entry?: DailyWirdEntry): WirdEntryPayload {
  if (!entry) return EMPTY_DRAFT;
  const { hifz, dabt, majorReview, minorReview } = entry;
  return { hifz, dabt, majorReview, minorReview };
}

export function WirdRecordModal({
  isOpen,
  onClose,
  initialDate,
  existingEntryForDate,
  onSubmit,
}: WirdRecordModalProps) {
  const [selectedDate, setSelectedDate] = useState(initialDate || getTodayISO());
  const [draft, setDraft] = useState<WirdEntryPayload>(EMPTY_DRAFT);
  // الخانة المفتوحة حاليًا في شاشة المصحف (null = شاشة الخانات)
  const [activeCategory, setActiveCategory] = useState<WirdCategoryKey | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // عند فتح النافذة نبدأ من التاريخ المطلوب
  useEffect(() => {
    if (isOpen && initialDate) setSelectedDate(initialDate);
  }, [isOpen, initialDate]);

  // عند فتح النافذة أو تغيير اليوم: نحمّل تسجيل ذلك اليوم في المسودة.
  // (لا نعيد التحميل عند كل تحديث للبيانات كي لا تضيع تعديلات المستخدم أثناء الكتابة)
  useEffect(() => {
    if (!isOpen) return;
    setDraft(draftFromEntry(existingEntryForDate(selectedDate)));
    setActiveCategory(null);
    setErrorMsg(null);
  }, [isOpen, selectedDate]);

  if (!isOpen) return null;

  const existingEntry = existingEntryForDate(selectedDate);
  const completedCount = WIRD_CATEGORIES.filter((c) => draft[c.key].completed).length;
  const totalSelectedPages = getEntryTotalPages(draft);
  const isDeleteMode = completedCount === 0 && Boolean(existingEntry); // كل الخانات أُلغيت ليوم مسجّل
  const activeCategoryMeta = WIRD_CATEGORIES.find((c) => c.key === activeCategory);

  const setCategory = (key: WirdCategoryKey, item: WirdCategoryItem) =>
    setDraft((prev) => ({ ...prev, [key]: item }));

  /** اعتماد النطاق المختار من المصحف للخانة المفتوحة */
  const handleConfirmMushafRange = (result: MushafRangeCalculation) => {
    if (!activeCategory) return;
    setCategory(activeCategory, {
      completed: true,
      pages: result.pages,
      linesCount: result.linesCount,
      startVerse: result.from,
      endVerse: result.to,
      note: result.formattedSummary,
    });
    setActiveCategory(null);
    setErrorMsg(null);
  };

  const handleClearCategory = (key: WirdCategoryKey) => {
    setCategory(key, EMPTY_ITEM);
    if (activeCategory === key) setActiveCategory(null);
  };

  const handleFinalSubmit = () => {
    if (completedCount === 0 && !existingEntry) {
      setErrorMsg('يرجى تسجيل خانة واحدة على الأقل قبل إرسال الورد.');
      return;
    }
    onSubmit(selectedDate, draft);
    onClose();
  };

  const handleDeleteEntireDay = () => {
    onSubmit(selectedDate, EMPTY_DRAFT);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wird-modal-title"
    >
      <div
        className={`w-full bg-white rounded-t-3xl sm:rounded-3xl max-h-[94vh] flex flex-col overflow-hidden border border-neutral-200 transition-all ${
          activeCategory ? 'sm:max-w-3xl' : 'sm:max-w-xl'
        }`}
      >
        {/* مقبض السحب (للهاتف فقط) */}
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-neutral-300" />
        </div>

        {/* الترويسة */}
        <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-neutral-200 flex items-center justify-between gap-4">
          <div>
            <h2
              id="wird-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-[#0D1117]"
            >
              {activeCategoryMeta ? `${activeCategoryMeta.label} من المصحف` : 'تسجيل الورد'}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {activeCategoryMeta
                ? `ورد ${formatArabicDateFull(selectedDate)} · حدد آية البداية والنهاية لاحتساب الصفحات تلقائيًا`
                : 'اختر الخانات المنجزة لليوم المحدد ثم اضغط إرسال'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة تسجيل الورد"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* المحتوى: إما شاشة المصحف أو شاشة الخانات */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {activeCategoryMeta ? (
            <MushafRangePicker
              categoryLabel={activeCategoryMeta.label}
              initialStartVerse={draft[activeCategoryMeta.key].startVerse}
              initialEndVerse={draft[activeCategoryMeta.key].endVerse}
              hasExistingValue={draft[activeCategoryMeta.key].completed}
              onConfirm={handleConfirmMushafRange}
              onClear={() => handleClearCategory(activeCategoryMeta.key)}
              onBack={() => setActiveCategory(null)}
            />
          ) : (
            <>
              <WirdDateStrip
                recentDates={getLastNDates(7).reverse()}
                selectedDate={selectedDate}
                existingEntryForDate={existingEntryForDate}
                onSelectDate={setSelectedDate}
              />
              <WirdCategoryGrid
                draft={draft}
                completedCount={completedCount}
                onSelectCategory={(key) => {
                  setActiveCategory(key);
                  setErrorMsg(null);
                }}
                onClearCategory={handleClearCategory}
              />
              {errorMsg && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {errorMsg}
                </p>
              )}
            </>
          )}
        </div>

        {/* التذييل: الملخص وزر الإرسال (يظهر في شاشة الخانات فقط) */}
        {!activeCategory && (
          <div className="px-5 sm:px-6 py-4 pb-safe border-t border-neutral-200 bg-white space-y-3">
            <div className="flex items-center justify-between text-xs text-neutral-600">
              <span>ملخص ورد {formatArabicDateFull(selectedDate)}</span>
              <span className="font-semibold text-[#0D1117] tabular-nums">
                {completedCount} خانات · {formatPages(totalSelectedPages)} صفحة
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFinalSubmit}
                className={`flex-1 min-h-[50px] px-5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  completedCount > 0
                    ? 'bg-[#E65300] hover:bg-[#CC4900] active:scale-[0.99] text-white'
                    : isDeleteMode
                      ? 'bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white'
                      : 'bg-neutral-200 text-neutral-500'
                }`}
              >
                {isDeleteMode ? <Trash2 size={17} /> : <Send size={17} />}
                <span>{isDeleteMode ? 'تأكيد إلغاء وحذف تسجيل اليوم' : 'إرسال وتسجيل الورد'}</span>
              </button>

              {existingEntry && completedCount > 0 && (
                <button
                  type="button"
                  onClick={handleDeleteEntireDay}
                  title="حذف تسجيل هذا اليوم بالكامل"
                  className="min-h-[50px] px-3.5 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 size={16} />
                  <span>حذف اليوم</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

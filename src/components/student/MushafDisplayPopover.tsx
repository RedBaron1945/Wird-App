/**
 * قائمة «Aa» المصغّرة في رأس المصحف للتحكم بطريقة العرض (صفحة المصحف / تكبير منساب)،
 * وحجم الخط (A- / A+)، والوضع الليلي الاختياري.
 */
import { useEffect, useRef } from 'react';
import { BookOpen, Maximize2, Moon, Sun } from 'lucide-react';

// طريقة العرض: صفحة مصحف أو نص متصل
export type MushafLayoutMode = 'mushaf' | 'flow';

interface MushafDisplayPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  layoutMode: MushafLayoutMode;
  onChangeLayoutMode: (mode: MushafLayoutMode) => void;
  fontSizeStep: number;
  minStep: number;
  maxStep: number;
  onDecreaseFont: () => void;
  onIncreaseFont: () => void;
  nightMode: boolean;
  onToggleNightMode: (next: boolean) => void;
}

// قائمة إعدادات العرض (حجم الخط، الوضع الليلي، طريقة العرض)
export function MushafDisplayPopover({
  isOpen,
  onClose,
  layoutMode,
  onChangeLayoutMode,
  fontSizeStep,
  minStep,
  maxStep,
  onDecreaseFont,
  onIncreaseFont,
  nightMode,
  onToggleNightMode,
}: MushafDisplayPopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // إغلاق القائمة عند الضغط خارجها
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (target && !panelRef.current?.contains(target)) {
        // السماح لزر Aa نفسه بإغلاق القائمة دون إعادة فتحها فورًا
        const trigger = (target as HTMLElement).closest?.('[data-mushaf-aa-trigger="true"]');
        if (!trigger) onClose();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="إعدادات عرض المصحف"
      className={`absolute top-full left-0 mt-1.5 z-50 w-64 rounded-2xl border p-3.5 shadow-xl space-y-3 ${
        nightMode
          ? 'bg-[#1d2330] border-[#313a4d] text-[#ece7db]'
          : 'bg-white border-neutral-200 text-[#0D1117]'
      }`}
    >
      {/* طريقة العرض: صفحة المصحف (15 سطرًا) مقابل تكبير (نص منساب) */}
      <div className="space-y-1.5">
        <span
          className={`block text-[11px] font-semibold ${
            nightMode ? 'text-neutral-400' : 'text-neutral-500'
          }`}
        >
          تخطيط العرض
        </span>
        <div
          className={`grid grid-cols-2 gap-1 p-1 rounded-xl ${
            nightMode ? 'bg-[#14181f]' : 'bg-neutral-100'
          }`}
        >
          <button
            type="button"
            onClick={() => onChangeLayoutMode('mushaf')}
            className={`min-h-[36px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              layoutMode === 'mushaf'
                ? 'bg-[#E65300] text-white'
                : nightMode
                  ? 'text-neutral-300 hover:text-white'
                  : 'text-neutral-700 hover:text-[#0D1117]'
            }`}
          >
            <BookOpen size={13} aria-hidden="true" />
            <span>المصحف</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeLayoutMode('flow')}
            className={`min-h-[36px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              layoutMode === 'flow'
                ? 'bg-[#E65300] text-white'
                : nightMode
                  ? 'text-neutral-300 hover:text-white'
                  : 'text-neutral-700 hover:text-[#0D1117]'
            }`}
          >
            <Maximize2 size={13} aria-hidden="true" />
            <span>تكبير</span>
          </button>
        </div>
      </div>

      {/* حجم الخط A- / A+ */}
      <div className="space-y-1.5">
        <span
          className={`block text-[11px] font-semibold ${
            nightMode ? 'text-neutral-400' : 'text-neutral-500'
          }`}
        >
          حجم الخط
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onDecreaseFont}
            disabled={fontSizeStep <= minStep}
            aria-label="تصغير الخط"
            className={`min-h-[38px] rounded-xl border text-sm font-bold transition-colors cursor-pointer disabled:opacity-35 ${
              nightMode
                ? 'border-[#313a4d] bg-[#14181f] hover:bg-white/10 text-[#ece7db]'
                : 'border-neutral-200 bg-[#F7F8FA] hover:bg-neutral-100 text-[#0D1117]'
            }`}
          >
            A−
          </button>
          <button
            type="button"
            onClick={onIncreaseFont}
            disabled={fontSizeStep >= maxStep}
            aria-label="تكبير الخط"
            className={`min-h-[38px] rounded-xl border text-sm font-bold transition-colors cursor-pointer disabled:opacity-35 ${
              nightMode
                ? 'border-[#313a4d] bg-[#14181f] hover:bg-white/10 text-[#ece7db]'
                : 'border-neutral-200 bg-[#F7F8FA] hover:bg-neutral-100 text-[#0D1117]'
            }`}
          >
            A+
          </button>
        </div>
      </div>

      {/* المظهر: نهاري كريمي / وضع ليلي */}
      <div className="space-y-1.5">
        <span
          className={`block text-[11px] font-semibold ${
            nightMode ? 'text-neutral-400' : 'text-neutral-500'
          }`}
        >
          المظهر
        </span>
        <div
          className={`grid grid-cols-2 gap-1 p-1 rounded-xl ${
            nightMode ? 'bg-[#14181f]' : 'bg-neutral-100'
          }`}
        >
          <button
            type="button"
            onClick={() => onToggleNightMode(false)}
            className={`min-h-[36px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              !nightMode ? 'bg-white text-[#0D1117] shadow-xs' : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Sun size={13} aria-hidden="true" />
            <span>كريمي</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleNightMode(true)}
            className={`min-h-[36px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              nightMode
                ? 'bg-[#2a3345] text-white shadow-xs'
                : 'text-neutral-600 hover:text-[#0D1117]'
            }`}
          >
            <Moon size={13} aria-hidden="true" />
            <span>ليلي</span>
          </button>
        </div>
      </div>
    </div>
  );
}

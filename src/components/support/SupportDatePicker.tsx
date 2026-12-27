/**
 * منتقي تاريخ مخصص عربي RTL بأرقام لاتينية للوحة الدعم الفني (بديل لحقل input[type=date] المكسور في بعض المتصفحات).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatDateISO, getTodayISO, parseISODate } from '../../utils/wirdFormat';
import { isAllowedWirdDay } from '../../utils/wirdDeadline';
import { formatDateFullLatin, toLatinDigits } from './supportUtils';

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const WEEKDAY_HEADERS = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

interface SupportDatePickerProps {
  value: string;
  onChange: (dateISO: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  maxDateISO?: string;
  onlyAllowedWirdDays?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function SupportDatePicker({
  value,
  onChange,
  placeholder = 'اختر تاريخًا',
  allowClear = true,
  maxDateISO,
  onlyAllowedWirdDays = false,
  ariaLabel = 'اختيار التاريخ',
  className = '',
}: SupportDatePickerProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const todayISO = getTodayISO();
  const initialDate = useMemo(() => parseISODate(value || todayISO), [value, todayISO]);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (open) {
      const refDate = parseISODate(value || todayISO);
      setViewYear(refDate.getFullYear());
      setViewMonth(refDate.getMonth());
    }
  }, [open, value, todayISO]);

  const updatePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popWidth = 296;
    const popHeight = popoverRef.current?.offsetHeight || 340;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    let left = rect.right - popWidth;
    if (left < 12) left = 12;
    if (left + popWidth > viewportW - 12) {
      left = Math.max(12, viewportW - popWidth - 12);
    }

    let top = rect.bottom + 6;
    if (top + popHeight > viewportH - 12 && rect.top - popHeight - 6 > 12) {
      top = rect.top - popHeight - 6;
    }
    setPos({ top, left });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, viewYear, viewMonth]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', updatePosition);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstOfMonth.getDay(); // 0 = Sunday
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = formatDateISO(new Date(viewYear, viewMonth, d));
      cells.push({ iso, day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const isCellDisabled = (iso: string) => {
    if (maxDateISO && iso > maxDateISO) return true;
    if (onlyAllowedWirdDays && !isAllowedWirdDay(iso)) return true;
    return false;
  };

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 bg-white hover:border-neutral-300 text-xs font-medium text-[#0D1117] flex items-center justify-between gap-2 transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 truncate tabular-nums">
          <Calendar size={14} className="text-[#E65300] shrink-0" />
          <span className={value ? 'text-[#0D1117]' : 'text-neutral-400'}>
            {value ? formatDateFullLatin(value) : placeholder}
          </span>
        </span>
      </button>

      {allowClear && value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="مسح التاريخ"
          title="مسح التاريخ"
          className="min-w-[36px] min-h-[40px] rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-500 hover:text-[#0D1117] flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X size={14} />
        </button>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: pos.top, left: pos.left }}
            dir="rtl"
            className="fixed z-50 w-[296px] bg-white rounded-2xl border border-neutral-200 shadow-xl p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="الشهر السابق"
                className="w-8 h-8 rounded-lg hover:bg-neutral-100 text-neutral-600 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
              <span className="text-xs font-bold text-[#0D1117] tabular-nums">
                {toLatinDigits(`${ARABIC_MONTHS[viewMonth]} ${viewYear}`)}
              </span>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="الشهر التالي"
                className="w-8 h-8 rounded-lg hover:bg-neutral-100 text-neutral-600 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_HEADERS.map((label) => (
                <div key={label} className="text-[10px] font-semibold text-neutral-400 py-1">
                  {label}
                </div>
              ))}
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="h-8" />;
                }
                const selected = value === cell.iso;
                const isToday = cell.iso === todayISO;
                const disabled = isCellDisabled(cell.iso);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onChange(cell.iso);
                      setOpen(false);
                    }}
                    className={`h-8 w-full rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                      selected
                        ? 'bg-[#E65300] text-white cursor-pointer'
                        : disabled
                          ? 'text-neutral-300 cursor-not-allowed'
                          : isToday
                            ? 'border border-[#E65300] text-[#E65300] hover:bg-[#FFF3EC] cursor-pointer'
                            : 'text-[#0D1117] hover:bg-neutral-100 cursor-pointer'
                    }`}
                  >
                    {toLatinDigits(cell.day)}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={isCellDisabled(todayISO)}
                onClick={() => {
                  onChange(todayISO);
                  setOpen(false);
                }}
                className="text-xs font-semibold text-[#E65300] hover:underline disabled:opacity-40 cursor-pointer"
              >
                اليوم
              </button>
              {allowClear && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="text-xs font-medium text-neutral-500 hover:text-[#0D1117] cursor-pointer"
                >
                  عرض كل التواريخ
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/**
 * قائمة منسدلة تفاعلية قابلة للكتابة والبحث (Combobox) مع دعم كامل للغة العربية ولوحة المفاتيح واللمس.
 */
import { useEffect, useId, useMemo, useRef, useState, KeyboardEvent } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

// خيار واحد في القائمة المنسدلة
export interface ComboboxOption<T extends string | number> {
  value: T;
  label: string;
  /** نص مختصر يظهر داخل الخانة المغلقة عند الحاجة (مع بقاء label الكامل في القائمة) */
  displayLabel?: string;
  secondaryLabel?: string;
  /** كلمات إضافية للبحث (مثل اسم السورة بدون التشكيل أو الاسم الإنجليزي أو الرقم) */
  searchKeywords?: string[];
  /** نص مخصّص للمطابقة الدقيقة (مثل اسم السورة الصافي أو رقم الآية) */
  exactMatchKeys?: string[];
}

interface SearchableComboboxProps<T extends string | number> {
  options: ComboboxOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  placeholder?: string;
  emptyText?: string;
  numericMode?: boolean;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  dropdownClassName?: string;
  inputClassName?: string;
  alignDropdown?: 'start' | 'end';
  dropdownDirection?: 'down' | 'up';
}

/**
 * توحيد النص العربي والأرقام الشرقية/الفارسية لتسهيل البحث الفوري دون حساسية للهمزات أو التشكيل.
 */
export function normalizeArabicSearch(input: string): string {
  return input
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

// يحذف «ال» من بداية الكلمة ليسهل البحث (مثل: «بقرة» تجد «البقرة»)
function stripLeadingAl(text: string): string {
  return text.startsWith('ال') ? text.slice(2) : text;
}

// قائمة منسدلة قابلة للبحث (تستخدم لاختيار السورة)
export function SearchableCombobox<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  placeholder = 'ابحث أو اختر...',
  emptyText = 'لا توجد نتائج مطابقة',
  numericMode = false,
  disabled = false,
  compact = false,
  className = '',
  dropdownClassName = '',
  inputClassName = '',
  alignDropdown = 'start',
  dropdownDirection = 'down',
}: SearchableComboboxProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listboxId = useId();

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value],
  );

  const selectedLabel = selectedOption?.displayLabel ?? selectedOption?.label ?? '';

  // تصفية وترتيب النتائج بحيث تتصدر المطابقة الدقيقة ثم البادئة ثم الاحتواء
  const filteredOptions = useMemo(() => {
    const rawNormalized = normalizeArabicSearch(query);
    if (!rawNormalized) return options;

    if (numericMode) {
      const digitsOnly = rawNormalized.replace(/\D/g, '');
      const target = digitsOnly || rawNormalized;
      const scored: { opt: ComboboxOption<T>; rank: number }[] = [];

      for (const opt of options) {
        const valStr = String(opt.value);
        const normLabel = normalizeArabicSearch(opt.label);
        if (valStr === target) {
          scored.push({ opt, rank: 0 });
        } else if (valStr.startsWith(target)) {
          scored.push({ opt, rank: 1 });
        } else if (valStr.includes(target) || normLabel.includes(rawNormalized)) {
          scored.push({ opt, rank: 2 });
        }
      }

      scored.sort((a, b) => a.rank - b.rank);
      return scored.map((item) => item.opt);
    }

    // إزالة كلمة "سورة " من بداية البحث إن كتبها المستخدم
    const cleanedQuery = rawNormalized.replace(/^سوره\s+/, '');
    const queryNoAl = stripLeadingAl(cleanedQuery);

    const scored: { opt: ComboboxOption<T>; rank: number }[] = [];

    for (const opt of options) {
      const exactKeys = (opt.exactMatchKeys ?? []).map(normalizeArabicSearch);
      const exactKeysNoAl = exactKeys.map(stripLeadingAl);
      const keywords = [opt.label, ...(opt.searchKeywords ?? [])].map(normalizeArabicSearch);

      let rank = -1;

      if (
        exactKeys.includes(cleanedQuery) ||
        exactKeys.includes(rawNormalized) ||
        (queryNoAl.length > 0 && exactKeysNoAl.includes(queryNoAl))
      ) {
        rank = 0;
      } else if (
        exactKeys.some((k) => k.startsWith(cleanedQuery)) ||
        (queryNoAl.length > 0 && exactKeysNoAl.some((k) => k.startsWith(queryNoAl)))
      ) {
        rank = 1;
      } else if (
        exactKeys.some((k) => k.includes(cleanedQuery)) ||
        (queryNoAl.length > 0 && exactKeysNoAl.some((k) => k.includes(queryNoAl)))
      ) {
        rank = 2;
      } else if (keywords.some((k) => k.includes(rawNormalized) || k.includes(cleanedQuery))) {
        rank = 3;
      }

      if (rank !== -1) {
        scored.push({ opt, rank });
      }
    }

    scored.sort((a, b) => a.rank - b.rank);
    return scored.map((item) => item.opt);
  }, [options, query, numericMode]);

  // إغلاق القائمة عند النقر أو اللمس خارجها
  // إغلاق القائمة عند النقر أو اللمس خارجها
  // إغلاق القائمة عند الضغط خارجها
  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (target && !containerRef.current?.contains(target)) {
        setIsOpen(false);
        setQuery('');
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen]);

  // تمرير القائمة تلقائيًا نحو العنصر المحدد عند الفتح أو التنقل بالأسهم
  // تمرير القائمة تلقائيًا نحو العنصر المحدد عند الفتح أو التنقل بالأسهم
  // تمرير القائمة حتى يظهر الخيار المحدد بلوحة المفاتيح
  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const activeEl = listRef.current.children[highlightedIndex] as HTMLElement | undefined;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, highlightedIndex]);

  const openDropdown = () => {
    if (disabled) return;
    setIsOpen(true);
    setQuery('');
    const currentIndex = options.findIndex((opt) => opt.value === value);
    setHighlightedIndex(currentIndex >= 0 ? currentIndex : 0);
  };

  const closeDropdown = (shouldBlur = false) => {
    setIsOpen(false);
    setQuery('');
    if (shouldBlur) {
      inputRef.current?.blur();
    }
  };

  // اختيار خيار وإغلاق القائمة
  const handleSelectOption = (optionValue: T) => {
    onChange(optionValue);
    closeDropdown(true);
  };

  // التنقل بالأسهم والاختيار بزر Enter والإغلاق بـ Escape
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      openDropdown();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev + 1 < filteredOptions.length ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev - 1 >= 0 ? prev - 1 : filteredOptions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!isOpen) {
        openDropdown();
        return;
      }
      const chosen = filteredOptions[highlightedIndex] ?? filteredOptions[0];
      if (chosen) {
        handleSelectOption(chosen.value);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeDropdown(true);
    } else if (e.key === 'Tab') {
      closeDropdown(false);
    }
  };

  const activeOptionId =
    isOpen && filteredOptions[highlightedIndex]
      ? `${listboxId}-opt-${highlightedIndex}`
      : undefined;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div
        className={`relative flex items-center rounded-xl bg-white border transition-colors ${
          isOpen
            ? 'border-[#E65300] ring-2 ring-[#E65300]/15'
            : 'border-neutral-300 hover:border-neutral-400'
        } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
      >
        {isOpen && !compact && (
          <Search
            size={14}
            aria-hidden="true"
            className="mr-2.5 text-[#E65300] shrink-0 pointer-events-none"
          />
        )}

        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          autoComplete="off"
          spellCheck={false}
          inputMode={numericMode ? 'numeric' : 'search'}
          enterKeyHint="done"
          disabled={disabled}
          value={isOpen ? query : selectedLabel}
          placeholder={isOpen ? selectedLabel || placeholder : placeholder}
          onFocus={() => {
            if (!isOpen) openDropdown();
          }}
          onClick={() => {
            if (!isOpen) openDropdown();
          }}
          onChange={(e) => {
            const next = e.target.value;
            if (!isOpen) setIsOpen(true);
            setQuery(next);
            setHighlightedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className={`w-full bg-transparent font-semibold text-[#0D1117] placeholder:text-neutral-500 focus:outline-none truncate ${
            compact
              ? 'min-h-[38px] text-[12px] pr-2 pl-0.5'
              : `min-h-[42px] text-xs sm:text-sm ${isOpen ? 'pr-2 pl-1' : 'pr-3 pl-1'}`
          } ${inputClassName}`}
        />

        {isOpen && query.length > 0 ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label="مسح البحث"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery('');
              setHighlightedIndex(0);
              inputRef.current?.focus();
            }}
            className={`${
              compact ? 'min-w-[24px] min-h-[38px]' : 'min-w-[34px] min-h-[42px]'
            } flex items-center justify-center text-neutral-400 hover:text-neutral-700 transition-colors cursor-pointer shrink-0`}
          >
            <X size={compact ? 12 : 14} />
          </button>
        ) : (
          <button
            type="button"
            tabIndex={-1}
            aria-label={isOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (isOpen) {
                closeDropdown(true);
              } else {
                inputRef.current?.focus();
                openDropdown();
              }
            }}
            className={`${
              compact ? 'min-w-[24px] min-h-[38px]' : 'min-w-[34px] min-h-[42px]'
            } flex items-center justify-center text-neutral-500 hover:text-[#0D1117] transition-colors cursor-pointer shrink-0`}
          >
            <ChevronDown
              size={compact ? 14 : 16}
              className={`transition-transform duration-150 ${
                isOpen ? 'rotate-180 text-[#E65300]' : ''
              }`}
            />
          </button>
        )}
      </div>

      {isOpen && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute z-40 min-w-full max-h-60 overflow-y-auto overscroll-contain rounded-xl bg-white border border-neutral-200 shadow-lg shadow-black/10 py-1 ${
            dropdownDirection === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } ${alignDropdown === 'end' ? 'left-0' : 'right-0'} ${dropdownClassName}`}
        >
          {filteredOptions.length === 0 ? (
            <li className="px-3 py-3 text-xs text-neutral-500 text-center">{emptyText}</li>
          ) : (
            filteredOptions.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;

              return (
                <li
                  key={String(opt.value)}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelectOption(opt.value)}
                    className={`w-full min-h-[44px] px-3 py-2 text-right flex items-center justify-between gap-2 text-xs sm:text-sm transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-[#FFF3EC] text-[#C2410C]'
                        : isSelected
                          ? 'bg-neutral-50 text-[#0D1117]'
                          : 'text-[#0D1117] hover:bg-neutral-50'
                    }`}
                  >
                    <span
                      className={`truncate ${
                        isSelected || isHighlighted ? 'font-bold' : 'font-medium'
                      }`}
                    >
                      {opt.label}
                    </span>

                    <span className="flex items-center gap-1.5 shrink-0">
                      {opt.secondaryLabel && (
                        <span className="text-[11px] font-normal text-neutral-500 tabular-nums">
                          {opt.secondaryLabel}
                        </span>
                      )}
                      {isSelected && (
                        <Check size={15} className="text-[#E65300] shrink-0" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}

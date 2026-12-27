/**
 * منتقي طالب مع بحث فوري أثناء الكتابة لإعادة الاستخدام في التسجيل المتأخر ونافذة تسجيل الورد.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { StudentProfile } from '../../types';

interface SupportStudentComboboxProps {
  students: StudentProfile[];
  value: string;
  onChange: (studentId: string) => void;
  placeholder?: string;
  id?: string;
}

export function SupportStudentCombobox({
  students,
  value,
  onChange,
  placeholder = 'ابحث عن طالب بالاسم أو الحلقة...',
  id,
}: SupportStudentComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === value) || null,
    [students, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.circle && s.circle.toLowerCase().includes(q)) ||
        (s.email && s.email.toLowerCase().includes(q)),
    );
  }, [students, query]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const inputValue = open ? query : selectedStudent ? selectedStudent.name : '';

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <Search
          size={15}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
        />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          value={inputValue}
          placeholder={open && selectedStudent ? selectedStudent.name : placeholder}
          onFocus={() => {
            setOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          className="w-full min-h-[44px] pr-9 pl-9 rounded-xl border border-neutral-200 bg-white focus:border-[#E65300] outline-none text-sm font-medium text-[#0D1117]"
        />
        {open && query ? (
          <button
            type="button"
            aria-label="مسح البحث"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg text-neutral-400 hover:text-[#0D1117] flex items-center justify-center cursor-pointer"
          >
            <X size={14} />
          </button>
        ) : (
          <button
            type="button"
            aria-label="فتح قائمة الطلاب"
            onClick={() => {
              setOpen((prev) => !prev);
              if (!open) {
                setQuery('');
                inputRef.current?.focus();
              }
            }}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg text-neutral-400 hover:text-[#0D1117] flex items-center justify-center cursor-pointer"
          >
            <ChevronDown size={15} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute z-40 mt-1.5 w-full max-h-60 overflow-y-auto bg-white rounded-2xl border border-neutral-200 shadow-lg py-1"
        >
          {filtered.length === 0 ? (
            <div className="px-3.5 py-4 text-center text-xs text-neutral-500">
              لا يوجد طالب مطابق لـ «{query}»
            </div>
          ) : (
            filtered.map((stu) => {
              const isSelected = stu.id === value;
              return (
                <button
                  key={stu.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(stu.id);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`w-full px-3.5 py-2.5 text-right flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#FFF3EC] text-[#E65300] font-bold'
                      : 'text-[#0D1117] hover:bg-neutral-50 font-medium'
                  }`}
                >
                  <span className="truncate">
                    {stu.name}
                    {stu.circle && (
                      <span className="text-neutral-400 font-normal"> · {stu.circle}</span>
                    )}
                  </span>
                  {isSelected && <Check size={14} className="shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

/**
 * نافذة اختيار الطالب والتاريخ قبل فتح نموذج تسجيل أو تعديل الورد من تبويب السجلات.
 */
import { FormEvent, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpenCheck, X } from 'lucide-react';
import { StudentProfile } from '../../types';
import { getTodayISO } from '../../utils/wirdFormat';
import { SupportDatePicker } from './SupportDatePicker';
import { SupportStudentCombobox } from './SupportStudentCombobox';

interface SupportWirdPickerModalProps {
  isOpen: boolean;
  students: StudentProfile[];
  initialStudentId?: string;
  initialDate?: string;
  onClose: () => void;
  onProceed: (student: StudentProfile, dateISO: string) => void;
}

export function SupportWirdPickerModal({
  isOpen,
  students,
  initialStudentId,
  initialDate,
  onClose,
  onProceed,
}: SupportWirdPickerModalProps) {
  const [studentId, setStudentId] = useState('');
  const [dateISO, setDateISO] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setStudentId(initialStudentId || students[0]?.id || '');
    setDateISO(initialDate || getTodayISO());
  }, [isOpen, initialStudentId, initialDate, students]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const selectedStudent = students.find((s) => s.id === studentId);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !dateISO) return;
    onProceed(selectedStudent, dateISO);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1117]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wird-picker-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl border border-neutral-200 shadow-xl overflow-visible"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpenCheck size={18} className="text-[#E65300]" />
            <h2 id="wird-picker-title" className="font-display text-base font-bold text-[#0D1117]">
              تسجيل / تعديل ورد
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="wird-picker-student"
              className="block text-xs font-semibold text-neutral-700"
            >
              الطالب
            </label>
            <SupportStudentCombobox
              id="wird-picker-student"
              students={students}
              value={studentId}
              onChange={setStudentId}
              placeholder="ابحث واختر الطالب..."
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-neutral-700">التاريخ</span>
            <SupportDatePicker
              value={dateISO}
              onChange={(d) => setDateISO(d || getTodayISO())}
              allowClear={false}
              ariaLabel="تاريخ سجل الورد"
              className="w-full"
            />
          </div>

          <div className="pt-2 border-t border-neutral-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={!selectedStudent || !dateISO}
              className="min-h-[42px] px-5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-45 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              متابعة للتسجيل
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

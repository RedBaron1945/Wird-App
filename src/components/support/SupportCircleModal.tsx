/**
 * نافذة إنشاء أو تعديل حلقة قرآنية وربطها بمشرفها وقائمة طلابها.
 */
import { FormEvent, useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';
import { StudentProfile, SupervisorProfile } from '../../types';
import { SaveCircleInput } from '../../hooks/useSupportAdmin';

// بيانات الحلقة المعروضة في نموذج التعديل
export interface CircleEditDraft {
  id?: string;
  name: string;
  supervisorId: string;
  studentIds: string[];
}

interface SupportCircleModalProps {
  isOpen: boolean;
  initial: CircleEditDraft | null;
  supervisors: SupervisorProfile[];
  students: StudentProfile[];
  busy?: boolean;
  onClose: () => void;
  onSave: (input: SaveCircleInput) => Promise<void>;
}

// نافذة إضافة أو تعديل حلقة (الاسم والمشرف والطلاب)
export function SupportCircleModal({
  isOpen,
  initial,
  supervisors,
  students,
  busy = false,
  onClose,
  onSave,
}: SupportCircleModalProps) {
  const [name, setName] = useState('');
  const [supervisorId, setSupervisorId] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  // تعبئة النموذج عند فتح النافذة
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (initial) {
      setName(initial.name);
      setSupervisorId(initial.supervisorId);
      setSelectedStudentIds(initial.studentIds);
    } else {
      setName('');
      setSupervisorId(supervisors[0]?.id || '');
      setSelectedStudentIds([]);
    }
  }, [isOpen, initial, supervisors]);

  if (!isOpen) return null;

  const toggleStudent = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  // التحقق من الحقول ثم حفظ الحلقة
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('يرجى إدخال اسم الحلقة.');
      return;
    }

    try {
      await onSave({
        id: initial?.id,
        previousName: initial?.name,
        name: name.trim(),
        supervisorId,
        studentIds: selectedStudentIds,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الحلقة. تحقق من الصلاحيات.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-circle-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden border border-neutral-200 shadow-xl">
        <div className="px-5 sm:px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div>
            <h2
              id="support-circle-modal-title"
              className="font-display text-lg font-bold text-[#0D1117]"
            >
              {initial?.id ? 'تعديل الحلقة وربط الأعضاء' : 'إنشاء حلقة جديدة'}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              حدّد اسم الحلقة، المشرف المسؤول، والطلاب المنتسبين إليها
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="circle-name" className="block text-xs font-semibold text-neutral-700">
              اسم الحلقة
            </label>
            <input
              id="circle-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: تكوين النسيم"
              required
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white focus:border-[#0D1117] outline-none text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="circle-supervisor"
              className="block text-xs font-semibold text-neutral-700"
            >
              مشرف الحلقة
            </label>
            <select
              id="circle-supervisor"
              value={supervisorId}
              onChange={(e) => setSupervisorId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white focus:border-[#0D1117] outline-none text-sm cursor-pointer"
            >
              <option value="">بدون مشرف محدد حاليًا</option>
              {supervisors.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name} ({sup.title || 'مشرف'})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-700">طلاب الحلقة</span>
              <span className="text-xs text-neutral-500 tabular-nums">
                محدد: {selectedStudentIds.length} من {students.length}
              </span>
            </div>

            {students.length === 0 ? (
              <p className="text-xs text-neutral-500 p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                لا يوجد طلاب مسجلون بعد. أضف طلابًا من تبويب الحسابات أولًا.
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-2xl border border-neutral-200 divide-y divide-neutral-200/70">
                {students.map((student) => {
                  const checked = selectedStudentIds.includes(student.id);
                  return (
                    <label
                      key={student.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-neutral-50 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStudent(student.id)}
                          className="w-4 h-4 accent-[#E65300] cursor-pointer shrink-0"
                        />
                        <span className="text-sm font-medium text-[#0D1117] truncate">
                          {student.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-neutral-500 shrink-0">
                        {student.circle || 'بدون حلقة'}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="pt-3 border-t border-neutral-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-semibold text-neutral-700 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 rounded-xl bg-[#0D1117] hover:bg-[#1e2530] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Save size={15} />
              <span>{busy ? 'جاري الحفظ...' : 'حفظ الحلقة'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

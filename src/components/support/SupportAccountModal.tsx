/**
 * نافذة إضافة أو تعديل حساب طالب أو مشرف مع ربطه مباشرةً بمعرّف UID في Firestore.
 */
import { FormEvent, useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';
import { StudentProfile, SupervisorProfile } from '../../types';
import { getLastCircleTarget, saveLastCircleTarget } from '../../utils/circleTargetMemory';
import { SaveStudentInput, SaveSupervisorInput } from '../../hooks/useSupportAdmin';

// وضع النافذة: إضافة طالب، إضافة مشرف، أو تعديل أحدهما
export type AccountModalMode =
  | { kind: 'create-student' }
  | { kind: 'edit-student'; student: StudentProfile }
  | { kind: 'create-supervisor' }
  | { kind: 'edit-supervisor'; supervisor: SupervisorProfile };

interface SupportAccountModalProps {
  mode: AccountModalMode | null;
  circleOptions: string[];
  busy?: boolean;
  onClose: () => void;
  onSaveStudent: (input: SaveStudentInput) => Promise<void>;
  onSaveSupervisor: (input: SaveSupervisorInput) => Promise<void>;
}

// يحوّل النص إلى رقم موجب، وإلا يرجع القيمة الافتراضية
function parsePositiveNum(value: string, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(n * 100) / 100;
}

// نافذة إضافة أو تعديل حساب طالب أو مشرف
export function SupportAccountModal({
  mode,
  circleOptions,
  busy = false,
  onClose,
  onSaveStudent,
  onSaveSupervisor,
}: SupportAccountModalProps) {
  const [uid, setUid] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [circle, setCircle] = useState('');
  const [title, setTitle] = useState('مشرف الحلقة');
  const [hifzGoal, setHifzGoal] = useState('0');
  const [dabtGoal, setDabtGoal] = useState('0');
  const [majorGoal, setMajorGoal] = useState('0');
  const [minorGoal, setMinorGoal] = useState('0');
  const [targetEditedManually, setTargetEditedManually] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // تعبئة النموذج حسب وضع النافذة عند فتحها
  useEffect(() => {
    if (!mode) return;
    setError(null);
    setTargetEditedManually(false);
    if (mode.kind === 'edit-student') {
      const target = mode.student.pendingTarget ?? mode.student.target;
      setUid(mode.student.id);
      setName(mode.student.name);
      setEmail(mode.student.email);
      setCircle(mode.student.circle);
      setHifzGoal(String(target.totalHifzPages ?? 0));
      setDabtGoal(String(target.dabtPages ?? 0));
      setMajorGoal(String(target.majorReviewPages ?? 0));
      setMinorGoal(String(target.minorReviewPages ?? 0));
    } else if (mode.kind === 'create-student') {
      const initialCircle = circleOptions[0] || '';
      const lastTarget = getLastCircleTarget(initialCircle);
      setUid('');
      setName('');
      setEmail('');
      setCircle(initialCircle);
      setHifzGoal(String(lastTarget.totalHifzPages ?? 0));
      setDabtGoal(String(lastTarget.dabtPages ?? 0));
      setMajorGoal(String(lastTarget.majorReviewPages ?? 0));
      setMinorGoal(String(lastTarget.minorReviewPages ?? 0));
    } else if (mode.kind === 'edit-supervisor') {
      setUid(mode.supervisor.id);
      setName(mode.supervisor.name);
      setEmail(mode.supervisor.email);
      setTitle(mode.supervisor.title || 'مشرف الحلقة');
      setCircle(mode.supervisor.circle || '');
    } else {
      setUid('');
      setName('');
      setEmail('');
      setTitle('مشرف الحلقة');
      setCircle(circleOptions[0] || '');
    }
  }, [mode, circleOptions]);

  // عند تغيير الحلقة أثناء إضافة طالب جديد (وقبل تعديل الأهداف يدوياً) يُعبّأ بآخر هدف مستخدم في تلك الحلقة
  useEffect(() => {
    if (!mode || mode.kind !== 'create-student' || targetEditedManually) return;
    const lastTarget = getLastCircleTarget(circle);
    setHifzGoal(String(lastTarget.totalHifzPages ?? 0));
    setDabtGoal(String(lastTarget.dabtPages ?? 0));
    setMajorGoal(String(lastTarget.majorReviewPages ?? 0));
    setMinorGoal(String(lastTarget.minorReviewPages ?? 0));
  }, [circle, mode, targetEditedManually]);

  if (!mode) return null;

  const isStudent = mode.kind === 'create-student' || mode.kind === 'edit-student';
  const isEditing = mode.kind === 'edit-student' || mode.kind === 'edit-supervisor';

  const heading =
    mode.kind === 'create-student'
      ? 'إضافة طالب جديد'
      : mode.kind === 'edit-student'
        ? 'تعديل بيانات الطالب'
        : mode.kind === 'create-supervisor'
          ? 'إضافة مشرف جديد'
          : 'تعديل بيانات المشرف';

  // التحقق من الحقول ثم حفظ الحساب
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUid = uid.trim();
    const cleanName = name.trim();
    if (cleanUid.length < 3 || cleanUid.includes('/')) {
      setError('يرجى إدخال معرّف UID صحيح من Firebase Authentication.');
      return;
    }
    if (!cleanName) {
      setError('يرجى إدخال الاسم.');
      return;
    }

    try {
      if (isStudent) {
        const totalHifzPages = parsePositiveNum(hifzGoal, 0);
        const dabtPages = parsePositiveNum(dabtGoal, 0);
        const majorReviewPages = parsePositiveNum(majorGoal, 0);
        const minorReviewPages = parsePositiveNum(minorGoal, 0);
        const nextTarget = {
          totalHifzPages,
          dabtPages,
          majorReviewPages,
          minorReviewPages,
          totalReviewPages:
            Math.round((dabtPages + majorReviewPages + minorReviewPages) * 100) / 100,
        };
        await onSaveStudent({
          uid: cleanUid,
          name: cleanName,
          email: email.trim(),
          circle: circle.trim(),
          target: nextTarget,
        });
        saveLastCircleTarget(circle.trim(), nextTarget);
      } else {
        await onSaveSupervisor({
          uid: cleanUid,
          name: cleanName,
          email: email.trim(),
          title: title.trim() || 'مشرف الحلقة',
          circle: circle.trim(),
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الحساب. تحقق من الصلاحيات.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-account-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden border border-neutral-200 shadow-xl">
        <div className="px-5 sm:px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div>
            <h2
              id="support-account-modal-title"
              className="font-display text-lg font-bold text-[#0D1117]"
            >
              {heading}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              يرتبط الحساب مباشرة بـ UID في قاعدة بيانات Firestore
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
            <label htmlFor="account-uid" className="block text-xs font-semibold text-neutral-700">
              معرّف المستخدم (Firebase Auth UID)
            </label>
            <input
              id="account-uid"
              type="text"
              dir="ltr"
              value={uid}
              disabled={isEditing}
              onChange={(e) => setUid(e.target.value)}
              placeholder="مثال: xYz123AbC..."
              required
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-neutral-50 disabled:bg-neutral-100 disabled:text-neutral-500 focus:bg-white focus:border-[#0D1117] outline-none text-xs font-mono text-left"
            />
            {!isEditing && (
              <p className="text-[11px] text-neutral-500">
                انسخ UID من Firebase Console &larr; Authentication حتى يتزامن الدخول فورًا.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="account-name"
                className="block text-xs font-semibold text-neutral-700"
              >
                الاسم الكامل
              </label>
              <input
                id="account-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isStudent ? 'اسم الطالب' : 'اسم المشرف'}
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white focus:border-[#0D1117] outline-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="account-email"
                className="block text-xs font-semibold text-neutral-700"
              >
                البريد الإلكتروني
              </label>
              <input
                id="account-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@wird.app"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white focus:border-[#0D1117] outline-none text-sm text-left"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="account-circle"
                className="block text-xs font-semibold text-neutral-700"
              >
                الحلقة
              </label>
              <input
                id="account-circle"
                type="text"
                list="support-circle-options"
                value={circle}
                onChange={(e) => setCircle(e.target.value)}
                placeholder="اختر أو اكتب اسم الحلقة"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white focus:border-[#0D1117] outline-none text-sm"
              />
              <datalist id="support-circle-options">
                {circleOptions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            {!isStudent && (
              <div className="space-y-1.5">
                <label
                  htmlFor="account-title"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  الصفة / المسمى
                </label>
                <input
                  id="account-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مشرف الحلقة"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white focus:border-[#0D1117] outline-none text-sm"
                />
              </div>
            )}
          </div>

          {isStudent && (
            <div className="pt-2 border-t border-neutral-200/80 space-y-2.5">
              <p className="text-xs font-semibold text-[#0D1117]">
                أهداف الصفحات (الحفظ والضبط والمراجعة)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { id: 'g-hifz', label: 'الحفظ', val: hifzGoal, set: setHifzGoal },
                  { id: 'g-dabt', label: 'الضبط', val: dabtGoal, set: setDabtGoal },
                  { id: 'g-major', label: 'الكبرى', val: majorGoal, set: setMajorGoal },
                  { id: 'g-minor', label: 'الصغرى', val: minorGoal, set: setMinorGoal },
                ].map((field) => (
                  <div key={field.id} className="space-y-1">
                    <label
                      htmlFor={field.id}
                      className="block text-[11px] text-neutral-600 font-medium"
                    >
                      {field.label}
                    </label>
                    <input
                      id={field.id}
                      type="number"
                      min="0"
                      step="0.5"
                      value={field.val}
                      onChange={(e) => {
                        setTargetEditedManually(true);
                        field.set(e.target.value);
                      }}
                      className="w-full min-h-[40px] px-2.5 rounded-xl border border-neutral-200 bg-white focus:border-[#0D1117] outline-none text-sm tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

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
              className="min-h-[44px] px-5 rounded-xl bg-[#0D1117] hover:bg-[#1b222e] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Save size={15} />
              <span>{busy ? 'جاري الحفظ...' : 'حفظ الحساب'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

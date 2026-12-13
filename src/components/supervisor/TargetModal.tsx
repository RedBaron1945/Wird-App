/**
 * نافذة تعديل الهدف اليومي لطالب واحد، أو لمجموعة محددة، أو لجميع طلاب الحلقة.
 * تطلب تأكيداً صريحاً عند التطبيق على جميع الطلاب، وتوضح أن التعديل يسري ابتداءً من الأحد القادم.
 */
/**
 * نافذة تعديل الهدف اليومي لطالب واحد، أو لمجموعة محددة، أو لجميع طلاب الحلقة.
 * تطلب تأكيداً صريحاً عند التطبيق على جميع الطلاب، وتوضح أن التعديل يسري ابتداءً من الأحد القادم.
 */
/**
 * نافذة تعديل الأهداف اليومية للطالب (الحفظ، الضبط، المراجعة الكبرى، والمراجعة الصغرى) من لوحة المشرف.
 */
import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Target, X } from 'lucide-react';
import { StudentProfile, StudentTarget } from '../../types';
import { getStudentDisplayTarget } from '../../utils/circleTargetMemory';
import { formatArabicStudents, formatPagesOneDecimal } from '../../utils/wirdFormat';
import { hasSplitReviewTarget } from '../../utils/wirdStats';

export type TargetEditScope =
  | { mode: 'single'; student: StudentProfile }
  | { mode: 'selected'; students: StudentProfile[]; initialTarget: StudentTarget }
  | { mode: 'all'; students: StudentProfile[]; initialTarget: StudentTarget };

interface TargetModalProps {
  scope: TargetEditScope | null;
  onClose: () => void;
  onSave: (targetStudentIds: string[], target: StudentTarget, isAll: boolean) => void;
}

// يحوّل النص إلى رقم صفر أو أكبر (أي قيمة غير صالحة تصبح صفرًا)
function parseNonNegative(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return Number.NaN;
  return Math.round(num * 100) / 100;
}

export function TargetModal({ scope, onClose, onSave }: TargetModalProps) {
  const [hifzGoal, setHifzGoal] = useState('0');
  const [dabtGoal, setDabtGoal] = useState('0');
  const [majorReviewGoal, setMajorReviewGoal] = useState('0');
  const [minorReviewGoal, setMinorReviewGoal] = useState('0');
  const [confirmingAll, setConfirmingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // تعبئة الحقول بأهداف الطالب الحالية عند فتح النافذة
  useEffect(() => {
    if (!scope) return;
    const baseTarget =
      scope.mode === 'single' ? getStudentDisplayTarget(scope.student) : scope.initialTarget;
    const splitSet = hasSplitReviewTarget(baseTarget);

    setHifzGoal(String(baseTarget.totalHifzPages));
    setDabtGoal(String(splitSet ? (baseTarget.dabtPages ?? 0) : 0));
    setMajorReviewGoal(
      String(splitSet ? (baseTarget.majorReviewPages ?? 0) : baseTarget.totalReviewPages),
    );
    setMinorReviewGoal(String(splitSet ? (baseTarget.minorReviewPages ?? 0) : 0));
    setConfirmingAll(false);
    setError(null);
  }, [scope]);

  if (!scope) return null;

  const targetStudents = scope.mode === 'single' ? [scope.student] : scope.students;
  const affectedCount = targetStudents.length;

  const title =
    scope.mode === 'single'
      ? 'تعديل هدف الطالب'
      : scope.mode === 'all'
        ? 'تعديل الهدف للجميع'
        : `تعديل هدف ${formatArabicStudents(affectedCount, 'gen')}`;

  const subtitle =
    scope.mode === 'single'
      ? scope.student.name
      : `سيُطبَّق على ${formatArabicStudents(affectedCount)} ابتداءً من الأحد القادم`;

  const parsedHifz = parseNonNegative(hifzGoal);
  const parsedDabt = parseNonNegative(dabtGoal);
  const parsedMajor = parseNonNegative(majorReviewGoal);
  const parsedMinor = parseNonNegative(minorReviewGoal);

  const safeHifz = Number.isFinite(parsedHifz) && parsedHifz > 0 ? parsedHifz : 0;
  const safeDabt = Number.isFinite(parsedDabt) && parsedDabt > 0 ? parsedDabt : 0;
  const safeMajor = Number.isFinite(parsedMajor) && parsedMajor > 0 ? parsedMajor : 0;
  const safeMinor = Number.isFinite(parsedMinor) && parsedMinor > 0 ? parsedMinor : 0;

  const reviewTotal = Math.round((safeDabt + safeMajor + safeMinor) * 100) / 100;
  const combinedDailyGoal = Math.round((safeHifz + reviewTotal) * 100) / 100;
  const combinedWeeklyGoal = Math.round(combinedDailyGoal * 4 * 100) / 100;

  const commitSave = () => {
    onSave(
      targetStudents.map((s) => s.id),
      {
        totalHifzPages: safeHifz,
        dabtPages: safeDabt,
        majorReviewPages: safeMajor,
        minorReviewPages: safeMinor,
        totalReviewPages: reviewTotal,
      },
      scope.mode === 'all',
    );
    onClose();
  };

  // حفظ الأهداف الجديدة وإغلاق النافذة
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const values = [parsedHifz, parsedDabt, parsedMajor, parsedMinor];
    if (values.some((v) => !Number.isFinite(v) || v < 0)) {
      setError('يرجى إدخال أرقام صحيحة غير سالبة.');
      return;
    }
    if (combinedDailyGoal <= 0) {
      setError('يرجى إدخال هدف أكبر من صفر في خانة واحدة على الأقل.');
      return;
    }
    if (scope.mode === 'all' && !confirmingAll) {
      setConfirmingAll(true);
      return;
    }
    commitSave();
  };

  const fields = [
    { id: 'goal-hifz', label: 'الحفظ (صفحة)', value: hifzGoal, set: setHifzGoal },
    { id: 'goal-dabt', label: 'الضبط (صفحة)', value: dabtGoal, set: setDabtGoal },
    {
      id: 'goal-major',
      label: 'الكبرى (صفحة)',
      value: majorReviewGoal,
      set: setMajorReviewGoal,
    },
    {
      id: 'goal-minor',
      label: 'الصغرى (صفحة)',
      value: minorReviewGoal,
      set: setMinorReviewGoal,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="target-modal-title"
    >
      <div className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto wird-scroll-clean bg-white rounded-t-3xl sm:rounded-3xl border border-neutral-200">
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-neutral-300" />
        </div>

        <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FFF3EC] text-[#E65300] flex items-center justify-center shrink-0">
              <Target size={20} />
            </div>
            <div className="min-w-0">
              <h2
                id="target-modal-title"
                className="font-display text-base font-bold text-[#0D1117] truncate"
              >
                {title}
              </h2>
              <p className="text-xs text-neutral-500 truncate">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-[44px] h-[44px] rounded-xl flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] cursor-pointer shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {fields.map((field) => (
              <div key={field.id}>
                <label
                  htmlFor={field.id}
                  className="block text-xs font-medium text-neutral-700 mb-1.5"
                >
                  {field.label}
                </label>
                <input
                  id={field.id}
                  type="number"
                  min="0"
                  max="604"
                  step="any"
                  inputMode="decimal"
                  dir="ltr"
                  value={field.value}
                  onChange={(e) => {
                    field.set(e.target.value);
                    setConfirmingAll(false);
                    setError(null);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-center font-bold text-base tabular-nums text-[#0D1117] focus:bg-white focus:border-[#E65300]"
                />
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F7F8FA] border border-neutral-200/80 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-neutral-600">
              <span>المجموع اليومي</span>
              <strong className="text-[#0D1117] tabular-nums">
                {formatPagesOneDecimal(combinedDailyGoal)} صفحة
              </strong>
            </div>
            <div className="flex items-center justify-between text-neutral-600">
              <span>الهدف الأسبوعي (4 أيام)</span>
              <strong className="text-[#0D1117] tabular-nums">
                {formatPagesOneDecimal(combinedWeeklyGoal)} صفحة
              </strong>
            </div>
            <p className="text-[11px] text-neutral-500 pt-1 border-t border-neutral-200/70">
              سيُطبَّق على {formatArabicStudents(affectedCount)} ابتداءً من الأحد القادم ولن تتغير
              الأيام السابقة
            </p>
          </div>

          {confirmingAll && scope.mode === 'all' && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs space-y-1"
            >
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle size={15} className="text-[#E65300] shrink-0" />
                <span>تأكيد تطبيق الهدف على جميع الطلاب</span>
              </div>
              <p className="text-amber-900 leading-relaxed">
                سيتم تحديث هدف جميع طلاب الحلقة ({formatArabicStudents(affectedCount)}) إلى{' '}
                {formatPagesOneDecimal(combinedDailyGoal)} صفحة يومياً ابتداءً من الأحد القادم دون
                تعديل الأيام السابقة.
              </p>
            </div>
          )}

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2.5 pt-1 pb-safe">
            <button
              type="submit"
              className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Check size={17} />
              <span>
                {confirmingAll && scope.mode === 'all'
                  ? `تأكيد التطبيق على الجميع (${affectedCount})`
                  : 'حفظ'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmingAll) setConfirmingAll(false);
                else onClose();
              }}
              className="min-h-[46px] px-4 rounded-xl bg-white border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-sm font-medium transition-colors cursor-pointer"
            >
              {confirmingAll ? 'رجوع' : 'إلغاء'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * نافذة تعديل الأهداف اليومية للطالب (الحفظ، الضبط، المراجعة الكبرى، والمراجعة الصغرى) من لوحة المشرف.
 */
import React, { useEffect, useState } from 'react';
import { Check, Target, X } from 'lucide-react';
import { StudentProfile, StudentTarget } from '../../types';
import { formatPages } from '../../utils/wirdFormat';
import { hasSplitReviewTarget } from '../../utils/wirdStats';
import { ProgressBar } from '../common/ProgressIndicators';

interface TargetModalProps {
  student: StudentProfile | null;
  currentHifzPages: number;
  currentReviewPages: number;
  onClose: () => void;
  onSave: (studentId: string, target: StudentTarget) => void;
}

// إعداد حقل واحد في نموذج الأهداف (اسمه ومفتاحه)
interface TargetFieldConfig {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

// يحوّل النص إلى رقم صفر أو أكبر (أي قيمة غير صالحة تصبح صفرًا)
function parseNonNegative(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return Number.NaN;
  return Math.round(num * 100) / 100;
}

// نافذة تعديل الأهداف الأسبوعية لطالب (حفظ، ضبط، مراجعة كبرى وصغرى)
export function TargetModal({
  student,
  currentHifzPages,
  currentReviewPages,
  onClose,
  onSave,
}: TargetModalProps) {
  const [hifzGoal, setHifzGoal] = useState('0');
  const [dabtGoal, setDabtGoal] = useState('0');
  const [majorReviewGoal, setMajorReviewGoal] = useState('0');
  const [minorReviewGoal, setMinorReviewGoal] = useState('0');
  const [isLegacyReview, setIsLegacyReview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // تعبئة الحقول بأهداف الطالب الحالية عند فتح النافذة
  useEffect(() => {
    if (!student) return;
    const { target } = student;
    const splitSet = hasSplitReviewTarget(target);

    setHifzGoal(String(target.totalHifzPages));
    setDabtGoal(String(splitSet ? (target.dabtPages ?? 0) : 0));
    setMajorReviewGoal(String(splitSet ? (target.majorReviewPages ?? 0) : target.totalReviewPages));
    setMinorReviewGoal(String(splitSet ? (target.minorReviewPages ?? 0) : 0));
    setIsLegacyReview(!splitSet && target.totalReviewPages > 0);
    setError(null);
  }, [student]);

  if (!student) return null;

  const parsedHifz = parseNonNegative(hifzGoal);
  const parsedDabt = parseNonNegative(dabtGoal);
  const parsedMajor = parseNonNegative(majorReviewGoal);
  const parsedMinor = parseNonNegative(minorReviewGoal);

  const safeHifz = Number.isFinite(parsedHifz) && parsedHifz > 0 ? parsedHifz : 0;
  const safeDabt = Number.isFinite(parsedDabt) && parsedDabt > 0 ? parsedDabt : 0;
  const safeMajor = Number.isFinite(parsedMajor) && parsedMajor > 0 ? parsedMajor : 0;
  const safeMinor = Number.isFinite(parsedMinor) && parsedMinor > 0 ? parsedMinor : 0;

  const parsedReviewTotal = Math.round((safeDabt + safeMajor + safeMinor) * 100) / 100;
  const combinedGoal = Math.round((safeHifz + parsedReviewTotal) * 100) / 100;
  const currentTotal = currentHifzPages + currentReviewPages;
  const previewPercent =
    combinedGoal > 0 ? Math.min(100, Math.round((currentTotal / combinedGoal) * 100)) : 0;

  // حفظ الأهداف الجديدة وإغلاق النافذة
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const values = [parsedHifz, parsedDabt, parsedMajor, parsedMinor];
    if (values.some((v) => !Number.isFinite(v) || v < 0)) {
      setError('يرجى إدخال أرقام صحيحة غير سالبة.');
      return;
    }
    if (combinedGoal <= 0) {
      setError('يرجى إدخال هدف أكبر من صفر في خانة واحدة على الأقل.');
      return;
    }
    onSave(student.id, {
      totalHifzPages: safeHifz,
      dabtPages: safeDabt,
      majorReviewPages: safeMajor,
      minorReviewPages: safeMinor,
      totalReviewPages: parsedReviewTotal,
    });
    onClose();
  };

  const fields: TargetFieldConfig[] = [
    {
      id: 'goal-hifz',
      label: 'هدف الحفظ (صفحة)',
      value: hifzGoal,
      onChange: (val) => {
        setHifzGoal(val);
        setError(null);
      },
    },
    {
      id: 'goal-dabt',
      label: 'هدف الضبط (صفحة)',
      value: dabtGoal,
      onChange: (val) => {
        setDabtGoal(val);
        setError(null);
      },
    },
    {
      id: 'goal-major-review',
      label: 'هدف المراجعة الكبرى (صفحة)',
      value: majorReviewGoal,
      onChange: (val) => {
        setMajorReviewGoal(val);
        setError(null);
      },
    },
    {
      id: 'goal-minor-review',
      label: 'هدف المراجعة الصغرى (صفحة)',
      value: minorReviewGoal,
      onChange: (val) => {
        setMinorReviewGoal(val);
        setError(null);
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="target-modal-title"
    >
      <div className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl border border-neutral-200">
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
                className="font-display text-base sm:text-lg font-bold text-[#0D1117] truncate"
              >
                تحديد هدف الطالب
              </h2>
              <p className="text-xs text-neutral-500 truncate">{student.name}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة تحديد الهدف"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {isLegacyReview && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
              كان هدف المراجعة السابق مجمّعًا ({formatPages(student.target.totalReviewPages)} ص)؛
              يمكنك الآن توزيعه بشكل منفصل على الضبط والمراجعة الكبرى والصغرى.
            </p>
          )}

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
                  onChange={(e) => field.onChange(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-center font-bold text-base tabular-nums text-[#0D1117] focus:bg-white focus:border-[#E65300] focus:outline-none focus:ring-2 focus:ring-[#E65300]/15"
                />
              </div>
            ))}
          </div>

          <div className="p-4 rounded-2xl bg-[#F7F8FA] border border-neutral-200/80 space-y-2">
            <div className="flex items-center justify-between text-xs text-neutral-600">
              <span>مجموع أهداف المراجعة (ضبط + كبرى + صغرى)</span>
              <span className="font-semibold text-[#0D1117] tabular-nums">
                {formatPages(parsedReviewTotal)} صفحة
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-neutral-600">
              <span>إجمالي الهدف اليومي</span>
              <span className="font-bold text-[#0D1117] tabular-nums">
                {formatPages(combinedGoal)} صفحة
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-neutral-600">
              <span>إنجاز اليوم من الهدف</span>
              <span className="font-bold text-[#E65300] tabular-nums">
                {formatPages(currentTotal)} صفحة ({previewPercent}%)
              </span>
            </div>
            <ProgressBar
              percent={previewPercent}
              trackClassName="h-2 w-full rounded-full bg-neutral-200 overflow-hidden mt-1"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2.5 pt-2 pb-safe">
            <button
              type="submit"
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0D1117] hover:bg-[#1F2733] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Check size={17} />
              <span>حفظ الهدف</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-4 rounded-xl bg-white border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-sm font-medium transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

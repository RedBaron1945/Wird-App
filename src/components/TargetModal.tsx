import React, { useEffect, useState } from 'react';
import { X, Target, Check } from 'lucide-react';
import { StudentProfile, StudentTarget } from '../types';
import { formatPages } from '../data/mockData';

interface TargetModalProps {
  student: StudentProfile | null;
  currentHifzPages: number;
  currentReviewPages: number;
  onClose: () => void;
  onSave: (studentId: string, target: StudentTarget) => void;
}

export function TargetModal({
  student,
  currentHifzPages,
  currentReviewPages,
  onClose,
  onSave,
}: TargetModalProps) {
  const [hifzGoal, setHifzGoal] = useState('20');
  const [reviewGoal, setReviewGoal] = useState('120');
  const [dailyGoal, setDailyGoal] = useState('14');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (student) {
      setHifzGoal(String(student.target.totalHifzPages));
      setReviewGoal(String(student.target.totalReviewPages));
      setDailyGoal(String(student.target.dailyPagesGoal));
      setError(null);
    }
  }, [student]);

  if (!student) return null;

  const parsedHifz = Math.max(0, parseFloat(hifzGoal) || 0);
  const parsedReview = Math.max(0, parseFloat(reviewGoal) || 0);
  const parsedDaily = Math.max(0, parseFloat(dailyGoal) || 0);
  const combinedGoal = parsedHifz + parsedReview;
  const currentTotal = currentHifzPages + currentReviewPages;
  const previewPercent =
    combinedGoal > 0
      ? Math.min(100, Math.round((currentTotal / combinedGoal) * 100))
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedHifz <= 0 || parsedReview <= 0 || parsedDaily <= 0) {
      setError('يرجى إدخال قيم صحيحة أكبر من صفر لجميع الأهداف.');
      return;
    }
    onSave(student.id, {
      totalHifzPages: parsedHifz,
      totalReviewPages: parsedReview,
      dailyPagesGoal: parsedDaily,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1117]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="target-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-neutral-200 overflow-hidden">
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
              <p className="text-xs text-neutral-500 truncate">
                {student.name}
              </p>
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="goal-hifz"
                className="block text-xs font-medium text-neutral-700 mb-1.5"
              >
                هدف صفحات الحفظ
              </label>
              <input
                id="goal-hifz"
                type="number"
                min="1"
                max="604"
                step="1"
                dir="ltr"
                value={hifzGoal}
                onChange={(e) => {
                  setHifzGoal(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-center font-bold text-base tabular-nums text-[#0D1117] focus:bg-white focus:border-[#E65300] focus:outline-none focus:ring-2 focus:ring-[#E65300]/15"
              />
            </div>

            <div>
              <label
                htmlFor="goal-review"
                className="block text-xs font-medium text-neutral-700 mb-1.5"
              >
                هدف صفحات المراجعة
              </label>
              <input
                id="goal-review"
                type="number"
                min="1"
                max="2000"
                step="5"
                dir="ltr"
                value={reviewGoal}
                onChange={(e) => {
                  setReviewGoal(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-center font-bold text-base tabular-nums text-[#0D1117] focus:bg-white focus:border-[#E65300] focus:outline-none focus:ring-2 focus:ring-[#E65300]/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="goal-daily"
              className="block text-xs font-medium text-neutral-700 mb-1.5"
            >
              المعدل اليومي المستهدف (إجمالي الصفحات يوميًا)
            </label>
            <input
              id="goal-daily"
              type="number"
              min="1"
              max="100"
              step="1"
              dir="ltr"
              value={dailyGoal}
              onChange={(e) => {
                setDailyGoal(e.target.value);
                setError(null);
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F7F8FA] border border-neutral-200 text-center font-bold text-base tabular-nums text-[#0D1117] focus:bg-white focus:border-[#E65300] focus:outline-none focus:ring-2 focus:ring-[#E65300]/15"
            />
          </div>

          {/* Live Goal Preview */}
          <div className="p-4 rounded-2xl bg-[#F7F8FA] border border-neutral-200/80 space-y-2">
            <div className="flex items-center justify-between text-xs text-neutral-600">
              <span>إجمالي الصفحات المستهدفة</span>
              <span className="font-bold text-[#0D1117] tabular-nums">
                {formatPages(combinedGoal)} صفحة
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-neutral-600">
              <span>إنجاز الطالب الحالي من الهدف</span>
              <span className="font-bold text-[#E65300] tabular-nums">
                {formatPages(currentTotal)} صفحة ({previewPercent}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-neutral-200 overflow-hidden mt-1">
              <div
                className="h-full bg-[#E65300] rounded-full transition-all"
                style={{ width: `${previewPercent}%` }}
              />
            </div>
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

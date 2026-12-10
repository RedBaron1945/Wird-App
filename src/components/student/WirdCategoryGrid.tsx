/**
 * شبكة بطاقات أنواع الورد المختصرة (عمودان) داخل نافذة تسجيل الورد
 * بحيث تتسع كلها على شاشة الهاتف دون تمرير مع إظهار المطلوب لكل نوع وحالة الإنجاز.
 */
import React from 'react';
import { BookOpen, BookmarkCheck, Check, Layers, Repeat, Trash2 } from 'lucide-react';
import { StudentTarget, WirdCategoryItem, WirdCategoryKey } from '../../types';
import {
  formatArabicPagesPhrase,
  formatPages,
  formatWirdCategoryRange,
} from '../../utils/wirdFormat';

// إعداد بطاقة نوع ورد واحد (الاسم واللون)
interface CategoryCardConfig {
  key: WirdCategoryKey;
  label: string;
  icon: React.ReactNode;
}

// ترتيب ظهور أنواع الورد في الشبكة
const ORDERED_CATEGORIES: CategoryCardConfig[] = [
  { key: 'hifz', label: 'الحفظ', icon: <BookOpen size={18} /> },
  { key: 'majorReview', label: 'الكبرى', icon: <Layers size={18} /> },
  { key: 'minorReview', label: 'الصغرى', icon: <Repeat size={18} /> },
  { key: 'dabt', label: 'الضبط', icon: <BookmarkCheck size={18} /> },
];

// هدف الطالب لهذا النوع من الورد
function getGoalForCategory(key: WirdCategoryKey, target?: StudentTarget): number {
  if (!target) return 0;
  if (key === 'hifz') return Math.max(0, target.totalHifzPages ?? 0);
  if (key === 'dabt') return Math.max(0, target.dabtPages ?? 0);
  if (key === 'majorReview') return Math.max(0, target.majorReviewPages ?? 0);
  return Math.max(0, target.minorReviewPages ?? 0);
}

interface WirdCategoryGridProps {
  draft: Record<WirdCategoryKey, WirdCategoryItem>;
  studentTarget?: StudentTarget;
  onSelectCategory: (key: WirdCategoryKey) => void;
  onClearCategory: (key: WirdCategoryKey) => void;
}

// شبكة بطاقات أنواع الورد داخل نافذة التسجيل
export function WirdCategoryGrid({
  draft,
  studentTarget,
  onSelectCategory,
  onClearCategory,
}: WirdCategoryGridProps) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {ORDERED_CATEGORIES.map((category) => {
        const item = draft[category.key];
        const isSelected = item.completed;
        const goal = getGoalForCategory(category.key, studentTarget);
        const isGoalMet = isSelected && (goal === 0 || item.pages >= goal);
        const isPartial = isSelected && goal > 0 && item.pages < goal;
        const rangeSummary = isSelected ? formatWirdCategoryRange(item) : null;

        const cardStyle = isGoalMet
          ? 'border-emerald-600 bg-emerald-50/75 hover:border-emerald-700'
          : isPartial
            ? 'border-[#E65300] bg-[#fff4ec]/80 hover:border-[#c2410c]'
            : 'border-neutral-200 bg-white hover:border-[#E65300]';

        const iconBoxStyle = isGoalMet
          ? 'bg-emerald-700 text-white'
          : isPartial
            ? 'bg-[#E65300] text-white'
            : 'bg-[#F7F8FA] text-[#0D1117]';

        return (
          <div
            key={category.key}
            role="button"
            tabIndex={0}
            onClick={() => onSelectCategory(category.key)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectCategory(category.key);
              }
            }}
            className={`relative min-h-[96px] p-3 sm:p-3.5 rounded-2xl border text-right flex flex-col justify-between transition-all cursor-pointer active:scale-[0.98] ${cardStyle}`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${iconBoxStyle}`}
                >
                  {category.icon}
                </span>
                <span className="font-display text-sm font-bold text-[#0D1117] truncate">
                  {category.label}
                </span>
              </div>

              {isSelected && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearCategory(category.key);
                    }}
                    title={`إلغاء ${category.label}`}
                    aria-label={`إلغاء ${category.label}`}
                    className="w-7 h-7 rounded-full bg-white border border-red-200 hover:bg-red-50 text-red-600 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                  <span
                    aria-label="تم الاختيار"
                    className={`w-6 h-6 rounded-full text-white flex items-center justify-center shrink-0 ${
                      isGoalMet ? 'bg-emerald-700' : 'bg-[#E65300]'
                    }`}
                  >
                    <Check size={13} strokeWidth={2.75} />
                  </span>
                </div>
              )}
            </div>

            <div className="mt-2.5 w-full">
              {isSelected ? (
                <div className="space-y-0.5">
                  <div
                    className={`text-xs font-bold tabular-nums flex items-center gap-1 ${
                      isGoalMet ? 'text-emerald-800' : 'text-[#c2410c]'
                    }`}
                  >
                    <span>{formatPages(item.pages)} صفحة</span>
                    {item.ranges && item.ranges.length > 1 && (
                      <span className="font-medium opacity-85">· {item.ranges.length} نطاقات</span>
                    )}
                  </div>
                  {rangeSummary && (
                    <div className="text-[11px] font-medium text-[#4b5563] truncate">
                      {rangeSummary}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs font-medium text-[#4b5563] tabular-nums">
                  {goal > 0
                    ? `المطلوب: ${formatArabicPagesPhrase(goal)}`
                    : category.key === 'dabt'
                      ? 'اختياري'
                      : 'غير محدد'}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

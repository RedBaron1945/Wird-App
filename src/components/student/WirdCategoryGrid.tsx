/**
 * شبكة الخانات الأربع داخل نافذة تسجيل الورد (الحفظ، الضبط، الكبرى، الصغرى).
 * النقر على خانة يفتح المصحف لتحديد آياتها، وزر سلة المهملات يلغي الخانة.
 */
import React from 'react';
import { BookOpen, BookmarkCheck, Check, Layers, Plus, Repeat, Trash2 } from 'lucide-react';
import { WIRD_CATEGORIES, WirdCategoryKey, WirdEntryPayload } from '../../types';
import { formatPages, formatWirdCategoryRange } from '../../utils/wirdFormat';

/** أيقونة كل خانة */
const CATEGORY_ICONS: Record<WirdCategoryKey, React.ReactNode> = {
  hifz: <BookOpen size={20} />,
  dabt: <BookmarkCheck size={20} />,
  majorReview: <Layers size={20} />,
  minorReview: <Repeat size={20} />,
};

interface WirdCategoryGridProps {
  draft: WirdEntryPayload;
  completedCount: number;
  onSelectCategory: (key: WirdCategoryKey) => void;
  onClearCategory: (key: WirdCategoryKey) => void;
}

export function WirdCategoryGrid({
  draft,
  completedCount,
  onSelectCategory,
  onClearCategory,
}: WirdCategoryGridProps) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-xs font-medium text-neutral-600">
          اختر نوع الورد لتحديد الآيات من المصحف
        </span>
        <span className="text-xs text-neutral-500 tabular-nums">{completedCount} من 4 مكتملة</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* بطاقة لكل خانة من الخانات الأربع */}
        {WIRD_CATEGORIES.map((category) => {
          const item = draft[category.key];
          const isDone = item.completed;
          const rangeText = formatWirdCategoryRange(item);

          return (
            // div بدور زر (وليس <button>) لأنه يحتوي بداخله على زر الحذف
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
              className={`relative min-h-[132px] p-4 rounded-2xl border text-right flex flex-col justify-between transition-all cursor-pointer active:scale-[0.98] ${
                isDone
                  ? 'border-emerald-600/50 bg-emerald-50/55 hover:border-emerald-600'
                  : 'border-neutral-200 bg-white hover:border-[#E65300]'
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isDone ? 'bg-emerald-700 text-white' : 'bg-[#F7F8FA] text-[#0D1117]'
                  }`}
                >
                  {CATEGORY_ICONS[category.key]}
                </div>

                {isDone ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        // حتى لا يفتح الضغط على زر الحذف المصحفَ أيضًا
                        e.stopPropagation();
                        onClearCategory(category.key);
                      }}
                      title={`إلغاء ${category.label}`}
                      aria-label={`إلغاء ${category.label}`}
                      className="w-7 h-7 rounded-full bg-white border border-red-200 hover:bg-red-50 text-red-600 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                    <span
                      aria-label="تم التسجيل"
                      className="w-7 h-7 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0"
                    >
                      <Check size={16} strokeWidth={2.75} />
                    </span>
                  </div>
                ) : (
                  <span className="w-7 h-7 rounded-full border border-neutral-300 bg-[#F7F8FA] flex items-center justify-center shrink-0 text-neutral-400">
                    <Plus size={14} />
                  </span>
                )}
              </div>

              <div className="mt-3 w-full">
                <div className="font-display text-sm sm:text-[15px] font-bold text-[#0D1117] leading-snug">
                  {category.label}
                </div>
                {isDone ? (
                  <div className="mt-1 space-y-0.5">
                    <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1 tabular-nums">
                      <span>تم التسجيل</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatPages(item.pages)} صفحة</span>
                    </div>
                    {rangeText && (
                      <div className="text-[11px] text-neutral-600 truncate">{rangeText}</div>
                    )}
                  </div>
                ) : (
                  <div className="mt-1 text-xs text-neutral-500">اضغط لتحديد الآيات من المصحف</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

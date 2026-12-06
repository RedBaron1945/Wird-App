/**
 * تبويب «سجل أيامي»: يعرض أيام أسبوع واحد وما سُجّل في كل يوم.
 * يتكوّن من: ترويسة (أزرار التقويم والتسجيل) + متصفح الأسابيع + جدول (حاسوب) أو قائمة (هاتف).
 */
import { AlertCircle, Calendar, Plus } from 'lucide-react';
import { DailyWirdEntry, WIRD_CATEGORIES } from '../../types';
import {
  formatArabicDateFull,
  formatArabicDateShort,
  formatPages,
  formatWirdCategoryRange,
  getArabicDayShort,
} from '../../utils/wirdFormat';
import {
  getCompletedCategories,
  getEntryHifzPages,
  getEntryReviewPages,
  getEntryTotalPages,
  WeekHistoryGroup,
} from '../../utils/wirdStats';
import { WirdCategoryCell } from '../common/WirdCategoryCell';
import { StudentWeekNavigator } from './StudentWeekNavigator';

interface StudentHistoryTabProps {
  todayISO: string;
  loggedDaysCount: number;
  totalPages: number;
  activeWeek: WeekHistoryGroup;
  highlightedDate: string | null; // اليوم المختار من التقويم (يُميَّز بخلفية)
  getEntryForDate: (dateStr: string) => DailyWirdEntry | undefined;
  onOpenCalendar: () => void;
  onOpenRecordModal: (dateStr: string) => void;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
  onResetCurrentWeek: () => void;
}

/** نقطة ملوّنة: خضراء إن سُجّل اليوم، برتقالية إن لم يُسجّل */
function StatusDot({ logged }: { logged: boolean }) {
  return (
    <span
      className={`w-2 h-2 rounded-full shrink-0 ${logged ? 'bg-emerald-600' : 'bg-amber-500'}`}
      title={logged ? 'تم التسجيل' : 'لم يُسجّل'}
    />
  );
}

/** شارة «لم يُسجّل» البرتقالية */
function NotLoggedLabel() {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
      <AlertCircle size={13} />
      <span>لم يُسجّل</span>
    </span>
  );
}

export function StudentHistoryTab({
  todayISO,
  loggedDaysCount,
  totalPages,
  activeWeek,
  highlightedDate,
  getEntryForDate,
  onOpenCalendar,
  onOpenRecordModal,
  onPreviousWeek,
  onNextWeek,
  onResetCurrentWeek,
}: StudentHistoryTabProps) {
  // نجهّز بيانات كل يوم مرة واحدة لاستخدامها في الجدول والقائمة
  const days = activeWeek.dates.map((dateStr) => {
    const entry = getEntryForDate(dateStr);
    const total = entry ? getEntryTotalPages(entry) : 0;
    return {
      dateStr,
      entry,
      total,
      isLogged: total > 0,
      isToday: dateStr === todayISO,
      rowBg: highlightedDate === dateStr ? 'bg-orange-50/70' : '',
    };
  });

  return (
    <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-[#0D1117]">سجل أيامي</h1>
          <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
            إجمالي الأيام المسجلة: {loggedDaysCount} يوم · المجموع {formatPages(totalPages)} صفحة
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCalendar}
            className="min-h-[42px] px-3.5 rounded-xl border border-neutral-200 hover:border-[#0D1117] bg-[#F7F8FA] hover:bg-white text-xs sm:text-sm font-semibold text-[#0D1117] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Calendar size={16} className="text-[#E65300]" />
            <span>التقويم</span>
            {activeWeek.unloggedDaysCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onOpenRecordModal(todayISO)}
            className="min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={16} />
            <span>تسجيل الورد</span>
          </button>
        </div>
      </div>

      <StudentWeekNavigator
        activeWeek={activeWeek}
        onPreviousWeek={onPreviousWeek}
        onNextWeek={onNextWeek}
        onResetCurrentWeek={onResetCurrentWeek}
      />

      {/* جدول سطح المكتب */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="border-b border-neutral-200 bg-white text-xs font-semibold text-neutral-500">
              <th className="py-3.5 px-5">اليوم والتاريخ</th>
              {WIRD_CATEGORIES.map((c) => (
                <th key={c.key} className="py-3.5 px-4">
                  {c.name}
                </th>
              ))}
              <th className="py-3.5 px-4">الإجمالي</th>
              <th className="py-3.5 px-5 text-left">إجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 text-sm">
            {days.map(({ dateStr, entry, total, isLogged, isToday, rowBg }) => (
              <tr key={dateStr} className={`transition-colors ${rowBg || 'hover:bg-[#F7F8FA]/80'}`}>
                <td className="py-3.5 px-5 font-medium text-[#0D1117] whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <StatusDot logged={isLogged} />
                    <span>{formatArabicDateFull(dateStr)}</span>
                    {isToday && (
                      <span className="text-xs text-[#E65300] font-semibold">(اليوم)</span>
                    )}
                  </div>
                </td>
                {WIRD_CATEGORIES.map((c) => (
                  <td key={c.key} className="py-3.5 px-4">
                    <WirdCategoryCell item={entry?.[c.key]} />
                  </td>
                ))}
                <td className="py-3.5 px-4 font-bold tabular-nums">
                  {isLogged ? (
                    <span className="text-[#0D1117]">{formatPages(total)} صفحة</span>
                  ) : (
                    <NotLoggedLabel />
                  )}
                </td>
                <td className="py-3.5 px-5 text-left">
                  <button
                    type="button"
                    onClick={() => onOpenRecordModal(dateStr)}
                    className="text-xs font-semibold text-[#E65300] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {entry ? 'تعديل' : 'تسجيل'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* قائمة الهاتف */}
      <div className="md:hidden divide-y divide-neutral-100">
        {days.map(({ dateStr, entry, total, isLogged, isToday, rowBg }) => {
          // نص مختصر لكل خانة مكتملة، مثل: «الحفظ: سورة البقرة (آية 1 – 5)» أو «الكبرى: ...»
          const ranges = getCompletedCategories(entry)
            .map((c) => ({ name: `ال${c.shortName}`, range: formatWirdCategoryRange(c.item) }))
            .filter((r) => r.range)
            .map((r) => `${r.name}: ${r.range}`);

          return (
            <div key={dateStr} className={`p-4 flex items-start justify-between gap-3 ${rowBg}`}>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0D1117]">
                  <StatusDot logged={isLogged} />
                  <span>
                    {formatArabicDateShort(dateStr)}
                    <span className="text-neutral-500 font-normal mr-1.5">
                      ({getArabicDayShort(dateStr)})
                    </span>
                  </span>
                  {isToday && <span className="text-xs text-[#E65300] font-semibold">· اليوم</span>}
                </div>
                {entry && isLogged ? (
                  <>
                    {ranges.length > 0 && (
                      <div className="text-xs text-[#0D1117] font-medium leading-relaxed">
                        {ranges.join(' · ')}
                      </div>
                    )}
                    <div className="text-xs text-neutral-500 tabular-nums">
                      حفظ {formatPages(getEntryHifzPages(entry))}
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      مراجعة {formatPages(getEntryReviewPages(entry))}
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-semibold text-emerald-800">
                        الإجمالي {formatPages(total)} صفحة
                      </span>
                    </div>
                  </>
                ) : (
                  <NotLoggedLabel />
                )}
              </div>
              <button
                type="button"
                onClick={() => onOpenRecordModal(dateStr)}
                className="min-h-[38px] px-3 rounded-xl border border-neutral-200 text-xs font-semibold text-[#0D1117] hover:border-[#E65300] hover:text-[#E65300] transition-colors cursor-pointer shrink-0"
              >
                {entry ? 'تعديل' : 'تسجيل'}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

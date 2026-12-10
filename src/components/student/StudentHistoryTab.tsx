/**
 * صفحة «سجل أيامي» للطالب: رأس موجز بسطر واحد مع أيقونة التقويم بعدّاد الشهر وتلميحه،
 * متصفح الأسابيع، وصفوف نظيفة بخلفية بيضاء وشارة «اليوم» وزر «تسجيل» بإطار أصفر فقط قبل الإغلاق أو «فائت» بعده.
 */
import { Calendar, Check } from 'lucide-react';
import { DailyWirdEntry } from '../../types';
import { isAllowedWirdDay, StudentDateLockReason } from '../../utils/wirdDeadline';
import {
  formatArabicDateFull,
  formatArabicDateShort,
  formatArabicDays,
  formatPages,
  formatUnloggedDaysArabic,
  getArabicDayShort,
} from '../../utils/wirdFormat';
import { getEntryReviewPages, getEntryTotalPages, WeekHistoryGroup } from '../../utils/wirdStats';
import { WirdCategoryCell } from '../common/WirdCategoryCell';
import { StudentWeekNavigator } from './StudentWeekNavigator';

interface StudentHistoryTabProps {
  todayISO: string;
  loggedDaysCount: number;
  totalPages: number;
  monthUnloggedCount?: number;
  activeWeek: WeekHistoryGroup;
  weekOffset: number;
  highlightedDate: string | null;
  loadedSinceDate?: string;
  loadingOlderEntries?: boolean;
  onLoadOlderEntries?: () => void;
  getEntryForDate: (dateStr: string) => DailyWirdEntry | undefined;
  getDateLockReason?: (dateStr: string) => StudentDateLockReason;
  onOpenCalendar: () => void;
  onOpenRecordModal: (dateStr?: string) => void;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
  onResetCurrentWeek: () => void;
}

// شارة «اليوم» بجانب تاريخ اليوم
function TodayBadge() {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#fff4ec] border border-[#f6d5bd] text-[#E65300] text-[10px] font-bold leading-none shrink-0">
      اليوم
    </span>
  );
}

// تبويب السجل: أيام الأسبوع المختار وما سُجّل في كل يوم
export function StudentHistoryTab({
  todayISO,
  loggedDaysCount,
  totalPages,
  monthUnloggedCount = 0,
  activeWeek,
  weekOffset,
  highlightedDate,
  loadingOlderEntries = false,
  onLoadOlderEntries,
  getEntryForDate,
  getDateLockReason,
  onOpenCalendar,
  onOpenRecordModal,
  onPreviousWeek,
  onNextWeek,
  onResetCurrentWeek,
}: StudentHistoryTabProps) {
  const roundedTotalPages = Math.round(totalPages);
  const calendarTooltip =
    monthUnloggedCount > 0
      ? `التقويم الشهري · ${formatUnloggedDaysArabic(monthUnloggedCount)} هذا الشهر`
      : 'التقويم الشهري · لا توجد أيام غير مسجّلة هذا الشهر';

  // يفتح نافذة التسجيل فقط إن كان اليوم غير مغلق
  const handleOpenIfUnlocked = (dateStr: string, lockReason: StudentDateLockReason) => {
    // تعطيل التسجيل برمجيًا بعد إغلاق المهلة أو في أيام الراحة
    if (lockReason !== null) return;
    onOpenRecordModal(dateStr);
  };

  return (
    <section className="bg-white border border-neutral-200/90 rounded-3xl overflow-x-clip">
      {/* رأس الصفحة: عنوان + ملخص بسطر واحد، وأيقونة التقويم بعدّاد الأيام غير المسجّلة في الشهر مع تلميح واضح */}
      <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-neutral-200 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-lg sm:text-xl font-bold text-[#0D1117]">سجل أيامي</h1>
          <p className="text-[11px] sm:text-xs text-neutral-500 mt-0.5 tabular-nums whitespace-nowrap truncate">
            {formatArabicDays(loggedDaysCount)} · {roundedTotalPages} صفحة منذ البداية
          </p>
        </div>

        <div className="flex flex-col items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCalendar}
            aria-label={calendarTooltip}
            title={calendarTooltip}
            className="relative group w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-xl border border-neutral-200 hover:border-[#0D1117] bg-[#F7F8FA] hover:bg-white flex items-center justify-center text-[#0D1117] transition-colors cursor-pointer"
          >
            <Calendar size={19} className="text-[#E65300]" aria-hidden="true" />
            {monthUnloggedCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-1.5 -left-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#E65300] text-white text-[11px] font-bold tabular-nums flex items-center justify-center leading-none shadow-xs"
              >
                {monthUnloggedCount}
              </span>
            )}
          </button>
          <span className="text-[10px] text-neutral-400 mt-1 leading-none whitespace-nowrap">
            {monthUnloggedCount > 0 ? 'فائت الشهر' : 'تقويم الشهر'}
          </span>
        </div>
      </div>

      <StudentWeekNavigator
        activeWeek={activeWeek}
        weekOffset={weekOffset}
        onPreviousWeek={onPreviousWeek}
        onNextWeek={onNextWeek}
        onResetCurrentWeek={onResetCurrentWeek}
      />

      {/* جدول سطح المكتب بدون تمرير داخلي */}
      <div className="hidden md:block">
        <table className="w-full text-right border-collapse table-auto">
          <thead>
            <tr className="border-b border-neutral-200 bg-white text-xs font-semibold text-neutral-500">
              <th className="py-3.5 px-4 lg:px-5">اليوم والتاريخ</th>
              <th className="py-3.5 px-3 lg:px-4">الحفظ</th>
              <th className="py-3.5 px-3 lg:px-4">الضبط</th>
              <th className="py-3.5 px-3 lg:px-4">الكبرى</th>
              <th className="py-3.5 px-3 lg:px-4">الصغرى</th>
              <th className="py-3.5 px-3 lg:px-4">الإجمالي</th>
              <th className="py-3.5 px-4 lg:px-5 text-left">إجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 text-sm">
            {activeWeek.dates.map((dateStr) => {
              const entry = getEntryForDate(dateStr);
              const total = entry ? getEntryTotalPages(entry) : 0;
              const isUnlogged = total <= 0;
              const isRestDay = !isAllowedWirdDay(dateStr);
              const lockReason: StudentDateLockReason = getDateLockReason
                ? getDateLockReason(dateStr)
                : isRestDay
                  ? 'non-wird-day'
                  : null;
              const isAvailableMissed = isUnlogged && !isRestDay && lockReason === null;
              const isClosedMissed = isUnlogged && !isRestDay && lockReason === 'deadline';
              const isHighlighted = highlightedDate === dateStr;

              return (
                <tr
                  key={dateStr}
                  className={`transition-colors ${
                    isHighlighted ? 'bg-orange-50/70' : 'bg-white hover:bg-[#F7F8FA]/70'
                  }`}
                >
                  <td className="py-3.5 px-4 lg:px-5 font-medium text-[#0D1117]">
                    <div className="flex items-center gap-2 flex-wrap">
                      {!isUnlogged && (
                        <Check
                          size={15}
                          strokeWidth={2.75}
                          className="text-emerald-700 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={
                          isClosedMissed || (isRestDay && isUnlogged) ? 'text-neutral-500' : ''
                        }
                      >
                        {formatArabicDateFull(dateStr)}
                      </span>
                      {dateStr === todayISO && <TodayBadge />}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 lg:px-4">
                    <WirdCategoryCell item={entry?.hifz} />
                  </td>
                  <td className="py-3.5 px-3 lg:px-4">
                    <WirdCategoryCell item={entry?.dabt} />
                  </td>
                  <td className="py-3.5 px-3 lg:px-4">
                    <WirdCategoryCell item={entry?.majorReview} />
                  </td>
                  <td className="py-3.5 px-3 lg:px-4">
                    <WirdCategoryCell item={entry?.minorReview} />
                  </td>
                  <td className="py-3.5 px-3 lg:px-4 font-bold tabular-nums">
                    {total > 0 ? (
                      <span className="text-[#0D1117]">{formatPages(total)} صفحة</span>
                    ) : isRestDay ? (
                      <span className="text-xs font-normal text-neutral-400">
                        يوم راحة · التسجيل من الأحد إلى الأربعاء
                      </span>
                    ) : isClosedMissed ? (
                      <span className="text-xs font-semibold text-neutral-400">فائت</span>
                    ) : (
                      <span className="text-neutral-300">—</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 lg:px-5 text-left">
                    {isAvailableMissed ? (
                      <button
                        type="button"
                        onClick={() => handleOpenIfUnlocked(dateStr, lockReason)}
                        className="min-h-[34px] px-3 rounded-xl bg-white border border-amber-400 hover:border-amber-500 text-xs font-bold text-amber-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        تسجيل
                      </button>
                    ) : !isUnlogged && lockReason === null ? (
                      <button
                        type="button"
                        onClick={() => handleOpenIfUnlocked(dateStr, lockReason)}
                        className="text-xs font-semibold text-[#E65300] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        تعديل
                      </button>
                    ) : isClosedMissed ? (
                      <span className="text-xs font-semibold text-neutral-400 whitespace-nowrap">
                        فائت
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* قائمة الهاتف */}
      <div className="md:hidden divide-y divide-neutral-100">
        {activeWeek.dates.map((dateStr) => {
          const entry = getEntryForDate(dateStr);
          const total = entry ? getEntryTotalPages(entry) : 0;
          const isLogged = Boolean(entry && total > 0);
          const isRestDay = !isAllowedWirdDay(dateStr);
          const lockReason: StudentDateLockReason = getDateLockReason
            ? getDateLockReason(dateStr)
            : isRestDay
              ? 'non-wird-day'
              : null;
          const isAvailableMissed = !isLogged && !isRestDay && lockReason === null;
          const isClosedMissed = !isLogged && !isRestDay && lockReason === 'deadline';
          const isHighlighted = highlightedDate === dateStr;
          const reviewTotal = entry ? getEntryReviewPages(entry) : 0;
          const hifzPages = entry && entry.hifz.completed ? entry.hifz.pages : 0;

          // يوم راحة (الخميس–السبت) بدون تسجيل: نص عادي هادئ وبلا زر رمادي
          if (isRestDay && !isLogged) {
            return (
              <div
                key={dateStr}
                className={`px-4 py-3 space-y-0.5 ${
                  isHighlighted ? 'bg-orange-50/70' : 'bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 text-sm font-semibold text-neutral-500">
                  <span>{formatArabicDateShort(dateStr)}</span>
                  <span className="font-normal">({getArabicDayShort(dateStr)})</span>
                  {dateStr === todayISO && <TodayBadge />}
                </div>
                <p className="text-xs text-neutral-400">يوم راحة · التسجيل من الأحد إلى الأربعاء</p>
              </div>
            );
          }

          // يوم فائت / غير مسجّل: خلفية بيضاء؛ قبل الإغلاق زر «تسجيل» بإطار أصفر فقط، بعد الإغلاق «فائت» رمادي بلا زر
          if (!isLogged) {
            return (
              <div
                key={dateStr}
                className={`px-4 py-3 flex items-center justify-between gap-3 ${
                  isHighlighted ? 'bg-orange-50/70' : 'bg-white'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 text-sm min-w-0 truncate ${
                    isClosedMissed ? 'font-medium text-neutral-500' : 'font-bold text-[#0D1117]'
                  }`}
                >
                  <span>{formatArabicDateShort(dateStr)}</span>
                  <span className="text-neutral-500 font-normal">
                    ({getArabicDayShort(dateStr)})
                  </span>
                  {dateStr === todayISO && <TodayBadge />}
                </div>

                {isAvailableMissed ? (
                  <button
                    type="button"
                    onClick={() => handleOpenIfUnlocked(dateStr, lockReason)}
                    className="min-h-[36px] px-3.5 rounded-xl bg-white border border-amber-400 hover:border-amber-500 text-xs font-bold text-amber-800 transition-colors cursor-pointer shrink-0"
                  >
                    تسجيل
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-neutral-400 shrink-0">فائت</span>
                )}
              </div>
            );
          }

          // يوم مسجّل: يعرض ✓ وسطراً «حفظ N · مراجعة N صفحة»
          return (
            <div
              key={dateStr}
              className={`px-4 py-3 flex items-center justify-between gap-3 ${
                isHighlighted ? 'bg-orange-50/70' : 'bg-white'
              }`}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#0D1117]">
                  <Check
                    size={15}
                    strokeWidth={2.75}
                    className="text-emerald-700 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{formatArabicDateShort(dateStr)}</span>
                  <span className="text-neutral-500 font-normal">
                    ({getArabicDayShort(dateStr)})
                  </span>
                  {dateStr === todayISO && <TodayBadge />}
                </div>
                <div className="text-xs text-neutral-600 tabular-nums pr-5">
                  حفظ {formatPages(hifzPages)} · مراجعة {formatPages(reviewTotal)} صفحة
                </div>
              </div>

              {lockReason === null && (
                <button
                  type="button"
                  onClick={() => handleOpenIfUnlocked(dateStr, lockReason)}
                  className="min-h-[36px] px-3 rounded-xl border border-neutral-200 text-xs font-semibold text-[#0D1117] hover:border-[#E65300] hover:text-[#E65300] transition-colors cursor-pointer shrink-0"
                >
                  تعديل
                </button>
              )}
            </div>
          );
        })}
      </div>

      {onLoadOlderEntries && (
        <div className="px-4 py-3 border-t border-neutral-100 bg-white flex justify-center">
          <button
            type="button"
            disabled={loadingOlderEntries}
            onClick={onLoadOlderEntries}
            className="min-h-[38px] px-4 rounded-xl border border-neutral-200 bg-[#F7F8FA] hover:bg-neutral-100 disabled:opacity-60 text-xs font-semibold text-[#0D1117] transition-colors cursor-pointer"
          >
            {loadingOlderEntries ? 'جارٍ التحميل...' : 'عرض أسابيع أقدم'}
          </button>
        </div>
      )}
    </section>
  );
}

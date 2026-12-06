/**
 * الجزء الرئيسي من الصفحة الرئيسية للطالب:
 *  - ترحيب + حالة تسجيل اليوم + زر «تسجيل الورد».
 *  - بطاقتا الحفظ والمراجعة لليوم المحدد مع حلقة نسبة الإنجاز.
 *  - شريط نسبة الإنجاز الكلية من الهدف اليومي.
 */
import { BookOpen, CheckCircle2, Clock, Edit3, Flame, Plus, Repeat, Target } from 'lucide-react';
import type { ReactNode } from 'react';
import { DailyWirdEntry, StudentProfile, StudentStats } from '../../types';
import { formatArabicDateFull, formatArabicDateShort, formatPages } from '../../utils/wirdFormat';
import { getDailyGoal, getEntryTotalPages } from '../../utils/wirdStats';
import { ProgressBar, ProgressRing } from '../common/ProgressIndicators';

interface StudentHomeStatsProps {
  student: StudentProfile;
  stats: StudentStats;
  todayISO: string;
  selectedDay: string;
  todayEntry?: DailyWirdEntry;
  onOpenRecordModal: (dateStr: string) => void;
}

/** بطاقة إحصاء واحدة (تُستخدم مرتين: للحفظ وللمراجعة) */
function GoalStatCard(props: {
  icon: ReactNode;
  title: string;
  dayPages: number;
  percent: number;
  ringColor: string;
  goalLabel: string;
  goalPages: number;
  cumulativePages: number;
}) {
  return (
    <div className="bg-white border border-neutral-200/90 rounded-2xl p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-neutral-600 text-xs font-medium">
            {props.icon}
            <span>{props.title}</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-display text-3xl sm:text-4xl font-bold tabular-nums text-[#0D1117]">
              {formatPages(props.dayPages)}
            </span>
            <span className="text-xs text-neutral-500">صفحة</span>
          </div>
        </div>
        <ProgressRing percent={props.percent} color={props.ringColor} />
      </div>

      <div className="pt-3 border-t border-neutral-100 space-y-1">
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <span>{props.goalLabel}</span>
          <span className="font-semibold text-[#0D1117] tabular-nums">
            {formatPages(props.goalPages)} صفحة
          </span>
        </div>
        <div className="text-[11px] text-neutral-500 tabular-nums">
          الإجمالي التراكمي: {formatPages(props.cumulativePages)} صفحة
        </div>
      </div>
    </div>
  );
}

export function StudentHomeStats({
  student,
  stats,
  todayISO,
  selectedDay,
  todayEntry,
  onOpenRecordModal,
}: StudentHomeStatsProps) {
  const isToday = selectedDay === todayISO;

  return (
    <div className="lg:col-span-7 space-y-6">
      {/* الترحيب وزر التسجيل */}
      <section className="bg-white border border-neutral-200/90 rounded-3xl p-5 sm:p-7">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0D1117]">
          السلام عليكم، {student.name}
        </h1>
        <p className="text-xs sm:text-sm text-neutral-500 mt-1.5 flex items-center gap-1.5">
          {todayEntry ? (
            <>
              <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
              <span className="text-emerald-800 font-medium">
                أتممت تسجيل ورد اليوم ({formatPages(getEntryTotalPages(todayEntry))} صفحة)
              </span>
            </>
          ) : (
            <>
              <Clock size={15} className="text-[#E65300] shrink-0" />
              <span>لم يتم تسجيل ورد اليوم بعد ({formatArabicDateFull(todayISO)})</span>
            </>
          )}
        </p>

        <button
          type="button"
          onClick={() => onOpenRecordModal(todayISO)}
          className="mt-6 w-full min-h-[54px] px-6 rounded-2xl bg-[#E65300] hover:bg-[#CC4900] active:scale-[0.99] text-white font-display font-semibold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer"
        >
          {todayEntry ? <Edit3 size={19} /> : <Plus size={20} />}
          <span>{todayEntry ? 'تحديث تسجيل الورد اليومي' : 'تسجيل الورد'}</span>
        </button>
      </section>

      <section aria-label="إحصائيات الإنجاز الحالي">
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1117]">
            {isToday
              ? 'إحصائيات إنجازك اليوم'
              : `إحصائيات إنجاز (${formatArabicDateShort(selectedDay)})`}
          </h2>
          <span className="text-xs text-neutral-500 tabular-nums">
            {stats.daysLogged} أيام مسجلة · التزام {stats.streakDays} أيام
          </span>
        </div>

        {/* بطاقتا الحفظ والمراجعة */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <GoalStatCard
            icon={<BookOpen size={15} className="text-[#E65300]" />}
            title="عدد صفحات الحفظ"
            dayPages={stats.selectedDayHifzPages}
            percent={stats.hifzPercent}
            ringColor="#E65300"
            goalLabel="هدف الحفظ اليومي"
            goalPages={student.target.totalHifzPages}
            cumulativePages={stats.hifzPages}
          />
          <GoalStatCard
            icon={<Repeat size={15} className="text-[#0D1117]" />}
            title="عدد صفحات المراجعة"
            dayPages={stats.selectedDayReviewPages}
            percent={stats.reviewPercent}
            ringColor="#0D1117"
            goalLabel="هدف المراجعة اليومي"
            goalPages={student.target.totalReviewPages}
            cumulativePages={stats.totalReviewPages}
          />
        </div>

        {/* نسبة الإنجاز الكلية */}
        <div className="mt-4 bg-white border border-neutral-200/90 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0D1117]">
              <Target size={16} className="text-[#E65300]" />
              <span>
                {isToday
                  ? 'نسبة الإنجاز اليومي'
                  : `نسبة إنجاز يوم ${formatArabicDateShort(selectedDay)}`}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-neutral-600 tabular-nums">
              <span className="flex items-center gap-1">
                <Flame size={14} className="text-[#E65300]" />
                <span>
                  المنجز: {formatPages(stats.selectedDayTotalPages)} من{' '}
                  {formatPages(getDailyGoal(student.target))} صفحة
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-[#0D1117] text-sm">
                {stats.goalCompletionPercent}%
              </span>
            </div>
          </div>
          <ProgressBar
            percent={stats.goalCompletionPercent}
            trackClassName="h-2.5 w-full rounded-full bg-neutral-100 overflow-hidden"
          />
        </div>
      </section>
    </div>
  );
}

/**
 * بطاقة ضبط مهلة تسجيل الورد الأسبوعية في لوحة الدعم الفني بمفتاح تبديل وعدّ تنازلي بارز وأرقام لاتينية.
 */
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, Lock, Save } from 'lucide-react';
import { WeeklyDeadlineSettings } from '../../types';
import {
  ARABIC_WEEKDAYS,
  evaluateWeeklyDeadline,
  getWeekClosingSummary,
} from '../../utils/wirdDeadline';
import { formatDayMonthLatin, formatDeadlineConcise, toLatinDigits } from './supportUtils';

interface SupportDeadlineCardProps {
  settings: WeeklyDeadlineSettings;
  onSave: (settings: WeeklyDeadlineSettings) => Promise<void>;
}

// بطاقة إعداد موعد الإغلاق الأسبوعي (اليوم والساعة وتفعيله)
export function SupportDeadlineCard({ settings, onSave }: SupportDeadlineCardProps) {
  const [enabled, setEnabled] = useState(settings.enabled);
  const [cutoffDayOfWeek, setCutoffDayOfWeek] = useState(settings.cutoffDayOfWeek);
  const [cutoffTime, setCutoffTime] = useState(settings.cutoffTime);
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setEnabled(settings.enabled);
    setCutoffDayOfWeek(settings.cutoffDayOfWeek);
    setCutoffTime(settings.cutoffTime);
  }, [settings]);

  // تعبئة الحقول بالإعدادات المحفوظة كلما تغيّرت
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const isDirty =
    enabled !== settings.enabled ||
    cutoffDayOfWeek !== settings.cutoffDayOfWeek ||
    cutoffTime !== settings.cutoffTime;

  const draftSettings = useMemo<WeeklyDeadlineSettings>(
    () => ({
      enabled,
      cutoffDayOfWeek,
      cutoffTime,
      timeZone: settings.timeZone || 'Asia/Riyadh',
    }),
    [enabled, cutoffDayOfWeek, cutoffTime, settings.timeZone],
  );

  const preview = useMemo(() => evaluateWeeklyDeadline(draftSettings, now), [draftSettings, now]);

  const weekSummary = useMemo(
    () => getWeekClosingSummary(now, draftSettings),
    [now, draftSettings],
  );

  const recordingRangeText = useMemo(() => {
    const dates = weekSummary.currentWeekAllowedDates;
    if (dates.length < 4) return 'الأحد – الأربعاء';
    return `${formatDayMonthLatin(dates[0])} – ${formatDayMonthLatin(dates[3])}`;
  }, [weekSummary.currentWeekAllowedDates]);

  const countdownDisplay = useMemo(() => {
    const { days, hours, minutes, seconds } = preview.countdown;
    const hh = String(hours).padStart(2, '0');
    const mm = String(minutes).padStart(2, '0');
    const ss = String(seconds).padStart(2, '0');
    const daysLabel =
      days > 0
        ? toLatinDigits(days === 1 ? 'يوم واحد' : days === 2 ? 'يومان' : `${days} أيام`)
        : null;
    return {
      daysLabel,
      clock: toLatinDigits(`${hh}:${mm}:${ss}`),
    };
  }, [preview.countdown]);

  // التحقق من الوقت ثم حفظ الإعدادات
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isDirty) return;
    setSaving(true);
    try {
      await onSave(draftSettings);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-[#E65300]" />
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              مهلة تسجيل الورد الأسبوعية
            </h2>
          </div>
          <p className="text-xs text-neutral-500 leading-relaxed">
            {enabled
              ? 'عند حلول الموعد المحدد يُغلق تسجيل الأسبوع الحالي تلقائيًا، ويتجدد الموعد للأسبوع التالي.'
              : 'الإغلاق الأسبوعي متوقف — سيبقى التسجيل مفتوحًا لأيام التسجيل بدون إغلاق تلقائي حتى تعيد تفعيله.'}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => setEnabled((prev) => !prev)}
          className="inline-flex items-center gap-2.5 shrink-0 select-none self-start cursor-pointer"
        >
          <span
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              enabled ? 'bg-[#E65300]' : 'bg-neutral-300'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                enabled ? '-translate-x-6' : '-translate-x-1'
              }`}
            />
          </span>
          <span className="text-xs font-semibold text-[#0D1117]">
            {enabled ? 'الإغلاق مفعّل' : 'الإغلاق متوقف'}
          </span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
        <div className="sm:col-span-5 space-y-1.5">
          <label htmlFor="deadline-day" className="block text-xs font-semibold text-neutral-700">
            يوم إغلاق الأسبوع
          </label>
          <select
            id="deadline-day"
            value={cutoffDayOfWeek}
            onChange={(e) => setCutoffDayOfWeek(Number(e.target.value))}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#0D1117] outline-none focus:border-[#E65300] cursor-pointer"
          >
            {ARABIC_WEEKDAYS.map((label, idx) => (
              <option key={label} value={idx}>
                كل يوم {label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-4 space-y-1.5">
          <label htmlFor="deadline-time" className="block text-xs font-semibold text-neutral-700">
            وقت الإغلاق
          </label>
          <input
            id="deadline-time"
            type="time"
            lang="en"
            dir="ltr"
            value={cutoffTime}
            onChange={(e) => setCutoffTime(e.target.value)}
            required
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#0D1117] text-left outline-none focus:border-[#E65300] tabular-nums"
          />
        </div>

        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={!isDirty || saving}
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:bg-neutral-200 disabled:text-neutral-500 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save size={15} />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ الموعد'}</span>
          </button>
        </div>
      </form>

      <div
        className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
          enabled
            ? 'bg-[#F7F8FA] border-neutral-200 text-neutral-700'
            : 'bg-neutral-50 border-neutral-200/70 text-neutral-500'
        }`}
      >
        {enabled ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500">
                  <Lock size={13} className="text-[#E65300]" />
                  <span>موعد الإغلاق القادم</span>
                </div>
                <div className="text-sm sm:text-base font-bold text-[#0D1117] tabular-nums">
                  {formatDeadlineConcise(preview.nextCutoffDateISO, cutoffTime)}
                </div>
              </div>

              <div className="sm:text-left">
                <div className="text-[11px] font-medium text-neutral-500">الوقت المتبقي</div>
                <div
                  dir="rtl"
                  className="font-display text-xl sm:text-2xl font-bold text-[#E65300] tabular-nums tracking-tight inline-flex items-baseline gap-2"
                >
                  {countdownDisplay.daysLabel && <span>{countdownDisplay.daysLabel}</span>}
                  {countdownDisplay.daysLabel && (
                    <span className="text-[#E65300]/50" aria-hidden="true">
                      ·
                    </span>
                  )}
                  <span dir="ltr" className="inline-block tabular-nums">
                    {countdownDisplay.clock}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-neutral-200/80 flex flex-wrap items-center gap-2 text-xs text-neutral-600 tabular-nums">
              <CalendarDays size={14} className="text-neutral-400 shrink-0" />
              <span>
                أيام التسجيل الفعلية لهذا الأسبوع:{' '}
                <strong className="font-semibold text-[#0D1117]">{recordingRangeText}</strong>
              </span>
            </div>
          </>
        ) : (
          <div className="flex items-start gap-2.5 text-xs leading-relaxed">
            <Lock size={15} className="text-neutral-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-neutral-700">الإغلاق الأسبوعي غير مفعّل حاليًا</p>
              <p className="text-neutral-500">
                يمكن للطلاب تسجيل أيام التسجيل الفعلية ({recordingRangeText}) دون قفل تلقائي حتى
                تفعيل المفتاح وحفظ الموعد.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

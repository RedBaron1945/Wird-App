/**
 * بطاقة ضبط مهلة تسجيل الورد الأسبوعية في لوحة الدعم الفني مع معاينة فورية لموعد الإغلاق القادم.
 */
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Clock, Lock, Save } from 'lucide-react';
import { WeeklyDeadlineSettings } from '../../types';
import { ARABIC_WEEKDAYS, evaluateWeeklyDeadline } from '../../utils/wirdDeadline';
import { formatArabicDateFull } from '../../utils/wirdFormat';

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

  // تعبئة الحقول بالإعدادات المحفوظة كلما تغيّرت
  useEffect(() => {
    setEnabled(settings.enabled);
    setCutoffDayOfWeek(settings.cutoffDayOfWeek);
    setCutoffTime(settings.cutoffTime);
  }, [settings]);

  const preview = useMemo(
    () =>
      evaluateWeeklyDeadline({
        enabled,
        cutoffDayOfWeek,
        cutoffTime,
        timeZone: settings.timeZone || 'Asia/Riyadh',
      }),
    [enabled, cutoffDayOfWeek, cutoffTime, settings.timeZone],
  );

  // التحقق من الوقت ثم حفظ الإعدادات
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        enabled,
        cutoffDayOfWeek,
        cutoffTime,
        timeZone: settings.timeZone || 'Asia/Riyadh',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-[#E65300]" />
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              مهلة تسجيل الورد الأسبوعية
            </h2>
          </div>
          <p className="text-xs text-neutral-500">
            عند حلول اليوم والوقت المحدد يُغلق التسجيل للأسبوع الحالي وكل الأيام السابقة تلقائيًا،
            ويتجدد الموعد للأسبوع القادم.
          </p>
        </div>

        <label className="inline-flex items-center gap-2.5 cursor-pointer shrink-0 select-none">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="w-4 h-4 accent-[#E65300] cursor-pointer"
          />
          <span className="text-xs font-semibold text-[#0D1117]">
            {enabled ? 'الإغلاق الأسبوعي مفعّل' : 'الإغلاق الأسبوعي متوقف'}
          </span>
        </label>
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
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#0D1117] outline-none focus:border-[#0D1117] cursor-pointer"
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
            وقت الإغلاق (بتوقيت الرياض)
          </label>
          <input
            id="deadline-time"
            type="time"
            value={cutoffTime}
            onChange={(e) => setCutoffTime(e.target.value)}
            required
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#0D1117] outline-none focus:border-[#0D1117] tabular-nums"
          />
        </div>

        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#0D1117] hover:bg-[#1e2530] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Save size={15} />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ الموعد'}</span>
          </button>
        </div>
      </form>

      <div
        className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
          enabled
            ? 'bg-[#F7F8FA] border-neutral-200 text-neutral-700'
            : 'bg-neutral-50 border-neutral-200/70 text-neutral-500'
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold text-[#0D1117]">
          <span className="inline-flex items-center gap-1.5">
            <Lock size={14} className={enabled ? 'text-[#E65300]' : 'text-neutral-400'} />
            <span>
              {enabled
                ? `الموعد القادم للإغلاق: يوم ${preview.nextCutoffDayLabel} (${formatArabicDateFull(preview.nextCutoffDateISO)}) الساعة ${preview.nextCutoffTimeLabel}`
                : 'الإغلاق الأسبوعي غير مفعّل حاليًا — يمكن للطلاب التسجيل في الأيام السبعة الأخيرة بحرية.'}
            </span>
          </span>
          {enabled && (
            <span className="text-[#E65300] tabular-nums">· {preview.remainingLabel}</span>
          )}
        </div>

        {enabled && preview.lastLockedDateISO && preview.openFromDateISO && (
          <p className="text-neutral-600 leading-relaxed">
            {preview.isTodayLocked
              ? `اليوم (${formatArabicDateFull(preview.todayISO)}) وكل الأيام السابقة مُغلقة حاليًا، ويفتح الأسبوع القادم تلقائيًا بدءًا من الغد.`
              : `الأيام المفتوحة الآن: من ${formatArabicDateFull(preview.openFromDateISO)} حتى اليوم · الأيام المُغلقة: ${formatArabicDateFull(preview.lastLockedDateISO)} وما قبلها.`}
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * بطاقة السماح بالتسجيل المتأخر (متاحة للدعم الفني فقط):
 * تتيح فتح التسجيل المتأخر لطالب محدد لمدة محددة بالدقائق (مع فرض انتهاء الصلاحية على العميل والخادم)،
 * وعرض الاستثناءات النشطة حالياً مع الوقت المتبقي وإمكانية إلغائها.
 */
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Clock, KeyRound, ShieldCheck, X } from 'lucide-react';
import {
  LateExceptionRecord,
  StudentProfile,
  SupportProfile,
  WeeklyDeadlineSettings,
} from '../../types';
import {
  grantLateExceptionsForStudent,
  isLateExceptionActive,
  revokeLateException,
  subscribeActiveLateExceptions,
} from '../../services/lateExceptions';
import {
  getMostRecentAllowedWirdDate,
  getWeekClosingSummary,
  isAllowedWirdDay,
} from '../../utils/wirdDeadline';
import { formatArabicDateFull } from '../../utils/wirdFormat';

interface SupportLateExceptionsCardProps {
  support: SupportProfile;
  students: StudentProfile[];
  deadlineSettings: WeeklyDeadlineSettings;
  onNotify: (message: string) => void;
}

const PRESET_MINUTES = [15, 30, 60, 120];

function formatRemainingMinutes(expiresAtMs: number | undefined, nowMs: number): string {
  if (typeof expiresAtMs !== 'number' || !Number.isFinite(expiresAtMs)) {
    return 'بدون مدة محددة';
  }
  const diffMs = expiresAtMs - nowMs;
  if (diffMs <= 0) return 'منتهي';
  const totalMins = Math.ceil(diffMs / 60_000);
  if (totalMins <= 1) return 'أقل من دقيقة';
  if (totalMins < 60) return `متبقٍ ${totalMins} دقيقة`;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (mins === 0) {
    return hours === 1 ? 'متبقٍ ساعة' : hours === 2 ? 'متبقٍ ساعتان' : `متبقٍ ${hours} ساعات`;
  }
  return `متبقٍ ${hours} س و${mins} د`;
}

export function SupportLateExceptionsCard({
  support,
  students,
  deadlineSettings,
  onNotify,
}: SupportLateExceptionsCardProps) {
  const sortedStudents = useMemo(
    () => [...students].sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    [students],
  );

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const weekSummary = useMemo(
    () => getWeekClosingSummary(new Date(nowMs), deadlineSettings),
    [nowMs, deadlineSettings],
  );

  const [exceptions, setExceptions] = useState<LateExceptionRecord[]>([]);
  useEffect(() => {
    const unsub = subscribeActiveLateExceptions(setExceptions);
    return () => unsub();
  }, []);

  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [scopeMode, setScopeMode] = useState<'week' | 'single'>('week');
  const [singleDate, setSingleDate] = useState<string>(() =>
    getMostRecentAllowedWirdDate(weekSummary.todayISO),
  );
  const [durationMinutes, setDurationMinutes] = useState<string>('30');
  const [saving, setSaving] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const effectiveStudentId = selectedStudentId || sortedStudents[0]?.id || '';
  const selectedStudent = useMemo(
    () => sortedStudents.find((s) => s.id === effectiveStudentId),
    [sortedStudents, effectiveStudentId],
  );

  const activeExceptions = useMemo(
    () =>
      exceptions
        .filter((ex) => isLateExceptionActive(ex, nowMs))
        .sort((a, b) => (a.expiresAtMs ?? Infinity) - (b.expiresAtMs ?? Infinity)),
    [exceptions, nowMs],
  );

  const parsedMinutes = Number(durationMinutes);
  const isValidMinutes =
    Number.isFinite(parsedMinutes) && parsedMinutes >= 1 && parsedMinutes <= 10080;
  const isSingleDateAllowed = scopeMode === 'week' || isAllowedWirdDay(singleDate);

  const handleGrant = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    if (!isValidMinutes) {
      onNotify('يرجى إدخال مدة صحيحة بالدقائق (من 1 إلى 10080 دقيقة).');
      return;
    }
    if (!isSingleDateAllowed) {
      onNotify('التاريخ المحدد يوم راحة؛ يرجى اختيار يوم تسجيل (الأحد–الأربعاء).');
      return;
    }

    const datesToUnlock = scopeMode === 'week' ? weekSummary.currentWeekAllowedDates : [singleDate];

    setSaving(true);
    try {
      const ok = await grantLateExceptionsForStudent({
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        dates: datesToUnlock,
        durationMinutes: Math.round(parsedMinutes),
        actorId: support.id,
        actorName: support.name,
      });
      if (ok) {
        onNotify(
          `تم السماح بالتسجيل المتأخر للطالب «${selectedStudent.name}» لمدة ${Math.round(parsedMinutes)} دقيقة ✓`,
        );
      } else {
        onNotify('تعذر حفظ الاستثناء؛ تأكد من نشر قواعد أمان Firestore المحدّثة.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (ex: LateExceptionRecord) => {
    setRevokingId(ex.id);
    try {
      const ok = await revokeLateException({
        studentId: ex.studentId,
        studentName: ex.studentName || ex.studentId,
        dateISO: ex.date,
        actorId: support.id,
        actorName: support.name,
      });
      if (ok) {
        onNotify(
          `تم إلغاء استثناء الطالب «${ex.studentName || ex.studentId}» ليوم ${formatArabicDateFull(ex.date)}.`,
        );
      } else {
        onNotify('تعذر إلغاء الاستثناء.');
      }
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 space-y-5">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <KeyRound size={18} className="text-[#E65300]" />
          <h2 className="font-display text-lg font-bold text-[#0D1117]">السماح بالتسجيل المتأخر</h2>
        </div>
        <p className="text-xs text-neutral-500">
          متاح للدعم الفني فقط — يفتح التسجيل المتأخر للطالب لمدة محددة بالدقائق ثم يُغلق تلقائياً مع
          توثيق العملية في سجل التدقيق.
        </p>
      </div>

      {sortedStudents.length === 0 ? (
        <p className="text-xs text-neutral-500">لا يوجد طلاب مسجلون حالياً.</p>
      ) : (
        <form onSubmit={handleGrant} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <div className="sm:col-span-5 space-y-1.5">
              <label
                htmlFor="late-ex-student"
                className="block text-xs font-semibold text-neutral-700"
              >
                الطالب
              </label>
              <select
                id="late-ex-student"
                value={effectiveStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#0D1117] focus:border-[#E65300] cursor-pointer"
              >
                {sortedStudents.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {stu.name}
                    {stu.circle ? ` — ${stu.circle}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4 space-y-1.5">
              <label
                htmlFor="late-ex-scope"
                className="block text-xs font-semibold text-neutral-700"
              >
                الأيام المشمولة
              </label>
              <select
                id="late-ex-scope"
                value={scopeMode}
                onChange={(e) => setScopeMode(e.target.value === 'single' ? 'single' : 'week')}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#0D1117] focus:border-[#E65300] cursor-pointer"
              >
                <option value="week">أيام الأسبوع الحالي (الأحد–الأربعاء)</option>
                <option value="single">يوم تسجيل محدد</option>
              </select>
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <label
                htmlFor="late-ex-minutes"
                className="block text-xs font-semibold text-neutral-700"
              >
                المدة (بالدقائق)
              </label>
              <div className="relative">
                <input
                  id="late-ex-minutes"
                  type="number"
                  min={1}
                  max={10080}
                  step={1}
                  required
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  className="w-full min-h-[44px] pr-3.5 pl-14 rounded-xl border border-neutral-200 bg-white text-sm font-semibold text-[#0D1117] tabular-nums focus:border-[#E65300]"
                />
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-neutral-400 pointer-events-none">
                  دقيقة
                </span>
              </div>
            </div>
          </div>

          {scopeMode === 'single' && (
            <div className="space-y-1.5 max-w-xs">
              <label
                htmlFor="late-ex-date"
                className="block text-xs font-semibold text-neutral-700"
              >
                تاريخ اليوم المراد فتحه
              </label>
              <input
                id="late-ex-date"
                type="date"
                value={singleDate}
                max={weekSummary.todayISO}
                onChange={(e) => setSingleDate(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#0D1117] focus:border-[#E65300]"
              />
              {!isSingleDateAllowed && (
                <p className="text-[11px] font-semibold text-red-600">
                  التاريخ المختار يوم راحة — اختر يوماً بين الأحد والأربعاء.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-neutral-500 ml-1">مدد سريعة:</span>
              {PRESET_MINUTES.map((mins) => {
                const active = Number(durationMinutes) === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(String(mins))}
                    className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FFF3EC] text-[#E65300] border border-[#E65300]/40'
                        : 'bg-[#F7F8FA] text-neutral-600 border border-neutral-200 hover:border-neutral-300'
                    }`}
                  >
                    {mins} دقيقة
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={saving || !isValidMinutes || !isSingleDateAllowed}
              className="min-h-[44px] px-5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <KeyRound size={15} />
              <span>{saving ? 'جارٍ التفعيل...' : 'السماح بالتسجيل المتأخر'}</span>
            </button>
          </div>
        </form>
      )}

      {/* قائمة الاستثناءات النشطة حالياً */}
      <div className="pt-2 border-t border-neutral-100 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-neutral-700 inline-flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-emerald-700" />
            <span>الاستثناءات النشطة حالياً</span>
          </h3>
          <span className="text-[11px] font-semibold text-neutral-400 tabular-nums">
            {activeExceptions.length}
          </span>
        </div>

        {activeExceptions.length === 0 ? (
          <p className="text-xs text-neutral-400">
            لا توجد استثناءات تسجيل متأخر نشطة في الوقت الحالي.
          </p>
        ) : (
          <div className="divide-y divide-neutral-100 rounded-2xl border border-neutral-200/80 overflow-hidden">
            {activeExceptions.map((ex) => {
              const remainingText = formatRemainingMinutes(ex.expiresAtMs, nowMs);
              const isRevoking = revokingId === ex.id;
              return (
                <div
                  key={ex.id}
                  className="px-3.5 py-2.5 bg-[#F7F8FA]/50 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0D1117] truncate">
                      {ex.studentName || ex.studentId}
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span>{formatArabicDateFull(ex.date)}</span>
                      <span className="text-neutral-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <Clock size={11} />
                        <span>{remainingText}</span>
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isRevoking}
                    onClick={() => handleRevoke(ex)}
                    className="min-h-[32px] px-2.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 disabled:opacity-60 text-[11px] font-semibold text-red-700 inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                  >
                    <X size={13} />
                    <span>{isRevoking ? 'جارٍ الإلغاء...' : 'إلغاء'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

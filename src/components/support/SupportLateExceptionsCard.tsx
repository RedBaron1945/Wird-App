/**
 * بطاقة السماح بالتسجيل المتأخر (للدعم الفني):
 * تدعم اختيار الطالب بالبحث أثناء الكتابة وأزرار مدة سريعة (15/30/60/120/مخصص) وأرقام لاتينية.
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
import { SupportDatePicker } from './SupportDatePicker';
import { SupportRowMenu } from './SupportRowMenu';
import { SupportStudentCombobox } from './SupportStudentCombobox';
import { formatDateFullLatin, toLatinDigits } from './supportUtils';

interface SupportLateExceptionsCardProps {
  support: SupportProfile;
  students: StudentProfile[];
  deadlineSettings: WeeklyDeadlineSettings;
  onNotify: (message: string) => void;
}

const PRESET_MINUTES = [15, 30, 60, 120] as const;

function formatRemainingMinutes(expiresAtMs: number | undefined, nowMs: number): string {
  if (typeof expiresAtMs !== 'number' || !Number.isFinite(expiresAtMs)) {
    return 'بدون مدة محددة';
  }
  const diffMs = expiresAtMs - nowMs;
  if (diffMs <= 0) return 'منتهي';
  const totalMins = Math.ceil(diffMs / 60_000);
  if (totalMins <= 1) return 'أقل من دقيقة';
  if (totalMins < 60) return toLatinDigits(`متبقٍ ${totalMins} دقيقة`);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (mins === 0) {
    return toLatinDigits(
      hours === 1 ? 'متبقٍ 1 ساعة' : hours === 2 ? 'متبقٍ ساعتان' : `متبقٍ ${hours} ساعات`,
    );
  }
  return toLatinDigits(`متبقٍ ${hours} س و${mins} د`);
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
  const [durationMode, setDurationMode] = useState<number | 'custom'>(30);
  const [customMinutes, setCustomMinutes] = useState<string>('45');
  const [saving, setSaving] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const selectedStudent = useMemo(
    () => sortedStudents.find((s) => s.id === selectedStudentId) || null,
    [sortedStudents, selectedStudentId],
  );

  const activeExceptions = useMemo(
    () =>
      exceptions
        .filter((ex) => isLateExceptionActive(ex, nowMs))
        .sort((a, b) => (a.expiresAtMs ?? Infinity) - (b.expiresAtMs ?? Infinity)),
    [exceptions, nowMs],
  );

  const parsedMinutes = durationMode === 'custom' ? Number(customMinutes) : durationMode;
  const isValidMinutes =
    Number.isFinite(parsedMinutes) && parsedMinutes >= 1 && parsedMinutes <= 10080;
  const roundedMinutes = isValidMinutes ? Math.round(parsedMinutes) : 0;
  const isSingleDateAllowed = scopeMode === 'week' || isAllowedWirdDay(singleDate);

  const handleGrant = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      onNotify('يرجى اختيار الطالب أولًا.');
      return;
    }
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
        durationMinutes: roundedMinutes,
        actorId: support.id,
        actorName: support.name,
      });
      if (ok) {
        onNotify(
          toLatinDigits(
            `تم فتح التسجيل المتأخر للطالب «${selectedStudent.name}» لمدة ${roundedMinutes} دقيقة`,
          ),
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
          `تم إلغاء استثناء الطالب «${ex.studentName || ex.studentId}» ليوم ${formatDateFullLatin(ex.date)}.`,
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
          <h2 className="font-display text-lg font-bold text-[#0D1117]">التسجيل المتأخر</h2>
        </div>
        <p className="text-xs text-neutral-500">
          يفتح التسجيل المتأخر لطالب محدد لمدة مؤقتة ثم يُغلق تلقائيًا مع توثيق العملية في سجل
          العمليات.
        </p>
      </div>

      {sortedStudents.length === 0 ? (
        <p className="text-xs text-neutral-500">لا يوجد طلاب مسجلون حالياً.</p>
      ) : (
        <form onSubmit={handleGrant} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <div className="sm:col-span-6 space-y-1.5">
              <label
                htmlFor="late-ex-student"
                className="block text-xs font-semibold text-neutral-700"
              >
                الطالب
              </label>
              <SupportStudentCombobox
                id="late-ex-student"
                students={sortedStudents}
                value={selectedStudentId}
                onChange={setSelectedStudentId}
                placeholder="اكتب اسم الطالب للبحث..."
              />
            </div>

            <div className="sm:col-span-6 space-y-1.5">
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
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#0D1117] outline-none focus:border-[#E65300] cursor-pointer"
              >
                <option value="week">أيام الأسبوع الحالي (الأحد–الأربعاء)</option>
                <option value="single">يوم تسجيل محدد</option>
              </select>
            </div>
          </div>

          {scopeMode === 'single' && (
            <div className="space-y-1.5 max-w-xs">
              <span className="block text-xs font-semibold text-neutral-700">
                تاريخ اليوم المراد فتحه
              </span>
              <SupportDatePicker
                value={singleDate}
                onChange={(d) =>
                  setSingleDate(d || getMostRecentAllowedWirdDate(weekSummary.todayISO))
                }
                maxDateISO={weekSummary.todayISO}
                onlyAllowedWirdDays
                allowClear={false}
                ariaLabel="تاريخ اليوم المراد فتحه"
                className="w-full"
              />
              {!isSingleDateAllowed && (
                <p className="text-[11px] font-semibold text-red-600">
                  التاريخ المختار يوم راحة — اختر يوماً بين الأحد والأربعاء.
                </p>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-neutral-700">مدة الفتح</span>
            <div className="flex flex-wrap items-center gap-2">
              {PRESET_MINUTES.map((mins) => {
                const active = durationMode === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMode(mins)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E65300] text-white'
                        : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50'
                    }`}
                  >
                    {toLatinDigits(`${mins} دقيقة`)}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setDurationMode('custom')}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  durationMode === 'custom'
                    ? 'bg-[#E65300] text-white'
                    : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                مخصص
              </button>

              {durationMode === 'custom' && (
                <div className="relative w-32">
                  <input
                    type="number"
                    lang="en"
                    dir="ltr"
                    min={1}
                    max={10080}
                    step={1}
                    required
                    aria-label="المدة المخصصة بالدقائق"
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    className="w-full min-h-[38px] pr-3 pl-12 rounded-xl border border-[#E65300] bg-white text-xs font-semibold text-[#0D1117] text-left tabular-nums outline-none"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-neutral-400 pointer-events-none">
                    دقيقة
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving || !selectedStudent || !isValidMinutes || !isSingleDateAllowed}
              className="min-h-[44px] px-5 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            >
              <KeyRound size={15} />
              <span>
                {saving
                  ? 'جارٍ التفعيل...'
                  : isValidMinutes
                    ? toLatinDigits(`فتح التسجيل لمدة ${roundedMinutes} دقيقة`)
                    : 'فتح التسجيل المتأخر'}
              </span>
            </button>
          </div>
        </form>
      )}

      <div className="pt-3 border-t border-neutral-100 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-neutral-700 inline-flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-[#E65300]" />
            <span>الاستثناءات النشطة حالياً</span>
          </h3>
          <span className="text-xs font-semibold text-neutral-400 tabular-nums">
            {toLatinDigits(activeExceptions.length)}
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
                      <span>{formatDateFullLatin(ex.date)}</span>
                      <span className="text-neutral-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#E65300]">
                        <Clock size={11} />
                        <span>{remainingText}</span>
                      </span>
                    </div>
                  </div>

                  <SupportRowMenu
                    ariaLabel={`خيارات استثناء ${ex.studentName || ex.studentId}`}
                    items={[
                      {
                        id: 'revoke',
                        label: isRevoking ? 'جارٍ الإلغاء...' : 'إلغاء الاستثناء',
                        icon: <X size={14} />,
                        tone: 'danger',
                        disabled: isRevoking,
                        onClick: () => void handleRevoke(ex),
                      },
                    ]}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

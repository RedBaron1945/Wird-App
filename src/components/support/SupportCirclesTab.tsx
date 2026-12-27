/**
 * تبويب إدارة الحلقات في لوحة الدعم الفني.
 * يتضمن تنبيه الطلاب بلا حلقة، وطيّ قائمة الطلاب خلف «عرض الطلاب (N)»، وإخفاء النقل عند وجود حلقة واحدة.
 */
import { FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ChevronDown,
  Edit3,
  FolderPlus,
  Trash2,
  Users,
} from 'lucide-react';
import { CircleRecord, StudentProfile, SupervisorProfile } from '../../types';
import { CircleEditDraft } from './SupportCircleModal';
import { SupportRowMenu } from './SupportRowMenu';
import { toLatinDigits } from './supportUtils';

interface SupportCirclesTabProps {
  circles: CircleRecord[];
  students: StudentProfile[];
  supervisors: SupervisorProfile[];
  onCreateCircle: () => void;
  onEditCircle: (draft: CircleEditDraft) => void;
  onDeleteCircle: (circle: CircleRecord) => void;
  onTransferStudent: (studentId: string, studentName: string, newCircle: string) => void;
}

// حلقة جاهزة للعرض مع طلابها ومشرفها
interface DisplayCircle {
  record?: CircleRecord;
  name: string;
  supervisor?: SupervisorProfile;
  members: StudentProfile[];
}

// تبويب الحلقات: عرض الحلقات وطلابها، ونقل طالب من حلقة لأخرى
export function SupportCirclesTab({
  circles,
  students,
  supervisors,
  onCreateCircle,
  onEditCircle,
  onDeleteCircle,
  onTransferStudent,
}: SupportCirclesTabProps) {
  const [transferStudentId, setTransferStudentId] = useState('');
  const [transferTargetCircle, setTransferTargetCircle] = useState('');
  const [expandedCircles, setExpandedCircles] = useState<Record<string, boolean>>({});
  const [showUnassignedList, setShowUnassignedList] = useState(false);

  const displayCircles = useMemo<DisplayCircle[]>(() => {
    const supMap = new Map(supervisors.map((s) => [s.id, s]));
    const byName = new Map<string, DisplayCircle>();

    for (const c of circles) {
      byName.set(c.name, {
        record: c,
        name: c.name,
        supervisor: supMap.get(c.supervisorId) || supervisors.find((s) => s.circle === c.name),
        members: students.filter((st) => st.circle === c.name),
      });
    }

    for (const st of students) {
      const name = st.circle.trim();
      if (!name || byName.has(name)) continue;
      byName.set(name, {
        name,
        supervisor: supervisors.find((s) => s.circle === name),
        members: students.filter((item) => item.circle === name),
      });
    }

    for (const sup of supervisors) {
      const name = (sup.circle || '').trim();
      if (!name || byName.has(name)) continue;
      byName.set(name, {
        name,
        supervisor: sup,
        members: students.filter((item) => item.circle === name),
      });
    }

    return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [circles, students, supervisors]);

  const unassignedStudents = useMemo(
    () => students.filter((st) => !st.circle || !st.circle.trim()),
    [students],
  );

  const toggleExpanded = (key: string) => {
    setExpandedCircles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // نقل الطالب المختار إلى الحلقة المختارة
  const handleQuickTransfer = (e: FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === transferStudentId);
    if (!stu) return;
    onTransferStudent(stu.id, stu.name, transferTargetCircle);
    setTransferStudentId('');
  };

  return (
    <div className="space-y-5">
      {unassignedStudents.length > 0 && (
        <section className="bg-amber-50/80 rounded-2xl border border-amber-200/90 p-4 sm:px-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlertCircle size={17} className="text-amber-700 shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-amber-950 tabular-nums">
                {toLatinDigits(`طالب بلا حلقة (${unassignedStudents.length})`)}
              </span>
              <span className="text-xs text-amber-800 tabular-nums">
                {toLatinDigits(
                  `${students.length - unassignedStudents.length} من أصل ${students.length} مرتبطون بحلقات`,
                )}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowUnassignedList((prev) => !prev)}
              className="min-h-[34px] px-3 rounded-xl border border-amber-300 bg-white hover:bg-amber-50 text-xs font-semibold text-amber-950 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>
                {showUnassignedList
                  ? 'إخفاء القائمة'
                  : toLatinDigits(`عرض (${unassignedStudents.length})`)}
              </span>
              <ChevronDown
                size={14}
                className={`transition-transform ${showUnassignedList ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          {showUnassignedList && (
            <div className="pt-2 border-t border-amber-200/70 divide-y divide-amber-200/50">
              {unassignedStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold text-[#0D1117]">{stu.name}</span>
                  {displayCircles.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      {displayCircles.length === 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            onTransferStudent(stu.id, stu.name, displayCircles[0].name)
                          }
                          className="min-h-[30px] px-2.5 rounded-lg bg-[#E65300] hover:bg-[#CC4900] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          إلحاق بـ {displayCircles[0].name}
                        </button>
                      ) : (
                        <select
                          aria-label={`إلحاق ${stu.name} بحلقة`}
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) {
                              onTransferStudent(stu.id, stu.name, e.target.value);
                            }
                          }}
                          className="min-h-[32px] px-2.5 rounded-lg border border-amber-300 bg-white text-[11px] font-medium text-[#0D1117] cursor-pointer"
                        >
                          <option value="">إلحاق بحلقة...</option>
                          {displayCircles.map((c) => (
                            <option key={c.name} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="bg-white rounded-3xl border border-neutral-200/90 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-neutral-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1117] tabular-nums">
              {toLatinDigits(`الحلقات الحالية (${displayCircles.length})`)}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              اضغط «تعديل وربط» لتغيير اسم الحلقة أو مشرفها أو طلابها
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateCircle}
            className="min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 w-fit transition-colors cursor-pointer"
          >
            <FolderPlus size={15} />
            <span>إنشاء حلقة جديدة</span>
          </button>
        </div>

        {displayCircles.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500">
            لا توجد حلقات بعد. أنشئ أول حلقة من الزر أعلاه.
          </div>
        ) : (
          <div className="divide-y divide-neutral-200/80">
            {displayCircles.map((circle) => {
              const key = circle.record?.id || circle.name;
              const isExpanded = Boolean(expandedCircles[key]);
              return (
                <div
                  key={key}
                  className="p-5 sm:px-6 space-y-3 hover:bg-neutral-50/70 transition-colors"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-[#0D1117]">
                          {circle.name}
                        </h3>
                        <span className="text-xs text-neutral-500">
                          · المشرف:{' '}
                          <strong className="font-semibold text-[#0D1117]">
                            {circle.supervisor?.name || 'غير معيّن'}
                          </strong>
                        </span>
                        <span className="text-xs text-neutral-500 tabular-nums">
                          {toLatinDigits(`· ${circle.members.length} طالب`)}
                        </span>
                      </div>

                      {circle.members.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => toggleExpanded(key)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E65300] hover:text-[#CC4900] transition-colors cursor-pointer pt-0.5 tabular-nums"
                        >
                          <Users size={14} />
                          <span>
                            {isExpanded
                              ? toLatinDigits(`إخفاء الطلاب (${circle.members.length})`)
                              : toLatinDigits(`عرض الطلاب (${circle.members.length})`)}
                          </span>
                          <ChevronDown
                            size={14}
                            className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </button>
                      ) : (
                        <p className="text-xs text-neutral-400">
                          لا يوجد طلاب مرتبطون بهذه الحلقة بعد.
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onEditCircle({
                            id: circle.record?.id,
                            name: circle.name,
                            supervisorId: circle.supervisor?.id || '',
                            studentIds: circle.members.map((m) => m.id),
                          })
                        }
                        className="min-h-[36px] px-3.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <Edit3 size={14} />
                        <span>تعديل وربط</span>
                      </button>

                      {circle.record && (
                        <SupportRowMenu
                          ariaLabel={`خيارات حلقة ${circle.name}`}
                          items={[
                            {
                              id: 'delete-circle',
                              label: 'حذف الحلقة',
                              icon: <Trash2 size={14} />,
                              tone: 'danger',
                              onClick: () => onDeleteCircle(circle.record!),
                            },
                          ]}
                        />
                      )}
                    </div>
                  </div>

                  {isExpanded && circle.members.length > 0 && (
                    <div className="pt-2.5 border-t border-neutral-100">
                      <p className="text-xs text-neutral-600 leading-relaxed">
                        {circle.members.map((m) => m.name).join(' · ')}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {displayCircles.length > 1 && (
        <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1117]">
              نقل طالب بين الحلقات
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              انقل أي طالب فورًا من حلقته الحالية إلى حلقة أخرى
            </p>
          </div>

          <form
            onSubmit={handleQuickTransfer}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-5 space-y-1">
              <label
                htmlFor="transfer-student"
                className="block text-xs font-semibold text-neutral-700"
              >
                اختر الطالب
              </label>
              <select
                id="transfer-student"
                value={transferStudentId}
                onChange={(e) => setTransferStudentId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#E65300] cursor-pointer"
              >
                <option value="">اختر طالبًا...</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} — {st.circle || 'بدون حلقة'}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-5 space-y-1">
              <label
                htmlFor="transfer-target"
                className="block text-xs font-semibold text-neutral-700"
              >
                الحلقة الجديدة
              </label>
              <select
                id="transfer-target"
                value={transferTargetCircle}
                onChange={(e) => setTransferTargetCircle(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#E65300] cursor-pointer"
              >
                <option value="">بدون حلقة</option>
                {displayCircles.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={!transferStudentId}
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-45 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeftRight size={14} />
                <span>نقل</span>
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

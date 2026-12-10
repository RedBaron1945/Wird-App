/**
 * تبويب إدارة الحلقات ونقل الطلاب بينها في لوحة الدعم الفني.
 * يدمج الحلقات المسجلة في Firestore مع أسماء الحلقات الموجودة لدى الطلاب والمشرفين.
 */
import { FormEvent, useMemo, useState } from 'react';
import { ArrowLeftRight, Edit3, FolderPlus, Trash2, Users } from 'lucide-react';
import { CircleRecord, StudentProfile, SupervisorProfile } from '../../types';
import { CircleEditDraft } from './SupportCircleModal';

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
      <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0D1117]">نقل طالب بين الحلقات</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              انقل أي طالب فورًا من حلقته الحالية إلى حلقة أخرى
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateCircle}
            className="min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 w-fit"
          >
            <FolderPlus size={15} />
            <span>إنشاء حلقة جديدة</span>
          </button>
        </div>

        <form
          onSubmit={handleQuickTransfer}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-1"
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
              className="w-full min-h-[42px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#0D1117] cursor-pointer"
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
              className="w-full min-h-[42px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#0D1117] cursor-pointer"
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
              className="w-full min-h-[42px] px-4 rounded-xl bg-[#0D1117] hover:bg-[#1e2530] disabled:opacity-45 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeftRight size={14} />
              <span>نقل</span>
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white rounded-3xl border border-neutral-200/90 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-neutral-200/80">
          <h3 className="font-display text-base font-bold text-[#0D1117]">
            الحلقات الحالية ({displayCircles.length})
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            اضغط «تعديل وربط» لتغيير اسم الحلقة أو مشرفها أو طلابها
          </p>
        </div>

        {displayCircles.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500">
            لا توجد حلقات بعد. أنشئ أول حلقة من الزر أعلاه.
          </div>
        ) : (
          <div className="divide-y divide-neutral-200/80">
            {displayCircles.map((circle) => (
              <div
                key={circle.record?.id || circle.name}
                className="p-5 sm:px-6 flex flex-col md:flex-row md:items-start justify-between gap-4 hover:bg-neutral-50/70 transition-colors"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-display text-base font-bold text-[#0D1117]">
                      {circle.name}
                    </h4>
                    <span className="text-xs text-neutral-500">
                      · المشرف:{' '}
                      <strong className="font-semibold text-[#0D1117]">
                        {circle.supervisor?.name || 'غير معيّن'}
                      </strong>
                    </span>
                    <span className="text-xs text-neutral-500 tabular-nums">
                      · {circle.members.length} طالب
                    </span>
                  </div>

                  {circle.members.length > 0 ? (
                    <p className="text-xs text-neutral-600 leading-relaxed flex items-start gap-1.5">
                      <Users size={14} className="text-neutral-400 shrink-0 mt-0.5" />
                      <span>{circle.members.map((m) => m.name).join(' · ')}</span>
                    </p>
                  ) : (
                    <p className="text-xs text-neutral-400">
                      لا يوجد طلاب مرتبطون بهذه الحلقة بعد.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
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
                    className="min-h-[38px] px-3.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Edit3 size={14} />
                    <span>تعديل وربط</span>
                  </button>

                  {circle.record && (
                    <button
                      type="button"
                      onClick={() => onDeleteCircle(circle.record!)}
                      className="min-h-[38px] px-3 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

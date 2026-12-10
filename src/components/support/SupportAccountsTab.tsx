/**
 * تبويب إدارة الحسابات (الطلاب والمشرفون) في لوحة الدعم الفني.
 * يتيح الإضافة بالـ UID، التعديل، التعطيل/التفعيل، نقل الطالب بين الحلقات، والحذف النهائي.
 */
import { useMemo, useState } from 'react';
import { Check, Copy, Edit3, Power, Search, Trash2, UserPlus } from 'lucide-react';
import { StudentProfile, SupervisorProfile } from '../../types';
import { formatArabicDateTime } from '../../utils/wirdFormat';

interface SupportAccountsTabProps {
  students: StudentProfile[];
  supervisors: SupervisorProfile[];
  circleOptions: string[];
  onAddStudent: () => void;
  onAddSupervisor: () => void;
  onEditStudent: (student: StudentProfile) => void;
  onEditSupervisor: (supervisor: SupervisorProfile) => void;
  onToggleDisable: (
    role: 'student' | 'supervisor',
    uid: string,
    name: string,
    nextDisabled: boolean,
  ) => void;
  onDeleteAccount: (role: 'student' | 'supervisor', uid: string, name: string) => void;
  onTransferStudent: (studentId: string, studentName: string, newCircle: string) => void;
}

// فلتر الحسابات حسب الدور
type RoleFilter = 'all' | 'student' | 'supervisor';

// صف موحّد يجمع الطالب والمشرف في جدول واحد
interface UnifiedAccountRow {
  role: 'student' | 'supervisor';
  id: string;
  name: string;
  email: string;
  circle: string;
  disabled: boolean;
  lastLoginAt?: string;
  subtitle?: string;
  student?: StudentProfile;
  supervisor?: SupervisorProfile;
}

// تبويب الحسابات: البحث والإضافة والتعديل والتعطيل والحذف للطلاب والمشرفين
export function SupportAccountsTab({
  students,
  supervisors,
  circleOptions,
  onAddStudent,
  onAddSupervisor,
  onEditStudent,
  onEditSupervisor,
  onToggleDisable,
  onDeleteAccount,
  onTransferStudent,
}: SupportAccountsTabProps) {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [search, setSearch] = useState('');
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  const rows = useMemo<UnifiedAccountRow[]>(() => {
    const supRows: UnifiedAccountRow[] = supervisors.map((sup) => ({
      role: 'supervisor',
      id: sup.id,
      name: sup.name,
      email: sup.email,
      circle: sup.circle || '',
      disabled: Boolean(sup.disabled),
      lastLoginAt: sup.lastLoginAt,
      subtitle: sup.title,
      supervisor: sup,
    }));

    const stuRows: UnifiedAccountRow[] = students.map((stu) => ({
      role: 'student',
      id: stu.id,
      name: stu.name,
      email: stu.email,
      circle: stu.circle || '',
      disabled: Boolean(stu.disabled),
      lastLoginAt: stu.lastLoginAt,
      student: stu,
    }));

    const combined = [...supRows, ...stuRows];
    const query = search.trim().toLowerCase();

    return combined.filter((row) => {
      if (roleFilter !== 'all' && row.role !== roleFilter) return false;
      if (!query) return true;
      return (
        row.name.toLowerCase().includes(query) ||
        row.email.toLowerCase().includes(query) ||
        row.id.toLowerCase().includes(query) ||
        row.circle.toLowerCase().includes(query)
      );
    });
  }, [students, supervisors, roleFilter, search]);

  // نسخ معرّف المستخدم (UID) إلى الحافظة
  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(uid);
      window.setTimeout(() => setCopiedUid(null), 1800);
    } catch {
      // تجاهل رفض الوصول للحافظة
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-neutral-200/90 overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-neutral-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0D1117]">إدارة الحسابات</h2>
          <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
            {students.length} طالب · {supervisors.length} مشرف · مرتبطون مباشرةً بـ UID
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAddStudent}
            className="min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <UserPlus size={15} />
            <span>إضافة طالب</span>
          </button>
          <button
            type="button"
            onClick={onAddSupervisor}
            className="min-h-[42px] px-4 rounded-xl bg-[#0D1117] hover:bg-[#1e2530] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <UserPlus size={15} />
            <span>إضافة مشرف</span>
          </button>
        </div>
      </div>

      <div className="px-5 sm:px-6 py-3.5 border-b border-neutral-200/80 bg-neutral-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-white border border-neutral-200 rounded-xl p-1 w-fit">
          {(
            [
              { id: 'all', label: `الكل (${students.length + supervisors.length})` },
              { id: 'student', label: `الطلاب (${students.length})` },
              { id: 'supervisor', label: `المشرفون (${supervisors.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRoleFilter(item.id)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                roleFilter === item.id
                  ? 'bg-[#0D1117] text-white'
                  : 'text-neutral-600 hover:text-[#0D1117]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search
            size={15}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو البريد أو UID أو الحلقة..."
            className="w-full min-h-[40px] pr-9 pl-3 rounded-xl border border-neutral-200 bg-white focus:border-[#0D1117] outline-none text-xs"
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-10 text-center text-sm text-neutral-500">
          لا توجد حسابات مطابقة للبحث الحالي.
        </div>
      ) : (
        <div className="divide-y divide-neutral-200/80">
          {rows.map((row) => (
            <div
              key={`${row.role}-${row.id}`}
              className={`p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                row.disabled ? 'bg-red-50/35' : 'hover:bg-neutral-50/70'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm sm:text-base font-bold text-[#0D1117]">
                    {row.name}
                  </span>
                  <span className="text-xs font-semibold text-neutral-500">
                    · {row.role === 'supervisor' ? row.subtitle || 'مشرف' : 'طالب'}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      row.disabled ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    · {row.disabled ? 'معطّل مؤقتًا' : 'نشط'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
                  {row.email && <span dir="ltr">{row.email}</span>}
                  <button
                    type="button"
                    onClick={() => handleCopyUid(row.id)}
                    title="نسخ معرّف UID"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-neutral-600 hover:text-[#0D1117] cursor-pointer"
                  >
                    <span dir="ltr">{row.id}</span>
                    {copiedUid === row.id ? (
                      <Check size={12} className="text-emerald-700" />
                    ) : (
                      <Copy size={12} />
                    )}
                  </button>
                  <span>· آخر دخول: {formatArabicDateTime(row.lastLoginAt)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {row.role === 'student' ? (
                  <select
                    aria-label={`نقل ${row.name} إلى حلقة`}
                    value={row.circle}
                    onChange={(e) => onTransferStudent(row.id, row.name, e.target.value)}
                    className="min-h-[38px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#0D1117] cursor-pointer"
                  >
                    <option value="">بدون حلقة</option>
                    {circleOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    {row.circle && !circleOptions.includes(row.circle) && (
                      <option value={row.circle}>{row.circle}</option>
                    )}
                  </select>
                ) : (
                  <span className="text-xs text-neutral-600 px-2">
                    {row.circle ? `حلقة: ${row.circle}` : 'بدون حلقة محددة'}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() =>
                    row.student
                      ? onEditStudent(row.student)
                      : row.supervisor && onEditSupervisor(row.supervisor)
                  }
                  className="min-h-[38px] px-3 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Edit3 size={14} />
                  <span>تعديل</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleDisable(row.role, row.id, row.name, !row.disabled)}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    row.disabled
                      ? 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900'
                  }`}
                >
                  <Power size={14} />
                  <span>{row.disabled ? 'تفعيل' : 'تعطيل'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteAccount(row.role, row.id, row.name)}
                  className="min-h-[38px] px-3 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>حذف</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

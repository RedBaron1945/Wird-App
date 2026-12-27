/**
 * تبويب إدارة الحسابات (الطلاب والمشرفون) في لوحة الدعم الفني.
 * يتيح الإضافة والتعديل، بينما تُنقل عمليات التعطيل والحذف إلى قائمة ⋮ مع تأكيد وتوثيق.
 */
import { useMemo, useState } from 'react';
import { Check, Copy, Edit3, Power, Search, Trash2, UserPlus } from 'lucide-react';
import { StudentProfile, SupervisorProfile } from '../../types';
import { SupportRowMenu } from './SupportRowMenu';
import { shortenUid, toLatinDigits } from './supportUtils';

interface SupportAccountsTabProps {
  students: StudentProfile[];
  supervisors: SupervisorProfile[];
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
  subtitle?: string;
  student?: StudentProfile;
  supervisor?: SupervisorProfile;
}

// تبويب الحسابات: البحث والإضافة والتعديل والتعطيل والحذف للطلاب والمشرفين
export function SupportAccountsTab({
  students,
  supervisors,
  onAddStudent,
  onAddSupervisor,
  onEditStudent,
  onEditSupervisor,
  onToggleDisable,
  onDeleteAccount,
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
            {toLatinDigits(`${students.length} طالب · ${supervisors.length} مشرف`)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAddStudent}
            className="min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <UserPlus size={15} />
            <span>إضافة طالب</span>
          </button>
          <button
            type="button"
            onClick={onAddSupervisor}
            className="min-h-[42px] px-4 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#0D1117] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <UserPlus size={15} />
            <span>إضافة مشرف</span>
          </button>
        </div>
      </div>

      <div className="px-5 sm:px-6 py-3.5 border-b border-neutral-200/80 bg-neutral-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-white border border-neutral-200 rounded-xl p-1 w-fit">
          {(
            [
              {
                id: 'all',
                label: toLatinDigits(`الكل (${students.length + supervisors.length})`),
              },
              {
                id: 'student',
                label: toLatinDigits(`الطلاب (${students.length})`),
              },
              {
                id: 'supervisor',
                label: toLatinDigits(`المشرفون (${supervisors.length})`),
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRoleFilter(item.id)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                roleFilter === item.id
                  ? 'bg-[#E65300] text-white'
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
            className="w-full min-h-[40px] pr-9 pl-3 rounded-xl border border-neutral-200 bg-white focus:border-[#E65300] outline-none text-xs"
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
              className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                row.disabled ? 'bg-red-50/35' : 'hover:bg-neutral-50/70'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm sm:text-base font-bold text-[#0D1117]">
                    {row.name}
                  </span>
                  {row.role === 'supervisor' && (
                    <span className="text-xs font-semibold text-[#E65300]">
                      · {row.subtitle || 'مشرف'}
                    </span>
                  )}
                  {row.disabled && (
                    <span className="text-xs font-semibold text-red-700">· معطّل مؤقتًا</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
                  <span className="text-neutral-600 font-medium">{row.circle || 'بدون حلقة'}</span>
                  {row.email && (
                    <span dir="ltr" className="text-neutral-500">
                      {row.email}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopyUid(row.id)}
                    title={`نسخ UID الكامل: ${row.id}`}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-neutral-500 hover:text-[#0D1117] transition-colors cursor-pointer"
                  >
                    <span dir="ltr">{shortenUid(row.id)}</span>
                    {copiedUid === row.id ? (
                      <Check size={12} className="text-emerald-700" />
                    ) : (
                      <Copy size={12} />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    row.student
                      ? onEditStudent(row.student)
                      : row.supervisor && onEditSupervisor(row.supervisor)
                  }
                  className="min-h-[36px] px-3 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <Edit3 size={14} />
                  <span>تعديل</span>
                </button>

                <SupportRowMenu
                  ariaLabel={`خيارات حساب ${row.name}`}
                  items={[
                    {
                      id: 'toggle-disable',
                      label: row.disabled ? 'إعادة تفعيل الحساب' : 'تعطيل الحساب',
                      icon: <Power size={14} />,
                      tone: row.disabled ? 'default' : 'warning',
                      onClick: () => onToggleDisable(row.role, row.id, row.name, !row.disabled),
                    },
                    {
                      id: 'delete',
                      label: 'حذف الحساب نهائيًا',
                      icon: <Trash2 size={14} />,
                      tone: 'danger',
                      onClick: () => onDeleteAccount(row.role, row.id, row.name),
                    },
                  ]}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

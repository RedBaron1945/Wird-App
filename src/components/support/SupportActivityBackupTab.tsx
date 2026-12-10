/**
 * تبويب نشاط المستخدمين (آخر دخول مع التاريخ والوقت) وتصدير النسخ الاحتياطية (إكسل وJSON).
 */
import { useMemo, useState } from 'react';
import { Clock, Download, FileJson, FileSpreadsheet, Search } from 'lucide-react';
import { CircleRecord, DailyWirdEntry, StudentProfile, SupervisorProfile } from '../../types';
import { formatArabicDateTime } from '../../utils/wirdFormat';
import { exportBackupAsExcel, exportBackupAsJSON } from '../../utils/exportBackup';

interface SupportActivityBackupTabProps {
  students: StudentProfile[];
  supervisors: SupervisorProfile[];
  circles: CircleRecord[];
  entries: DailyWirdEntry[];
  onFetchAllEntriesForBackup: () => Promise<DailyWirdEntry[]>;
  onExported: (formatLabel: string) => void;
}

// صف في جدول النشاط: المستخدم وآخر دخول وآخر تسجيل
interface ActivityUserRow {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'supervisor';
  roleLabel: string;
  circle: string;
  disabled: boolean;
  lastLoginAt?: string;
  lastWirdAt?: string;
  wirdCount?: number;
}

// تبويب النشاط والنسخ الاحتياطي: متابعة آخر دخول وتصدير البيانات
export function SupportActivityBackupTab({
  students,
  supervisors,
  circles,
  entries,
  onFetchAllEntriesForBackup,
  onExported,
}: SupportActivityBackupTabProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'supervisor'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');
  const [exporting, setExporting] = useState(false);

  const activityRows = useMemo<ActivityUserRow[]>(() => {
    const latestWirdByStudent = new Map<string, { submittedAt: string; count: number }>();
    for (const entry of entries) {
      const prev = latestWirdByStudent.get(entry.studentId);
      const count = (prev?.count ?? 0) + 1;
      const latest =
        !prev || entry.submittedAt > prev.submittedAt ? entry.submittedAt : prev.submittedAt;
      latestWirdByStudent.set(entry.studentId, { submittedAt: latest, count });
    }

    const supRows: ActivityUserRow[] = supervisors.map((sup) => ({
      id: sup.id,
      name: sup.name,
      email: sup.email,
      role: 'supervisor',
      roleLabel: sup.title || 'مشرف',
      circle: sup.circle || '',
      disabled: Boolean(sup.disabled),
      lastLoginAt: sup.lastLoginAt,
    }));

    const stuRows: ActivityUserRow[] = students.map((stu) => {
      const stat = latestWirdByStudent.get(stu.id);
      return {
        id: stu.id,
        name: stu.name,
        email: stu.email,
        role: 'student',
        roleLabel: 'طالب',
        circle: stu.circle || '',
        disabled: Boolean(stu.disabled),
        lastLoginAt: stu.lastLoginAt,
        lastWirdAt: stat?.submittedAt,
        wirdCount: stat?.count ?? 0,
      };
    });

    const query = search.trim().toLowerCase();
    return [...supRows, ...stuRows]
      .filter((row) => {
        if (roleFilter !== 'all' && row.role !== roleFilter) return false;
        if (statusFilter === 'active' && row.disabled) return false;
        if (statusFilter === 'disabled' && !row.disabled) return false;
        if (!query) return true;
        return (
          row.name.toLowerCase().includes(query) ||
          row.email.toLowerCase().includes(query) ||
          row.circle.toLowerCase().includes(query) ||
          row.id.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const ta = a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0;
        const tb = b.lastLoginAt ? new Date(b.lastLoginAt).getTime() : 0;
        return tb - ta;
      });
  }, [students, supervisors, entries, search, roleFilter, statusFilter]);

  // تنزيل نسخة احتياطية بصيغة إكسل
  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const fullEntries = await onFetchAllEntriesForBackup();
      exportBackupAsExcel({
        students,
        supervisors,
        circles,
        entries: fullEntries,
      });
      onExported('ملف إكسل (.xls)');
    } finally {
      setExporting(false);
    }
  };

  // تنزيل نسخة احتياطية بصيغة JSON
  const handleExportJSON = async () => {
    setExporting(true);
    try {
      const fullEntries = await onFetchAllEntriesForBackup();
      exportBackupAsJSON({
        students,
        supervisors,
        circles,
        entries: fullEntries,
      });
      onExported('ملف JSON');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Download size={18} className="text-[#E65300]" />
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              تصدير نسخة احتياطية كاملة
            </h2>
          </div>
          <p className="text-xs text-neutral-500 tabular-nums">
            تشمل: {students.length} طالب · {supervisors.length} مشرف · {circles.length} حلقة · كامل
            سجلات الورد (تُجلب عند التصدير فقط)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportExcel}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <FileSpreadsheet size={16} />
            <span>{exporting ? 'جاري التجهيز...' : 'تصدير نسخة إكسل (.xls)'}</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportJSON}
            className="min-h-[44px] px-4 rounded-xl bg-[#0D1117] hover:bg-[#1e2530] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <FileJson size={16} />
            <span>{exporting ? 'جاري التجهيز...' : 'تصدير نسخة JSON'}</span>
          </button>
        </div>
      </section>

      <section className="bg-white rounded-3xl border border-neutral-200/90 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-neutral-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Clock size={17} className="text-[#E65300]" />
              <h3 className="font-display text-base font-bold text-[#0D1117]">
                مراجعة نشاط المستخدمين وآخر دخول
              </h3>
            </div>
            <p className="text-xs text-neutral-500 mt-0.5">
              مرتّب حسب أحدث تسجيل دخول للموقع بالتاريخ والوقت
            </p>
          </div>

          <div className="relative sm:w-64">
            <Search
              size={15}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالاسم أو الحلقة..."
              className="w-full min-h-[40px] pr-9 pl-3 rounded-xl border border-neutral-200 bg-white focus:border-[#0D1117] outline-none text-xs"
            />
          </div>
        </div>

        <div className="px-5 sm:px-6 py-3 border-b border-neutral-200/80 bg-neutral-50/70 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-white border border-neutral-200 rounded-xl p-1">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'student', label: 'الطلاب' },
                { id: 'supervisor', label: 'المشرفون' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRoleFilter(opt.id)}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  roleFilter === opt.id
                    ? 'bg-[#0D1117] text-white'
                    : 'text-neutral-600 hover:text-[#0D1117]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-white border border-neutral-200 rounded-xl p-1">
            {(
              [
                { id: 'all', label: 'جميع الحالات' },
                { id: 'active', label: 'نشط' },
                { id: 'disabled', label: 'معطّل' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-[#E65300] text-white'
                    : 'text-neutral-600 hover:text-[#0D1117]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {activityRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500">
            لا توجد بيانات نشاط مطابقة للبحث.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-neutral-200/80 text-[11px] font-semibold text-neutral-500 bg-neutral-50/40">
                  <th className="py-3 px-5">المستخدم</th>
                  <th className="py-3 px-3">الحلقة</th>
                  <th className="py-3 px-3">الحالة</th>
                  <th className="py-3 px-3">آخر دخول للموقع</th>
                  <th className="py-3 px-5">آخر تسجيل ورد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/70 text-xs">
                {activityRows.map((row) => (
                  <tr
                    key={`${row.role}-${row.id}`}
                    className="hover:bg-neutral-50/70 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#0D1117] text-sm">{row.name}</div>
                      <div className="text-[11px] text-neutral-500 mt-0.5">
                        {row.roleLabel}
                        {row.email ? ` · ${row.email}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-neutral-700">{row.circle || '—'}</td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`font-semibold ${
                          row.disabled ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {row.disabled ? 'معطّل' : 'نشط'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-medium text-[#0D1117] tabular-nums">
                      {formatArabicDateTime(row.lastLoginAt)}
                    </td>
                    <td className="py-3.5 px-5 text-neutral-600 tabular-nums">
                      {row.role === 'student'
                        ? row.lastWirdAt
                          ? `${formatArabicDateTime(row.lastWirdAt)} (${row.wirdCount} سجل)`
                          : 'لم يسجل وردًا بعد'
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * تبويب النشاط وتصدير البيانات في لوحة الدعم الفني.
 * يعرض «آخر تصدير»، فلاتر منسدلة، عمود وفلتر «لم يسجل منذ N أيام» مرتبًا تنازليًا، ويُخفي «نشط».
 */
import { useMemo, useState } from 'react';
import { Clock, Download, FileJson, FileSpreadsheet, Search } from 'lucide-react';
import { CircleRecord, DailyWirdEntry, StudentProfile, SupervisorProfile } from '../../types';
import { diffDaysISO, getTodayISO } from '../../utils/wirdFormat';
import { exportBackupAsExcel, exportBackupAsJSON } from '../../utils/exportBackup';
import { formatDateTimeLatin, toLatinDigits } from './supportUtils';

const LAST_EXPORT_STORAGE_KEY = 'wird_support_last_export_at';

interface SupportActivityBackupTabProps {
  students: StudentProfile[];
  supervisors: SupervisorProfile[];
  circles: CircleRecord[];
  entries: DailyWirdEntry[];
  onFetchAllEntriesForBackup: () => Promise<DailyWirdEntry[]>;
  onExported: (formatLabel: string) => void;
}

type AbsenceFilter = 'all' | '3' | '7' | '14' | 'never';
type SortMode = 'absence_desc' | 'login_desc';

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
  lastWirdDate?: string;
  daysSinceLastWird: number | null; // null = مشرف، Infinity = طالب لم يسجل أبدًا
}

function formatNotLoggedSince(days: number | null): string {
  if (days === null) return '—';
  if (!Number.isFinite(days)) return 'لم يسجل أبدًا';
  if (days === 0) return 'سجّل اليوم';
  if (days === 1) return 'لم يسجل منذ 1 يوم';
  if (days === 2) return 'لم يسجل منذ يومين';
  if (days <= 10) return toLatinDigits(`لم يسجل منذ ${days} أيام`);
  return toLatinDigits(`لم يسجل منذ ${days} يومًا`);
}

function readLastExportAt(): string | null {
  try {
    return window.localStorage.getItem(LAST_EXPORT_STORAGE_KEY);
  } catch {
    return null;
  }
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
  const [absenceFilter, setAbsenceFilter] = useState<AbsenceFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('absence_desc');
  const [exporting, setExporting] = useState(false);
  const [lastExportAt, setLastExportAt] = useState<string | null>(() => readLastExportAt());

  const todayISO = getTodayISO();

  const activityRows = useMemo<ActivityUserRow[]>(() => {
    const latestWirdDateByStudent = new Map<string, string>();
    for (const entry of entries) {
      const prev = latestWirdDateByStudent.get(entry.studentId);
      if (!prev || entry.date > prev) {
        latestWirdDateByStudent.set(entry.studentId, entry.date);
      }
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
      daysSinceLastWird: null,
    }));

    const stuRows: ActivityUserRow[] = students.map((stu) => {
      const lastDate = latestWirdDateByStudent.get(stu.id);
      const days = lastDate ? diffDaysISO(lastDate, todayISO) : Infinity;
      return {
        id: stu.id,
        name: stu.name,
        email: stu.email,
        role: 'student',
        roleLabel: 'طالب',
        circle: stu.circle || '',
        disabled: Boolean(stu.disabled),
        lastLoginAt: stu.lastLoginAt,
        lastWirdDate: lastDate,
        daysSinceLastWird: days,
      };
    });

    const query = search.trim().toLowerCase();

    return [...stuRows, ...supRows]
      .filter((row) => {
        if (roleFilter !== 'all' && row.role !== roleFilter) return false;
        if (statusFilter === 'active' && row.disabled) return false;
        if (statusFilter === 'disabled' && !row.disabled) return false;

        if (absenceFilter !== 'all') {
          if (row.role !== 'student') return false;
          if (absenceFilter === 'never') {
            if (row.daysSinceLastWird !== Infinity) return false;
          } else {
            const minDays = Number(absenceFilter);
            if (row.daysSinceLastWird === null || row.daysSinceLastWird < minDays) {
              return false;
            }
          }
        }

        if (!query) return true;
        return (
          row.name.toLowerCase().includes(query) ||
          row.email.toLowerCase().includes(query) ||
          row.circle.toLowerCase().includes(query) ||
          row.id.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        if (sortMode === 'absence_desc') {
          const da = a.daysSinceLastWird ?? -1;
          const db = b.daysSinceLastWird ?? -1;
          if (db !== da) return db - da;
        }
        const ta = a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0;
        const tb = b.lastLoginAt ? new Date(b.lastLoginAt).getTime() : 0;
        return tb - ta;
      });
  }, [
    students,
    supervisors,
    entries,
    todayISO,
    search,
    roleFilter,
    statusFilter,
    absenceFilter,
    sortMode,
  ]);

  const recordExportTimestamp = () => {
    const nowISO = new Date().toISOString();
    setLastExportAt(nowISO);
    try {
      window.localStorage.setItem(LAST_EXPORT_STORAGE_KEY, nowISO);
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  };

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
      recordExportTimestamp();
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
      recordExportTimestamp();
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
            <h2 className="font-display text-lg font-bold text-[#0D1117]">تصدير البيانات</h2>
          </div>
          <p className="text-xs text-neutral-500 tabular-nums">
            {toLatinDigits(
              `تشمل ${students.length} طالب · ${supervisors.length} مشرف · ${circles.length} حلقة وكامل سجلات الورد`,
            )}
          </p>
          <p className="text-[11px] font-medium text-neutral-500 tabular-nums">
            آخر تصدير:{' '}
            <span className="text-[#0D1117] font-semibold">
              {lastExportAt ? formatDateTimeLatin(lastExportAt) : 'لم يُصدَّر بعد'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportExcel}
            className="min-h-[42px] px-4 rounded-xl bg-[#E65300] hover:bg-[#CC4900] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
          >
            <FileSpreadsheet size={16} />
            <span>{exporting ? 'جاري التجهيز...' : 'تصدير Excel'}</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportJSON}
            className="min-h-[42px] px-4 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-60 text-[#0D1117] text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
          >
            <FileJson size={16} />
            <span>{exporting ? 'جاري التجهيز...' : 'تصدير JSON'}</span>
          </button>
        </div>
      </section>

      <section className="bg-white rounded-3xl border border-neutral-200/90 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-neutral-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Clock size={17} className="text-[#E65300]" />
              <h3 className="font-display text-base font-bold text-[#0D1117]">
                نشاط المستخدمين وآخر دخول
              </h3>
            </div>
            <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
              {toLatinDigits(`${activityRows.length} مستخدم`)} ·{' '}
              {sortMode === 'absence_desc'
                ? 'مرتّب تنازليًا حسب أطول غياب عن تسجيل الورد'
                : 'مرتّب حسب أحدث تسجيل دخول للموقع'}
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
              className="w-full min-h-[40px] pr-9 pl-3 rounded-xl border border-neutral-200 bg-white focus:border-[#E65300] outline-none text-xs"
            />
          </div>
        </div>

        <div className="px-5 sm:px-6 py-3 border-b border-neutral-200/80 bg-neutral-50/70 flex flex-wrap items-center gap-2.5">
          <select
            aria-label="تصفية حسب الفئة"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | 'student' | 'supervisor')}
            className="min-h-[38px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#E65300] cursor-pointer"
          >
            <option value="all">جميع الفئات</option>
            <option value="student">الطلاب فقط</option>
            <option value="supervisor">المشرفون فقط</option>
          </select>

          <select
            aria-label="تصفية حسب الحالة"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'disabled')}
            className="min-h-[38px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#E65300] cursor-pointer"
          >
            <option value="all">جميع الحالات</option>
            <option value="active">نشط</option>
            <option value="disabled">معطّل</option>
          </select>

          <select
            aria-label="تصفية حسب مدة عدم التسجيل"
            value={absenceFilter}
            onChange={(e) => setAbsenceFilter(e.target.value as AbsenceFilter)}
            className="min-h-[38px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#E65300] cursor-pointer tabular-nums"
          >
            <option value="all">مدة الانقطاع: الكل</option>
            <option value="3">لم يسجل منذ 3+ أيام</option>
            <option value="7">لم يسجل منذ 7+ أيام</option>
            <option value="14">لم يسجل منذ 14+ يومًا</option>
            <option value="never">لم يسجل أبدًا</option>
          </select>

          <select
            aria-label="ترتيب القائمة"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="min-h-[38px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#0D1117] outline-none focus:border-[#E65300] cursor-pointer mr-auto"
          >
            <option value="absence_desc">الترتيب: لم يسجل منذ (تنازلي)</option>
            <option value="login_desc">الترتيب: الأحدث دخولًا</option>
          </select>
        </div>

        {activityRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500">
            لا توجد بيانات نشاط مطابقة للتصفية الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-neutral-200/80 text-[11px] font-semibold text-neutral-500 bg-neutral-50/40">
                  <th className="py-3 px-5">المستخدم</th>
                  <th className="py-3 px-3">الحلقة</th>
                  <th className="py-3 px-3">آخر دخول للموقع</th>
                  <th className="py-3 px-5">لم يسجل منذ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/70 text-xs">
                {activityRows.map((row) => {
                  const isLongAbsence =
                    row.daysSinceLastWird !== null && row.daysSinceLastWird >= 7;
                  return (
                    <tr
                      key={`${row.role}-${row.id}`}
                      className={`transition-colors ${
                        row.disabled ? 'bg-red-50/30' : 'hover:bg-neutral-50/70'
                      }`}
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#0D1117] text-sm">{row.name}</span>
                          {row.role === 'supervisor' && (
                            <span className="text-[11px] font-semibold text-[#E65300]">
                              · {row.roleLabel}
                            </span>
                          )}
                          {row.disabled && (
                            <span className="text-[11px] font-semibold text-red-700">· معطّل</span>
                          )}
                        </div>
                        {row.email && (
                          <div dir="ltr" className="text-[11px] text-neutral-500 mt-0.5 text-right">
                            {row.email}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-neutral-700">{row.circle || '—'}</td>
                      <td className="py-3.5 px-3 font-medium text-[#0D1117] tabular-nums">
                        {formatDateTimeLatin(row.lastLoginAt)}
                      </td>
                      <td className="py-3.5 px-5 tabular-nums">
                        <span
                          className={
                            row.daysSinceLastWird === null
                              ? 'text-neutral-400'
                              : isLongAbsence
                                ? 'font-semibold text-red-700'
                                : row.daysSinceLastWird === 0
                                  ? 'font-semibold text-emerald-700'
                                  : 'font-medium text-neutral-700'
                          }
                        >
                          {formatNotLoggedSince(row.daysSinceLastWird)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

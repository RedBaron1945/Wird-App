/**
 * أنواع ودوال مشتركة بين مكوّنات لوحة المشرف.
 */
import { DailyWirdEntry, StudentProfile, StudentStats } from '../../types';

/** تبويبات لوحة المشرف */
export type SupervisorTab = 'ranking' | 'missing' | 'inquiry' | 'targets';

/** معيار ترتيب الطلاب */
export type SortMetric = 'total' | 'hifz' | 'review' | 'goal';

/** صف طالب في لوحة المشرف: ملفه + إحصاءاته + تسجيله في اليوم المرجعي */
export interface SupervisorStudentRow {
  student: StudentProfile;
  stats: StudentStats;
  selectedDateEntry?: DailyWirdEntry;
}

/** لون شارة المركز: الأول برتقالي، الثاني داكن، الثالث رمادي، والباقي فاتح */
export function getRankBadgeClass(index: number): string {
  if (index === 0) return 'bg-[#E65300] text-white';
  if (index === 1) return 'bg-[#0D1117] text-white';
  if (index === 2) return 'bg-neutral-200 text-[#0D1117]';
  return 'bg-[#F7F8FA] text-neutral-600 border border-neutral-200';
}

/** القيمة التي يُرتَّب بها الطالب حسب المعيار المختار */
export function getSortValue(row: SupervisorStudentRow, metric: SortMetric): number {
  switch (metric) {
    case 'hifz':
      return row.stats.hifzPages;
    case 'review':
      return row.stats.totalReviewPages;
    case 'goal':
      return row.stats.goalCompletionPercent;
    default:
      return row.stats.totalPages;
  }
}

/**
 * ذاكرة داخلية (localStorage) لحفظ آخر هدف استُخدم في كل حلقة،
 * لتعبئة نموذج إضافة طالب جديد تلقائياً دون عرض مفهوم «افتراضي» في الواجهة.
 */
import { DEFAULT_STUDENT_TARGET } from '../data/linkedAccounts';
import { StudentProfile, StudentTarget } from '../types';

const STORAGE_KEY = 'wird_last_circle_targets_v1';
const GLOBAL_KEY = '__global__';

function readMap(): Record<string, StudentTarget> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLastCircleTarget(circle: string | undefined, target: StudentTarget): void {
  try {
    const map = readMap();
    const cleanTarget: StudentTarget = {
      totalHifzPages: Math.max(0, target.totalHifzPages ?? 0),
      dabtPages: Math.max(0, target.dabtPages ?? 0),
      majorReviewPages: Math.max(0, target.majorReviewPages ?? 0),
      minorReviewPages: Math.max(0, target.minorReviewPages ?? 0),
      totalReviewPages:
        Math.round(
          ((target.dabtPages ?? 0) +
            (target.majorReviewPages ?? 0) +
            (target.minorReviewPages ?? 0)) *
            100,
        ) / 100,
    };
    const key = (circle ?? '').trim();
    if (key) {
      map[key] = cleanTarget;
    }
    map[GLOBAL_KEY] = cleanTarget;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // تجاهل أخطاء التخزين المحلي
  }
}

export function getLastCircleTarget(circle?: string): StudentTarget {
  const map = readMap();
  const key = (circle ?? '').trim();
  if (key && map[key]) return { ...map[key] };
  if (map[GLOBAL_KEY]) return { ...map[GLOBAL_KEY] };
  return { ...DEFAULT_STUDENT_TARGET };
}

/**
 * يرجع الهدف المجدول للعرض في تبويب الأهداف (أحدث هدف محفوظ، سواء نافذ الآن أو ابتداءً من الأحد القادم).
 */
export function getStudentDisplayTarget(student: StudentProfile): StudentTarget {
  return student.pendingTarget ?? student.target;
}

/**
 * يرجع الهدف الفعلي ليوم محدد: لا تتأثر الأيام السابقة بأي تعديل هدف مجدول للأحد القادم.
 */
export function getStudentEffectiveTargetForDate(
  student: StudentProfile,
  dateISO: string,
): StudentTarget {
  if (
    student.pendingTarget &&
    student.pendingTargetEffectiveDate &&
    dateISO >= student.pendingTargetEffectiveDate
  ) {
    return student.pendingTarget;
  }
  return student.target;
}

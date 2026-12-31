/**
 * دوال تطبيع نقية لتحويل مستندات Firestore الخام إلى نماذج بيانات موحّدة للتطبيق.
 * تضمن تعبئة القيم الافتراضية الآمنة عند غياب أي حقل في قاعدة البيانات.
 */
import {
  DEFAULT_STUDENT_TARGET,
  LINKED_STUDENTS,
  LINKED_SUPERVISORS,
  TAKWEEN_NASEEM_CIRCLE,
  UNIFIED_TARGET_POLICY_VERSION,
} from '../data/linkedAccounts';
import { getDefaultSubSupervisorForStudent } from '../data/subSupervisors';
import {
  CircleRecord,
  DailyWirdEntry,
  StudentProfile,
  SupervisorProfile,
  WirdCategoryItem,
} from '../types';
import { getTodayISO } from './wirdFormat';

/** يُرجع النص إن لم يكن فارغًا، وإلا undefined (للاستخدام مع ??) */
function pickNonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

/** مستند students خام ← StudentProfile (مع الحسابات المرتبطة كقيم احتياطية) */
export function normalizeStudentDoc(
  id: string,
  data: Record<string, unknown>,
  fallbackEmail = '',
): StudentProfile {
  const linked = LINKED_STUDENTS[id];
  const rawTarget = (data.target ?? {}) as Record<string, unknown>;
  const policyVersion =
    typeof data.targetPolicyVersion === 'string' ? data.targetPolicyVersion : undefined;

  const resolvedName =
    pickNonEmptyString(data.name) ??
    linked?.name ??
    pickNonEmptyString(data.fullName) ??
    (fallbackEmail.split('@')[0] || 'طالب');

  // قراءة حقول سلسلة الالتزام المحفوظة للعرض عند المشرف
  const streakCurrent =
    typeof data.streakCurrent === 'number' && Number.isFinite(data.streakCurrent)
      ? Math.max(0, Math.floor(data.streakCurrent))
      : undefined;
  const streakBest =
    typeof data.streakBest === 'number' && Number.isFinite(data.streakBest)
      ? Math.max(0, Math.floor(data.streakBest))
      : undefined;
  const streakUpdatedAt = pickNonEmptyString(data.streakUpdatedAt);
  const streakFields = {
    ...(streakCurrent !== undefined ? { streakCurrent } : {}),
    ...(streakBest !== undefined ? { streakBest } : {}),
    ...(streakUpdatedAt !== undefined ? { streakUpdatedAt } : {}),
  };

  const resolvedCircle =
    typeof data.circle === 'string' ? data.circle.trim() : (linked?.circle ?? '');

  // قراءة المشرف الفرعي من Firestore إن وُجد (ولو كان نصًا فارغًا لفك الربط صراحةً)، وإلا تطبيق التوزيع الافتراضي لحلقة تكوين النسيم
  const hasExplicitSubSupervisor = typeof data.subSupervisor === 'string';
  const resolvedSubSupervisor = hasExplicitSubSupervisor
    ? (data.subSupervisor as string).trim()
    : resolvedCircle === TAKWEEN_NASEEM_CIRCLE
      ? getDefaultSubSupervisorForStudent(id, resolvedName)
      : undefined;
  const subSupervisorField =
    resolvedSubSupervisor !== undefined ? { subSupervisor: resolvedSubSupervisor } : {};

  // تطبيق الأهداف الموحّدة فورًا للطلاب الذين لم تُحدَّث مستنداتهم بعد لإصدار السياسة الموحّدة
  if (policyVersion !== UNIFIED_TARGET_POLICY_VERSION) {
    return {
      id,
      name: resolvedName,
      email:
        typeof data.email === 'string' ? data.email.trim() : fallbackEmail || linked?.email || '',
      circle: resolvedCircle,
      disabled: Boolean(data.disabled),
      lastLoginAt: pickNonEmptyString(data.lastLoginAt),
      target: { ...DEFAULT_STUDENT_TARGET },
      targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
      ...subSupervisorField,
      ...streakFields,
    };
  }

  const hasExplicitSplit =
    typeof rawTarget.dabtPages === 'number' ||
    typeof rawTarget.majorReviewPages === 'number' ||
    typeof rawTarget.minorReviewPages === 'number';

  const hasLegacyReviewField =
    typeof rawTarget.totalReviewPages === 'number' || typeof data.totalReviewPages === 'number';

  const totalHifzPages =
    typeof rawTarget.totalHifzPages === 'number'
      ? Math.max(0, rawTarget.totalHifzPages)
      : typeof data.totalHifzPages === 'number'
        ? Math.max(0, data.totalHifzPages)
        : DEFAULT_STUDENT_TARGET.totalHifzPages;

  const dabtPages = hasExplicitSplit
    ? Math.max(0, typeof rawTarget.dabtPages === 'number' ? rawTarget.dabtPages : 0)
    : !hasLegacyReviewField
      ? DEFAULT_STUDENT_TARGET.dabtPages
      : undefined;

  const majorReviewPages = hasExplicitSplit
    ? Math.max(0, typeof rawTarget.majorReviewPages === 'number' ? rawTarget.majorReviewPages : 0)
    : !hasLegacyReviewField
      ? DEFAULT_STUDENT_TARGET.majorReviewPages
      : undefined;

  const minorReviewPages = hasExplicitSplit
    ? Math.max(0, typeof rawTarget.minorReviewPages === 'number' ? rawTarget.minorReviewPages : 0)
    : !hasLegacyReviewField
      ? DEFAULT_STUDENT_TARGET.minorReviewPages
      : undefined;

  const totalReviewPages = hasExplicitSplit
    ? (dabtPages ?? 0) + (majorReviewPages ?? 0) + (minorReviewPages ?? 0)
    : typeof rawTarget.totalReviewPages === 'number'
      ? Math.max(0, rawTarget.totalReviewPages)
      : typeof data.totalReviewPages === 'number'
        ? Math.max(0, data.totalReviewPages)
        : DEFAULT_STUDENT_TARGET.totalReviewPages;

  const currentTarget = {
    totalHifzPages,
    ...(dabtPages !== undefined ? { dabtPages } : {}),
    ...(majorReviewPages !== undefined ? { majorReviewPages } : {}),
    ...(minorReviewPages !== undefined ? { minorReviewPages } : {}),
    totalReviewPages,
  };

  const rawPending =
    data.pendingTarget && typeof data.pendingTarget === 'object'
      ? (data.pendingTarget as Record<string, unknown>)
      : null;
  const pendingEffectiveDate = pickNonEmptyString(data.pendingTargetEffectiveDate);

  let pendingTarget: StudentProfile['pendingTarget'];
  let pendingTargetEffectiveDate: string | undefined;

  if (rawPending && pendingEffectiveDate) {
    const pHifz =
      typeof rawPending.totalHifzPages === 'number' ? Math.max(0, rawPending.totalHifzPages) : 0;
    const pDabt = typeof rawPending.dabtPages === 'number' ? Math.max(0, rawPending.dabtPages) : 0;
    const pMajor =
      typeof rawPending.majorReviewPages === 'number'
        ? Math.max(0, rawPending.majorReviewPages)
        : 0;
    const pMinor =
      typeof rawPending.minorReviewPages === 'number'
        ? Math.max(0, rawPending.minorReviewPages)
        : 0;
    const pReview = Math.round((pDabt + pMajor + pMinor) * 100) / 100;
    pendingTarget = {
      totalHifzPages: pHifz,
      dabtPages: pDabt,
      majorReviewPages: pMajor,
      minorReviewPages: pMinor,
      totalReviewPages: pReview,
    };
    pendingTargetEffectiveDate = pendingEffectiveDate;
  }

  const effectiveTarget = pendingTarget ?? currentTarget;

  return {
    id,
    name: resolvedName,
    email:
      typeof data.email === 'string' ? data.email.trim() : fallbackEmail || linked?.email || '',
    circle: resolvedCircle,
    disabled: Boolean(data.disabled),
    lastLoginAt: pickNonEmptyString(data.lastLoginAt),
    target: effectiveTarget,
    targetPolicyVersion: policyVersion,
    ...subSupervisorField,
    ...streakFields,
  };
}

/** مستند supervisors خام ← SupervisorProfile */
export function normalizeSupervisorDoc(
  id: string,
  data: Record<string, unknown>,
  fallbackEmail = '',
): SupervisorProfile {
  const linked = LINKED_SUPERVISORS[id];

  const resolvedName =
    pickNonEmptyString(data.name) ??
    linked?.name ??
    pickNonEmptyString(data.fullName) ??
    (fallbackEmail.split('@')[0] || 'مشرف');

  return {
    id,
    name: resolvedName,
    email:
      typeof data.email === 'string' ? data.email.trim() : fallbackEmail || linked?.email || '',
    title: pickNonEmptyString(data.title) ?? linked?.title ?? 'مشرف الحلقة',
    circle: typeof data.circle === 'string' ? data.circle.trim() : (linked?.circle ?? ''),
    disabled: Boolean(data.disabled),
    lastLoginAt: pickNonEmptyString(data.lastLoginAt),
  };
}

/** مستند circles خام ← CircleRecord */
export function normalizeCircleDoc(id: string, data: Record<string, unknown>): CircleRecord {
  return {
    id,
    name: pickNonEmptyString(data.name) ?? 'حلقة بدون اسم',
    supervisorId: pickNonEmptyString(data.supervisorId) ?? '',
    createdAt: pickNonEmptyString(data.createdAt),
  };
}

/** خانة ورد خام ← WirdCategoryItem (تدعم النطاق الواحد القديم والنطاقات المتعددة) */
function normalizeWirdCategoryItem(raw: unknown): WirdCategoryItem {
  const obj = (raw ?? {}) as Record<string, unknown>;
  const rawRanges = Array.isArray(obj.ranges) ? obj.ranges : undefined;
  const ranges = rawRanges
    ? rawRanges
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
        .filter(
          (r) =>
            typeof r.pages === 'number' &&
            r.pages > 0 &&
            Boolean(r.startVerse) &&
            Boolean(r.endVerse),
        )
        .map((r) => ({
          pages: r.pages as number,
          linesCount: typeof r.linesCount === 'number' ? r.linesCount : undefined,
          startVerse: r.startVerse as NonNullable<WirdCategoryItem['startVerse']>,
          endVerse: r.endVerse as NonNullable<WirdCategoryItem['endVerse']>,
          note: typeof r.note === 'string' && r.note.trim() ? r.note : undefined,
        }))
    : undefined;

  return {
    completed: Boolean(obj.completed),
    pages: typeof obj.pages === 'number' ? obj.pages : 0,
    linesCount: typeof obj.linesCount === 'number' ? obj.linesCount : undefined,
    startVerse: obj.startVerse as WirdCategoryItem['startVerse'],
    endVerse: obj.endVerse as WirdCategoryItem['endVerse'],
    ...(ranges && ranges.length > 0 ? { ranges } : {}),
    note: typeof obj.note === 'string' && obj.note.trim() ? obj.note : undefined,
  };
}

/** مستند wird_entries خام ← DailyWirdEntry */
export function normalizeWirdEntryDoc(id: string, data: Record<string, unknown>): DailyWirdEntry {
  return {
    id,
    studentId: typeof data.studentId === 'string' ? data.studentId : '',
    date: typeof data.date === 'string' ? data.date : getTodayISO(),
    hifz: normalizeWirdCategoryItem(data.hifz),
    dabt: normalizeWirdCategoryItem(data.dabt),
    majorReview: normalizeWirdCategoryItem(data.majorReview),
    minorReview: normalizeWirdCategoryItem(data.minorReview),
    submittedAt: typeof data.submittedAt === 'string' ? data.submittedAt : new Date().toISOString(),
  };
}

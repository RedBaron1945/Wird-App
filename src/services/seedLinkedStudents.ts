/**
 * مزامنة وتهيئة الحسابات المرتبطة لمرة واحدة في Firestore بدفعة واحدة (Batch)
 * دون إعادة إنشاء أي طالب حذفه الدعم الفني لاحقًا.
 */
import { doc, getDoc, writeBatch } from 'firebase/firestore';
import {
  BASAIR_CIRCLE,
  BASAIR_STUDENTS,
  BASAIR_SUPERVISOR_UID,
  DEFAULT_STUDENT_TARGET,
  LINKED_SUPERVISORS,
  SUPERVISOR_UID,
  TAKWEEN_NASEEM_CIRCLE,
  TAKWEEN_STUDENTS,
  UNIFIED_TARGET_POLICY_VERSION,
} from '../data/linkedAccounts';
import { db } from '../firebase';
import { CircleRecord, StudentProfile, SupervisorProfile } from '../types';

// الطلاب الذين حدّثنا أهدافهم في هذه الجلسة (لتجنب التكرار)
const migratedTargetStudentIds = new Set<string>();
let basairSupervisorSeedAttempted = false;

// علامة في Firestore وأخرى محلية تدلّان على أن الإضافة الأولية تمت، فلا تتكرر
export const SEED_DOC_ID = 'linked_students_seed_takween_v1';
const LOCAL_SEED_KEY = 'wird_linked_students_seed_takween_v1';

export const BASAIR_SEED_DOC_ID = 'linked_students_seed_basair_v1';
const LOCAL_BASAIR_SEED_KEY = 'wird_linked_students_seed_basair_v1';

export function markLinkedStudentsSeedDoneLocal(): void {
  try {
    window.localStorage.setItem(LOCAL_SEED_KEY, 'done');
  } catch {
    // تجاهل تعذّر الوصول إلى localStorage
  }
}

export function markBasairSeedDoneLocal(): void {
  try {
    window.localStorage.setItem(LOCAL_BASAIR_SEED_KEY, 'done');
  } catch {
    // تجاهل تعذّر الوصول إلى localStorage
  }
}

/**
 * يضيف الطلاب المرتبطين الناقصين إلى Firestore مرة واحدة فقط (للدعم الفني أو المشرف).
 * يرجع قائمة الطلاب الذين أُضيفوا حديثًا.
 */
export async function seedMissingLinkedStudentsOnce(options: {
  role: 'support' | 'supervisor';
  existingStudentIds: Set<string>;
  existingCircles?: CircleRecord[];
}): Promise<StudentProfile[]> {
  const { role, existingStudentIds, existingCircles } = options;

  // لا يعيد المشرف أو الدعم إنشاء طلاب حُذفوا مسبقًا طالما القاعدة تحتوي على طلاب بالفعل
  if (role !== 'support') {
    return [];
  }

  if (existingStudentIds.size > 0) {
    markLinkedStudentsSeedDoneLocal();
    return [];
  }

  try {
    if (window.localStorage.getItem(LOCAL_SEED_KEY) === 'done') {
      return [];
    }
  } catch {
    // تجاهل تعذّر الوصول إلى localStorage
  }

  // التحقق من مستند التهيئة في Firestore لمرة واحدة حتى لا نعيد طلابًا حذفهم الدعم لاحقًا
  try {
    const seedSnap = await getDoc(doc(db, 'settings', SEED_DOC_ID));
    if (seedSnap.exists()) {
      markLinkedStudentsSeedDoneLocal();
      return [];
    }
  } catch {
    // إذا تعذر التحقق من مستند التهيئة لا نغامر بإعادة إنشاء طلاب محذوفين
    return [];
  }

  const missingStudents = Object.values(TAKWEEN_STUDENTS).filter(
    (student) => !existingStudentIds.has(student.id),
  );
  const needsCircle =
    Array.isArray(existingCircles) &&
    !existingCircles.some((c) => c.name.trim() === TAKWEEN_NASEEM_CIRCLE);

  if (missingStudents.length === 0 && !needsCircle) {
    return [];
  }

  try {
    const batch = writeBatch(db);
    for (const student of missingStudents) {
      batch.set(
        doc(db, 'students', student.id),
        {
          id: student.id,
          name: student.name,
          email: student.email,
          circle: student.circle,
          target: student.target,
          targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
          role: 'student',
        },
        { merge: true },
      );
    }

    if (needsCircle) {
      batch.set(
        doc(db, 'circles', 'takween-al-naseem'),
        {
          id: 'takween-al-naseem',
          name: TAKWEEN_NASEEM_CIRCLE,
          supervisorId: SUPERVISOR_UID,
          createdAt: new Date().toISOString(),
        },
        { merge: true },
      );
    }

    batch.set(doc(db, 'settings', SEED_DOC_ID), {
      seededAt: new Date().toISOString(),
      circle: TAKWEEN_NASEEM_CIRCLE,
      count: Object.keys(TAKWEEN_STUDENTS).length,
    });

    await batch.commit();
    markLinkedStudentsSeedDoneLocal();

    return missingStudents;
  } catch {
    return [];
  }
}

export interface BasairSeedResult {
  students: StudentProfile[];
  supervisor: SupervisorProfile | null;
  circle: CircleRecord | null;
}

/**
 * تهيئة حلقة «بصائر» ومشرفها وطلابها العشرين لمرة واحدة في Firestore بدفعة واحدة،
 * مع مستند قفل مستقل حتى لا تُعاد أي حسابات يحذفها الدعم الفني لاحقًا.
 */
export async function seedBasairCircleOnce(options: {
  role: 'support' | 'supervisor';
  existingStudentIds: Set<string>;
  existingSupervisorIds: Set<string>;
  existingCircles: CircleRecord[];
}): Promise<BasairSeedResult> {
  const empty: BasairSeedResult = { students: [], supervisor: null, circle: null };
  const { role, existingStudentIds, existingSupervisorIds, existingCircles } = options;

  if (role !== 'support') {
    return empty;
  }

  try {
    if (window.localStorage.getItem(LOCAL_BASAIR_SEED_KEY) === 'done') {
      return empty;
    }
  } catch {
    // تجاهل تعذّر الوصول إلى localStorage
  }

  try {
    const seedSnap = await getDoc(doc(db, 'settings', BASAIR_SEED_DOC_ID));
    if (seedSnap.exists()) {
      markBasairSeedDoneLocal();
      return empty;
    }
  } catch {
    return empty;
  }

  const missingStudents = Object.values(BASAIR_STUDENTS).filter(
    (student) => !existingStudentIds.has(student.id),
  );
  const basairSupervisor = LINKED_SUPERVISORS[BASAIR_SUPERVISOR_UID];
  const needsSupervisor = !existingSupervisorIds.has(BASAIR_SUPERVISOR_UID);
  const needsCircle = !existingCircles.some((c) => c.name.trim() === BASAIR_CIRCLE);
  const nowISO = new Date().toISOString();

  try {
    const batch = writeBatch(db);

    for (const student of missingStudents) {
      batch.set(
        doc(db, 'students', student.id),
        {
          id: student.id,
          name: student.name,
          email: student.email,
          circle: student.circle,
          target: student.target,
          targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
          role: 'student',
        },
        { merge: true },
      );
      batch.set(
        doc(db, 'users', student.id),
        {
          id: student.id,
          name: student.name,
          email: student.email,
          circle: student.circle,
          role: 'student',
        },
        { merge: true },
      );
    }

    if (needsSupervisor) {
      const supPayload = {
        id: BASAIR_SUPERVISOR_UID,
        name: basairSupervisor.name,
        email: basairSupervisor.email,
        title: basairSupervisor.title,
        circle: BASAIR_CIRCLE,
        role: 'supervisor',
      };
      batch.set(doc(db, 'supervisors', BASAIR_SUPERVISOR_UID), supPayload, {
        merge: true,
      });
      batch.set(doc(db, 'users', BASAIR_SUPERVISOR_UID), supPayload, {
        merge: true,
      });
    }

    const createdCircle: CircleRecord = {
      id: 'basair',
      name: BASAIR_CIRCLE,
      supervisorId: BASAIR_SUPERVISOR_UID,
      createdAt: nowISO,
    };
    if (needsCircle) {
      batch.set(doc(db, 'circles', 'basair'), createdCircle, { merge: true });
    }

    batch.set(doc(db, 'settings', BASAIR_SEED_DOC_ID), {
      seededAt: nowISO,
      circle: BASAIR_CIRCLE,
      supervisorId: BASAIR_SUPERVISOR_UID,
      count: Object.keys(BASAIR_STUDENTS).length,
    });

    await batch.commit();
    markBasairSeedDoneLocal();

    return {
      students: missingStudents,
      supervisor: needsSupervisor ? { ...basairSupervisor } : null,
      circle: needsCircle ? createdCircle : null,
    };
  } catch {
    return empty;
  }
}

/**
 * في حال تسجيل دخول مشرف حلقة «بصائر» قبل فتح لوحة الدعم الفني، ننشئ مستندات طلاب الحلقة الناقصين
 * في مجموعة students فقط ما دام مستند القفل settings/linked_students_seed_basair_v1 غير موجود بعد.
 */
export async function seedBasairStudentsForSupervisorIfUnseeded(
  existingStudentIds: Set<string>,
): Promise<void> {
  if (basairSupervisorSeedAttempted) return;
  basairSupervisorSeedAttempted = true;

  try {
    const seedSnap = await getDoc(doc(db, 'settings', BASAIR_SEED_DOC_ID));
    if (seedSnap.exists()) {
      return;
    }

    const missingStudents = Object.values(BASAIR_STUDENTS).filter(
      (student) => !existingStudentIds.has(student.id),
    );
    if (missingStudents.length === 0) return;

    const batch = writeBatch(db);
    for (const student of missingStudents) {
      batch.set(
        doc(db, 'students', student.id),
        {
          id: student.id,
          name: student.name,
          email: student.email,
          circle: student.circle,
          target: student.target,
          targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
          role: 'student',
        },
        { merge: true },
      );
    }
    await batch.commit();
  } catch {
    basairSupervisorSeedAttempted = false;
  }
}

/**
 * توحيد أهداف جميع الطلاب الحاليين في Firestore لمرة واحدة فقط (1 حفظ، 20 كبرى، 15 صغرى، 0 ضبط)
 * عبر حقل الإصدار targetPolicyVersion، بحيث تُحفظ أي تعديلات فردية لاحقة من المشرف أو الدعم دون استبدالها.
 */
export async function migrateStudentTargetsIfNeeded(
  docs: { id: string; rawData: Record<string, unknown> }[],
): Promise<void> {
  const pending = docs.filter(
    ({ id, rawData }) =>
      Boolean(id) &&
      !migratedTargetStudentIds.has(id) &&
      rawData.targetPolicyVersion !== UNIFIED_TARGET_POLICY_VERSION,
  );

  if (pending.length === 0) return;

  for (const item of pending) {
    migratedTargetStudentIds.add(item.id);
  }

  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < pending.length; i += CHUNK_SIZE) {
      const chunk = pending.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.set(
          doc(db, 'students', item.id),
          {
            target: { ...DEFAULT_STUDENT_TARGET },
            targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
          },
          { merge: true },
        );
      }
      await batch.commit();
    }
  } catch {
    for (const item of pending) {
      migratedTargetStudentIds.delete(item.id);
    }
  }
}

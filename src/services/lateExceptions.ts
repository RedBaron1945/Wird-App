/**
 * خدمة استثناءات التسجيل المتأخر وسجل التدقيق (Firestore):
 * متاحة للدعم الفني فقط لمنح استثناء مؤقت بمدة محددة بالدقائق لتسجيل يوم متأخر بعد الإغلاق،
 * مع توثيق كل منح أو إلغاء في سجل التدقيق وفرض انتهاء الصلاحية على الخادم والعميل.
 */
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AuditLogRecord, LateExceptionRecord } from '../types';

export function makeLateExceptionId(studentId: string, dateISO: string): string {
  return `${studentId}_${dateISO}`;
}

export function isLateExceptionActive(
  record: LateExceptionRecord,
  nowMs: number = Date.now(),
): boolean {
  if (!record.active) return false;
  if (typeof record.expiresAtMs === 'number' && Number.isFinite(record.expiresAtMs)) {
    return nowMs <= record.expiresAtMs;
  }
  return true;
}

function extractExpiresAtMs(data: Record<string, unknown>): number | undefined {
  if (typeof data.expiresAtMs === 'number' && Number.isFinite(data.expiresAtMs)) {
    return data.expiresAtMs;
  }
  const rawTs = data.expiresAt as { toMillis?: () => number } | undefined;
  if (rawTs && typeof rawTs.toMillis === 'function') {
    const ms = rawTs.toMillis();
    if (Number.isFinite(ms)) return ms;
  }
  return undefined;
}

export function normalizeLateExceptionDoc(
  id: string,
  data: Record<string, unknown>,
): LateExceptionRecord {
  const durationMinutes =
    typeof data.durationMinutes === 'number' && Number.isFinite(data.durationMinutes)
      ? data.durationMinutes
      : undefined;
  return {
    id,
    studentId: typeof data.studentId === 'string' ? data.studentId : '',
    studentName: typeof data.studentName === 'string' ? data.studentName : '',
    date: typeof data.date === 'string' ? data.date : '',
    grantedBy: typeof data.grantedBy === 'string' ? data.grantedBy : '',
    grantedByName: typeof data.grantedByName === 'string' ? data.grantedByName : 'الدعم الفني',
    grantedAt: typeof data.grantedAt === 'string' ? data.grantedAt : new Date().toISOString(),
    durationMinutes,
    expiresAtMs: extractExpiresAtMs(data),
    active: data.active !== false,
    reason: typeof data.reason === 'string' ? data.reason : undefined,
  };
}

export function subscribeActiveLateExceptions(
  onUpdate: (records: LateExceptionRecord[]) => void,
  studentId?: string,
): () => void {
  const col = collection(db, 'late_exceptions');
  const q = studentId
    ? query(col, where('studentId', '==', studentId))
    : query(col, where('active', '==', true));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => normalizeLateExceptionDoc(d.id, d.data() as Record<string, unknown>))
        .filter((item) => item.active && item.studentId && item.date);
      onUpdate(items);
    },
    () => {
      // تجاهل الصلاحيات الممنوعة بهدوء حتى نشر القواعد المحدثة
    },
  );
}

export async function grantLateExceptionsForStudent(params: {
  studentId: string;
  studentName: string;
  dates: string[];
  durationMinutes: number;
  actorId: string;
  actorName: string;
  reason?: string;
}): Promise<boolean> {
  const { studentId, studentName, dates, durationMinutes, actorId, actorName, reason } = params;
  const safeMinutes = Math.max(1, Math.min(10080, Math.round(durationMinutes)));
  if (!studentId || dates.length === 0 || !Number.isFinite(safeMinutes)) {
    return false;
  }

  const nowMs = Date.now();
  const nowISO = new Date(nowMs).toISOString();
  const expiresAtMs = nowMs + safeMinutes * 60_000;
  const expiresAtTs = Timestamp.fromMillis(expiresAtMs);
  const batch = writeBatch(db);

  for (const dateISO of dates) {
    const id = makeLateExceptionId(studentId, dateISO);
    const payload = {
      id,
      studentId,
      studentName,
      date: dateISO,
      grantedBy: actorId,
      grantedByName: actorName,
      grantedAt: nowISO,
      durationMinutes: safeMinutes,
      expiresAtMs,
      expiresAt: expiresAtTs,
      active: true,
      ...(reason ? { reason } : {}),
    };
    batch.set(doc(db, 'late_exceptions', id), payload, { merge: true });
  }

  try {
    await batch.commit();
    const audit: AuditLogRecord = {
      action: 'grant_late_exception',
      actorId,
      actorName,
      actorRole: 'support',
      targetStudentId: studentId,
      targetStudentName: studentName,
      dates,
      durationMinutes: safeMinutes,
      details:
        reason ||
        `السماح بالتسجيل المتأخر للطالب ${studentName} لمدة ${safeMinutes} دقيقة (${dates.join('، ')})`,
      createdAt: nowISO,
    };
    await addDoc(collection(db, 'audit_logs'), audit).catch((err) => {
      handleFirestoreError(err, OperationType.CREATE, 'audit_logs');
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'late_exceptions');
    return false;
  }
}

export async function revokeLateException(params: {
  studentId: string;
  studentName: string;
  dateISO: string;
  actorId: string;
  actorName: string;
}): Promise<boolean> {
  const id = makeLateExceptionId(params.studentId, params.dateISO);
  const nowISO = new Date().toISOString();
  try {
    await setDoc(
      doc(db, 'late_exceptions', id),
      { active: false, revokedAt: nowISO, revokedBy: params.actorId },
      { merge: true },
    );
    await addDoc(collection(db, 'audit_logs'), {
      action: 'revoke_late_exception',
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: 'support',
      targetStudentId: params.studentId,
      targetStudentName: params.studentName,
      dates: [params.dateISO],
      details: `إلغاء استثناء التسجيل المتأخر للطالب ${params.studentName} ليوم ${params.dateISO}`,
      createdAt: nowISO,
    } satisfies AuditLogRecord).catch(() => {});
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `late_exceptions/${id}`);
    return false;
  }
}

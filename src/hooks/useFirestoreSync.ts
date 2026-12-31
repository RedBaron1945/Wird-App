/**
 * هوك المزامنة الاقتصادية مع Firestore: يحمّل فقط نافذة الأيام المطلوبة حاليًا
 * ويجلب السجلات الأقدم عند الطلب بعمليات قراءة لمرة واحدة (getDocs) دون فهارس مركّبة.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteField,
  doc,
  documentId,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { BASAIR_SUPERVISOR_UID, UNIFIED_TARGET_POLICY_VERSION } from '../data/linkedAccounts';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  cleanupEmptyWirdEntryDoc,
  cleanupLegacyStudentDoc,
  sanitizeWirdEntryForFirestore,
} from '../services/firestoreCleanup';
import {
  migrateStudentTargetsIfNeeded,
  seedBasairStudentsForSupervisorIfUnseeded,
} from '../services/seedLinkedStudents';
import {
  addPendingEntryId,
  loadCachedEntries,
  loadCachedStudents,
  loadPendingEntryIds,
  removePendingEntryId,
  saveCachedEntries,
  saveCachedStudents,
  savePendingEntryIds,
} from '../services/localCache';
import {
  AuthUser,
  DailyWirdEntry,
  LateExceptionRecord,
  StudentProfile,
  StudentTarget,
  SupervisorProfile,
  WeeklyDeadlineSettings,
} from '../types';
import { subscribeActiveLateExceptions } from '../services/lateExceptions';
import { DEFAULT_WEEKLY_DEADLINE, normalizeWeeklyDeadlineSettings } from '../utils/wirdDeadline';
import { formatDateISO, getRelativeDateISO, parseISODate } from '../utils/wirdFormat';
import {
  normalizeStudentDoc,
  normalizeSupervisorDoc,
  normalizeWirdEntryDoc,
} from '../utils/wirdNormalizers';
import { getEntryTotalPages } from '../utils/wirdStats';
import { ensureLinkedAccountsInFirestore } from './useAuthSession';

// بيانات الورد التي يرسلها نموذج التسجيل (بدون المعرّف والتاريخ لأنهما يُحسبان تلقائيًا)
export type WirdEntryPayload = Omit<DailyWirdEntry, 'id' | 'studentId' | 'date' | 'submittedAt'>;

// عدد الأيام التي نحمّلها أول مرة (الطالب 30 يومًا، المشرف 14 يومًا)، ثم نزيد 30 يومًا عند «تحميل المزيد»
const STUDENT_INITIAL_WINDOW_DAYS = 30;
const SUPERVISOR_INITIAL_WINDOW_DAYS = 14;
const LOAD_MORE_STEP_DAYS = 30;

// هل الخطأ سببه رفض قواعد الأمان في Firestore؟
function isPermissionBlockedError(error: unknown): boolean {
  return error instanceof Error && error.message.includes('Missing or insufficient permissions');
}

// يدمج سجلات السحابة ضمن النطاق الزمني المحدد دون مسح السجلات الأقدم المحمّلة عند الطلب
function mergeSyncedEntries(
  previousEntries: DailyWirdEntry[],
  remoteEntries: DailyWirdEntry[],
  windowSinceDateISO: string,
  ownStudentId?: string,
): DailyWirdEntry[] {
  const pendingSet = new Set(loadPendingEntryIds());
  const merged = new Map<string, DailyWirdEntry>();

  for (const item of previousEntries) {
    const keepOtherStudent = ownStudentId && item.studentId !== ownStudentId;
    const keepPending = pendingSet.has(item.id);
    const keepOlderLoaded = item.date < windowSinceDateISO;
    if ((keepOtherStudent || keepPending || keepOlderLoaded) && getEntryTotalPages(item) > 0) {
      merged.set(item.id, item);
    }
  }

  for (const remote of remoteEntries) {
    if (getEntryTotalPages(remote) > 0) {
      merged.set(remote.id, remote);
    } else {
      merged.delete(remote.id);
    }
  }

  return Array.from(merged.values()).sort((a, b) => b.date.localeCompare(a.date));
}

// يضيف السجلات الأقدم (من زر «تحميل المزيد») إلى السجلات الحالية دون تكرار
function mergeOlderEntries(
  previousEntries: DailyWirdEntry[],
  olderEntries: DailyWirdEntry[],
): DailyWirdEntry[] {
  const merged = new Map<string, DailyWirdEntry>();
  for (const item of previousEntries) {
    if (getEntryTotalPages(item) > 0) merged.set(item.id, item);
  }
  for (const item of olderEntries) {
    if (getEntryTotalPages(item) > 0) merged.set(item.id, item);
  }
  return Array.from(merged.values()).sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * يرفع السجلات التي حُفظت محليًا أثناء انقطاع الإنترنت إلى Firestore.
 * يرجع قائمة السجلات التي ما زالت معلّقة (فشل رفعها أو لا تخص هذا الطالب).
 */
async function flushPendingEntriesToFirestore(
  userRole: AuthUser['role'],
  userId: string,
): Promise<string[]> {
  const pendingIds = loadPendingEntryIds();
  if (pendingIds.length === 0) return [];

  const cached = loadCachedEntries();
  const remaining: string[] = [];

  for (const entryId of pendingIds) {
    const entry = cached.find((e) => e.id === entryId);
    if (!entry) continue;
    if (userRole === 'student' && entry.studentId !== userId) {
      remaining.push(entryId);
      continue;
    }
    try {
      const cleanEntry = JSON.parse(JSON.stringify(sanitizeWirdEntryForFirestore(entry)));
      await setDoc(doc(db, 'wird_entries', entryId), cleanEntry);
    } catch {
      remaining.push(entryId);
    }
  }

  return remaining;
}

// الدوال التي تستخدمها اشتراكات المزامنة لتحديث حالة الواجهة
interface SyncCallbacks {
  setStudents: React.Dispatch<React.SetStateAction<StudentProfile[]>>;
  setSyncedSupervisor: React.Dispatch<React.SetStateAction<SupervisorProfile | null>>;
  setEntries: React.Dispatch<React.SetStateAction<DailyWirdEntry[]>>;
  clearWarning: () => void;
  onError: (error: Error) => void;
  onEntriesSnapshot: () => void;
}

// مزامنة الطالب: يستمع لمستنده الخاص ولسجلات ورده الأخيرة فقط
function subscribeStudentSync(
  studentId: string,
  email: string,
  sinceDateISO: string,
  { setStudents, setEntries, clearWarning, onError, onEntriesSnapshot }: SyncCallbacks,
) {
  const unsubStudentDoc = onSnapshot(
    doc(db, 'students', studentId),
    (docSnap) => {
      clearWarning();
      if (!docSnap.exists()) {
        setStudents((prev) => prev.filter((student) => student.id !== studentId));
        return;
      }
      const rawData = docSnap.data() as Record<string, unknown>;
      void cleanupLegacyStudentDoc(docSnap.id, rawData);
      void migrateStudentTargetsIfNeeded([{ id: docSnap.id, rawData }]);
      const normalized = normalizeStudentDoc(docSnap.id, rawData, email);
      setStudents([normalized]);
    },
    onError,
  );

  // استعلام اقتصادي يعتمد على الفهرس الأساسي للمعرّف (${studentId}_${date}) لآخر 30 يومًا فقط
  const studentRecentQuery = query(
    collection(db, 'wird_entries'),
    where(documentId(), '>=', `${studentId}_${sinceDateISO}`),
    where(documentId(), '<=', `${studentId}_9999-99-99`),
  );
  const unsubStudentEntries = onSnapshot(
    studentRecentQuery,
    (snapshot) => {
      clearWarning();
      onEntriesSnapshot();
      const remoteEntries = snapshot.docs
        .map((d) => normalizeWirdEntryDoc(d.id, d.data() as Record<string, unknown>))
        .filter((item) => item.studentId === studentId);
      setEntries((prev) => mergeSyncedEntries(prev, remoteEntries, sinceDateISO, studentId));
    },
    onError,
  );

  return () => {
    unsubStudentDoc();
    unsubStudentEntries();
  };
}

// مزامنة المشرف: يحمّل قائمة الطلاب ويستمع لسجلات كل الطلاب في الفترة الأخيرة
function subscribeSupervisorSync(
  supervisorId: string,
  supervisorEmail: string,
  sinceDateISO: string,
  {
    setStudents,
    setSyncedSupervisor,
    setEntries,
    clearWarning,
    onError,
    onEntriesSnapshot,
  }: SyncCallbacks,
) {
  // مزامنة ملف المشرف نفسه لحظيًا حتى ينعكس أي تعديل على حلقته أو اسمه من الدعم الفني فورًا
  const unsubSupervisorDoc = onSnapshot(
    doc(db, 'supervisors', supervisorId),
    (docSnap) => {
      if (!docSnap.exists()) return;
      const rawData = docSnap.data() as Record<string, unknown>;
      setSyncedSupervisor(normalizeSupervisorDoc(docSnap.id, rawData, supervisorEmail));
    },
    () => {
      // تجاهل بهدوء إذا لم يتوفر مستند المشرف
    },
  );

  // مزامنة قائمة الطلاب الحقيقية من Firestore لحظيًا (الاستبدال الكامل يمنع بقاء أي حساب محذوف في الكاش)
  const unsubStudents = onSnapshot(
    collection(db, 'students'),
    (snapshot) => {
      clearWarning();
      void migrateStudentTargetsIfNeeded(
        snapshot.docs.map((d) => ({
          id: d.id,
          rawData: d.data() as Record<string, unknown>,
        })),
      );

      const liveStudents: StudentProfile[] = snapshot.docs.map((d) => {
        const rawData = d.data() as Record<string, unknown>;
        void cleanupLegacyStudentDoc(d.id, rawData);
        return normalizeStudentDoc(
          d.id,
          rawData,
          typeof rawData.email === 'string' ? rawData.email : '',
        );
      });

      if (supervisorId === BASAIR_SUPERVISOR_UID) {
        void seedBasairStudentsForSupervisorIfUnseeded(new Set(liveStudents.map((s) => s.id)));
      }

      setStudents(liveStudents.sort((a, b) => a.name.localeCompare(b.name, 'ar')));
    },
    onError,
  );

  // مزامنة سجلات الورد لآخر 14 يومًا فقط بدل تحميل كامل تاريخ القاعدة
  const recentEntriesQuery = query(
    collection(db, 'wird_entries'),
    where('date', '>=', sinceDateISO),
  );
  const unsubEntries = onSnapshot(
    recentEntriesQuery,
    (snapshot) => {
      clearWarning();
      onEntriesSnapshot();
      const remoteEntries = snapshot.docs.map((d) => {
        const normalized = normalizeWirdEntryDoc(d.id, d.data() as Record<string, unknown>);
        if (getEntryTotalPages(normalized) <= 0) {
          void cleanupEmptyWirdEntryDoc(d.id);
        }
        return normalized;
      });
      setEntries((prev) => mergeSyncedEntries(prev, remoteEntries, sinceDateISO));
    },
    onError,
  );

  return () => {
    unsubSupervisorDoc();
    unsubStudents();
    unsubEntries();
  };
}

// يطرح عددًا من الأيام من تاريخ بصيغة YYYY-MM-DD
function subtractDaysFromISO(dateISO: string, days: number): string {
  const date = parseISODate(dateISO);
  date.setDate(date.getDate() - days);
  return formatDateISO(date);
}

/**
 * هوك المزامنة مع Firestore للطالب والمشرف (الدعم الفني له هوك خاص useSupportAdmin).
 * يعرض البيانات المخزّنة محليًا فورًا، ثم يحدّثها من السحابة، ويحفظ التعديلات في الوضع غير المتصل.
 */
export function useFirestoreSync(currentUser: AuthUser | null) {
  const [students, setStudents] = useState<StudentProfile[]>(loadCachedStudents);
  const [syncedSupervisor, setSyncedSupervisor] = useState<SupervisorProfile | null>(null);
  const [entries, setEntries] = useState<DailyWirdEntry[]>(loadCachedEntries);
  const [deadlineSettings, setDeadlineSettings] =
    useState<WeeklyDeadlineSettings>(DEFAULT_WEEKLY_DEADLINE);
  const [lateExceptions, setLateExceptions] = useState<LateExceptionRecord[]>([]);
  const [firestoreWarning, setFirestoreWarning] = useState<string | null>(null);
  const [syncVersion, setSyncVersion] = useState<number>(0);
  const [loadedSinceDate, setLoadedSinceDate] = useState<string>(() =>
    getRelativeDateISO(STUDENT_INITIAL_WINDOW_DAYS),
  );
  const [loadingOlderEntries, setLoadingOlderEntries] = useState<boolean>(false);
  const [entriesSynced, setEntriesSynced] = useState<boolean>(false);

  // نسخ في refs لاستخدامها داخل الدوال دون إعادة إنشائها
  const loadedSinceRef = useRef<string>(loadedSinceDate);
  const loadingOlderRef = useRef<boolean>(false);

  const retryFirestoreSync = useCallback(() => {
    setFirestoreWarning(null);
    setSyncVersion((v) => v + 1);
  }, []);

  const clearWarning = useCallback(() => {
    setFirestoreWarning(null);
  }, []);

  // حفظ نسخة محلية من الطلاب والسجلات عند كل تغيير (لتظهر فورًا في الزيارة القادمة)
  useEffect(() => {
    saveCachedStudents(students);
  }, [students]);

  useEffect(() => {
    saveCachedEntries(entries);
  }, [entries]);

  // بدء الاشتراك في المزامنة حسب دور المستخدم، وإلغاؤه عند الخروج
  useEffect(() => {
    if (!currentUser) {
      setSyncedSupervisor(null);
      setStudents([]);
      return;
    }
    if (currentUser.role === 'support') {
      setSyncedSupervisor(null);
      return;
    }

    let active = true;
    const { role, profile } = currentUser;
    const initialDays =
      role === 'student' ? STUDENT_INITIAL_WINDOW_DAYS : SUPERVISOR_INITIAL_WINDOW_DAYS;
    const sinceDateISO = getRelativeDateISO(initialDays);
    loadedSinceRef.current = sinceDateISO;
    setLoadedSinceDate(sinceDateISO);
    setEntriesSynced(false);

    void ensureLinkedAccountsInFirestore(profile.id, profile.email);

    // مزامنة إعداد المهلة الأسبوعية مباشرة حتى ينعكس تفعيل أو تعطيل الدعم الفني فورًا
    const unsubDeadline = onSnapshot(
      doc(db, 'settings', 'wird_deadline'),
      (snap) => {
        if (!active) return;
        setDeadlineSettings(
          snap.exists()
            ? normalizeWeeklyDeadlineSettings(snap.data() as Record<string, unknown>)
            : DEFAULT_WEEKLY_DEADLINE,
        );
      },
      () => {
        // تجاهل الصلاحية الممنوعة بهدوء حتى نشر القواعد
      },
    );

    const callbacks: SyncCallbacks = {
      setStudents,
      setSyncedSupervisor,
      setEntries,
      clearWarning,
      onError: (error: Error) => {
        if (isPermissionBlockedError(error)) {
          setFirestoreWarning('FIRESTORE_RULES_BLOCKED');
        }
      },
      onEntriesSnapshot: () => {
        if (active) setEntriesSynced(true);
        void flushPendingEntriesToFirestore(role, profile.id).then((remaining) => {
          if (active) savePendingEntryIds(remaining);
        });
      },
    };

    const unsubExceptions = subscribeActiveLateExceptions(
      (records) => {
        if (active) setLateExceptions(records);
      },
      role === 'student' ? profile.id : undefined,
    );

    const unsubscribe =
      role === 'student'
        ? subscribeStudentSync(profile.id, profile.email, sinceDateISO, callbacks)
        : subscribeSupervisorSync(profile.id, profile.email, sinceDateISO, callbacks);

    return () => {
      active = false;
      unsubDeadline();
      unsubExceptions();
      unsubscribe();
    };
  }, [
    currentUser?.role,
    currentUser?.profile.id,
    currentUser?.profile.email,
    clearWarning,
    syncVersion,
  ]);

  // تحميل سجلات أقدم عند الطلب فقط (بفترة إضافية أو حتى تاريخ معيّن) بقراءة لمرة واحدة
  const loadOlderEntries = useCallback(
    async (targetDateISO?: string): Promise<number> => {
      if (!currentUser || currentUser.role === 'support') return 0;
      if (loadingOlderRef.current) return 0;

      const currentSince = loadedSinceRef.current;
      if (targetDateISO && targetDateISO >= currentSince) return 0;

      const defaultNextSince = subtractDaysFromISO(currentSince, LOAD_MORE_STEP_DAYS);
      const nextSince =
        targetDateISO && targetDateISO < defaultNextSince ? targetDateISO : defaultNextSince;

      loadingOlderRef.current = true;
      setLoadingOlderEntries(true);

      try {
        let snap;
        if (currentUser.role === 'student') {
          const uid = currentUser.profile.id;
          snap = await getDocs(
            query(
              collection(db, 'wird_entries'),
              where(documentId(), '>=', `${uid}_${nextSince}`),
              where(documentId(), '<', `${uid}_${currentSince}`),
            ),
          );
        } else {
          snap = await getDocs(
            query(
              collection(db, 'wird_entries'),
              where('date', '>=', nextSince),
              where('date', '<', currentSince),
            ),
          );
        }

        const fetched = snap.docs
          .map((d) => normalizeWirdEntryDoc(d.id, d.data() as Record<string, unknown>))
          .filter((item) =>
            currentUser.role === 'student' ? item.studentId === currentUser.profile.id : true,
          );

        loadedSinceRef.current = nextSince;
        setLoadedSinceDate(nextSince);
        if (fetched.length > 0) {
          setEntries((prev) => mergeOlderEntries(prev, fetched));
        }
        return fetched.length;
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'wird_entries');
        return 0;
      } finally {
        loadingOlderRef.current = false;
        setLoadingOlderEntries(false);
      }
    },
    [currentUser],
  );

  const submitWirdEntry = useCallback(
    async (studentId: string, date: string, payload: WirdEntryPayload): Promise<boolean> => {
      const entryId = `${studentId}_${date}`;
      const newEntry = sanitizeWirdEntryForFirestore({
        id: entryId,
        studentId,
        date,
        hifz: payload.hifz,
        dabt: payload.dabt,
        majorReview: payload.majorReview,
        minorReview: payload.minorReview,
        submittedAt: new Date().toISOString(),
      });

      const hasAnyCompleted = getEntryTotalPages(newEntry) > 0;
      let previousEntry: DailyWirdEntry | undefined;

      setEntries((prev) => {
        previousEntry = prev.find((item) => item.studentId === studentId && item.date === date);
        const filtered = prev.filter(
          (item) => !(item.studentId === studentId && item.date === date),
        );
        return hasAnyCompleted ? [newEntry, ...filtered] : filtered;
      });

      const cleanEntry = JSON.parse(JSON.stringify(newEntry));
      const path = `wird_entries/${entryId}`;
      try {
        // استبدال المستند كاملًا بدون merge لضمان إزالة بيانات الآيات الملغاة
        await setDoc(doc(db, 'wird_entries', entryId), cleanEntry);
        setFirestoreWarning(null);
        removePendingEntryId(entryId);
        return true;
      } catch (error) {
        if (isPermissionBlockedError(error)) {
          // إعادة الحالة السابقة عند رفض الخادم للكتابة (مثل تجاوز مهلة الأسبوع)
          setEntries((prev) => {
            const filtered = prev.filter(
              (item) => !(item.studentId === studentId && item.date === date),
            );
            return previousEntry ? [previousEntry, ...filtered] : filtered;
          });
          handleFirestoreError(error, OperationType.WRITE, path);
          return false;
        }
        addPendingEntryId(entryId);
        handleFirestoreError(error, OperationType.WRITE, path);
        return true;
      }
    },
    [],
  );

  const updateStudentTarget = useCallback(
    async (
      studentId: string,
      target: StudentTarget,
      options?: { effectiveDate?: string; clearPending?: boolean },
    ) => {
      const effectiveDate = options?.effectiveDate;
      const clearPending = options?.clearPending;

      setStudents((prev) =>
        prev.map((student) => {
          if (student.id !== studentId) return student;
          if (effectiveDate) {
            return {
              ...student,
              pendingTarget: target,
              pendingTargetEffectiveDate: effectiveDate,
              targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
            };
          }
          const nextStudent: StudentProfile = {
            ...student,
            target,
            targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
          };
          if (clearPending) {
            delete nextStudent.pendingTarget;
            delete nextStudent.pendingTargetEffectiveDate;
          }
          return nextStudent;
        }),
      );

      const path = `students/${studentId}`;
      try {
        const docPayload: Record<string, unknown> = {
          currentSurah: deleteField(),
          targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
        };

        if (effectiveDate) {
          docPayload.pendingTarget = target;
          docPayload.pendingTargetEffectiveDate = effectiveDate;
        } else {
          docPayload.target = {
            ...target,
            dailyPagesGoal: deleteField(),
          };
          if (clearPending) {
            docPayload.pendingTarget = deleteField();
            docPayload.pendingTargetEffectiveDate = deleteField();
          }
        }

        await setDoc(doc(db, 'students', studentId), docPayload, { merge: true });
        setFirestoreWarning(null);
      } catch (error) {
        if (isPermissionBlockedError(error)) {
          setFirestoreWarning('FIRESTORE_RULES_BLOCKED');
        }
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [],
  );

  const updateStudentSubSupervisor = useCallback(
    async (studentId: string, subSupervisor: string): Promise<boolean> => {
      const normalized = subSupervisor.trim();

      setStudents((prev) =>
        prev.map((student) =>
          student.id === studentId ? { ...student, subSupervisor: normalized } : student,
        ),
      );

      const path = `students/${studentId}`;
      try {
        await setDoc(
          doc(db, 'students', studentId),
          { subSupervisor: normalized },
          { merge: true },
        );
        setFirestoreWarning(null);
        return true;
      } catch (error) {
        if (isPermissionBlockedError(error)) {
          setFirestoreWarning('FIRESTORE_RULES_BLOCKED');
        }
        handleFirestoreError(error, OperationType.UPDATE, path);
        return false;
      }
    },
    [],
  );

  const updateStudentsSubSupervisorBatch = useCallback(
    async (updates: { studentId: string; subSupervisor: string }[]): Promise<boolean> => {
      if (updates.length === 0) return true;

      const normalizedMap = new Map<string, string>();
      for (const item of updates) {
        normalizedMap.set(item.studentId, item.subSupervisor.trim());
      }

      setStudents((prev) =>
        prev.map((student) => {
          if (!normalizedMap.has(student.id)) return student;
          return {
            ...student,
            subSupervisor: normalizedMap.get(student.id) ?? '',
          };
        }),
      );

      try {
        const entriesToWrite = Array.from(normalizedMap.entries());
        const CHUNK_SIZE = 400;
        for (let i = 0; i < entriesToWrite.length; i += CHUNK_SIZE) {
          const batch = writeBatch(db);
          for (const [studentId, subSupervisor] of entriesToWrite.slice(i, i + CHUNK_SIZE)) {
            batch.set(doc(db, 'students', studentId), { subSupervisor }, { merge: true });
          }
          await batch.commit();
        }
        setFirestoreWarning(null);
        return true;
      } catch (error) {
        if (isPermissionBlockedError(error)) {
          setFirestoreWarning('FIRESTORE_RULES_BLOCKED');
        }
        handleFirestoreError(error, OperationType.UPDATE, 'students');
        return false;
      }
    },
    [],
  );

  return {
    students,
    syncedSupervisor,
    entries,
    deadlineSettings,
    lateExceptions,
    loadedSinceDate,
    loadingOlderEntries,
    entriesSynced,
    loadOlderEntries,
    firestoreWarning,
    clearWarning,
    retryFirestoreSync,
    submitWirdEntry,
    updateStudentTarget,
    updateStudentSubSupervisor,
    updateStudentsSubSupervisorBatch,
  };
}

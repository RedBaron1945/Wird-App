/**
 * هوك إدارة البيانات الاقتصادية لوحدة الدعم الفني مع Firestore.
 * يقرأ الحسابات والحلقات لمرة واحدة عند الفتح، ويحمّل سجلات الورد على دفعات عند الطلب فقط.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  QueryDocumentSnapshot,
  setDoc,
  startAfter,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  LINKED_SUPERVISORS,
  SUPERVISOR_UID,
  SUPPORT_UID,
  TAKWEEN_NASEEM_CIRCLE,
  UNIFIED_TARGET_POLICY_VERSION,
} from '../data/linkedAccounts';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { sanitizeWirdEntryForFirestore } from '../services/firestoreCleanup';
import {
  BASAIR_SEED_DOC_ID,
  markBasairSeedDoneLocal,
  markLinkedStudentsSeedDoneLocal,
  migrateStudentTargetsIfNeeded,
  SEED_DOC_ID,
  seedBasairCircleOnce,
  seedMissingLinkedStudentsOnce,
} from '../services/seedLinkedStudents';
import {
  CircleRecord,
  DailyWirdEntry,
  StudentProfile,
  StudentTarget,
  SupervisorProfile,
} from '../types';
import {
  normalizeCircleDoc,
  normalizeStudentDoc,
  normalizeSupervisorDoc,
  normalizeWirdEntryDoc,
} from '../utils/wirdNormalizers';
import { getEntryTotalPages } from '../utils/wirdStats';
import { WirdEntryPayload } from './useFirestoreSync';

// عدد سجلات الورد التي تُحمَّل في كل دفعة بلوحة الدعم الفني
const SUPPORT_ENTRIES_PAGE_SIZE = 30;
const DEPRECATED_SUPERVISOR_UID = 'x5ic0kd5v4ehCC2kenFMkbN4NgA2';

// بيانات نموذج إضافة/تعديل طالب
export interface SaveStudentInput {
  uid: string;
  name: string;
  email: string;
  circle: string;
  target: StudentTarget;
}

// بيانات نموذج إضافة/تعديل مشرف
export interface SaveSupervisorInput {
  uid: string;
  name: string;
  email: string;
  title: string;
  circle: string;
}

// بيانات نموذج إضافة/تعديل حلقة
export interface SaveCircleInput {
  id?: string;
  previousName?: string;
  name: string;
  supervisorId: string;
  studentIds: string[];
}

// يتحقق أن معرّف Firebase (UID) معقول الطول ولا يحتوي على «/»
function isValidUid(uid: string): boolean {
  const trimmed = uid.trim();
  return trimmed.length >= 3 && trimmed.length <= 128 && !trimmed.includes('/');
}

// ينشئ معرّفًا فريدًا للحلقة من اسمها مع ختم زمني
function createCircleDocId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const stamp = Date.now().toString(36);
  return slug ? `${slug}-${stamp}` : `circle-${stamp}`;
}

/**
 * هوك لوحة الدعم الفني: يحمّل الطلاب والمشرفين والحلقات وسجلات الورد،
 * ويوفر دوال الإضافة والتعديل والتعطيل لكل منها.
 */
export function useSupportAdmin() {
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [supervisors, setSupervisors] = useState<SupervisorProfile[]>([]);
  const [circles, setCircles] = useState<CircleRecord[]>([]);
  const [entries, setEntries] = useState<DailyWirdEntry[]>([]);
  const [entriesLoaded, setEntriesLoaded] = useState(false);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [hasMoreEntries, setHasMoreEntries] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rulesBlocked, setRulesBlocked] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);

  const lastEntryCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);

  const retrySync = useCallback(() => {
    setRulesBlocked(false);
    setEntriesLoaded(false);
    lastEntryCursorRef.current = null;
    setSyncVersion((v) => v + 1);
  }, []);

  // تحميل الحسابات والحلقات لمرة واحدة عند فتح لوحة الدعم بدل اشتراكات مفتوحة مستمرة
  useEffect(() => {
    let active = true;
    setLoading(true);

    void Promise.all([
      getDocs(collection(db, 'students')),
      getDocs(collection(db, 'supervisors')),
      getDocs(collection(db, 'circles')),
    ])
      .then(async ([stuSnap, supSnap, circleSnap]) => {
        if (!active) return;
        setRulesBlocked(false);

        const loadedStudents = stuSnap.docs.map((d) =>
          normalizeStudentDoc(d.id, d.data() as Record<string, unknown>),
        );
        const loadedCircles = circleSnap.docs.map((d) =>
          normalizeCircleDoc(d.id, d.data() as Record<string, unknown>),
        );

        const loadedSupervisors = supSnap.docs.map((d) =>
          normalizeSupervisorDoc(d.id, d.data() as Record<string, unknown>),
        );

        const newlySeeded = await seedMissingLinkedStudentsOnce({
          role: 'support',
          existingStudentIds: new Set(loadedStudents.map((s) => s.id)),
          existingCircles: loadedCircles,
        });
        const mergedStudentsMap = new Map(loadedStudents.map((s) => [s.id, s]));
        for (const seeded of newlySeeded) {
          if (!mergedStudentsMap.has(seeded.id)) {
            mergedStudentsMap.set(seeded.id, seeded);
          }
        }

        const basairSeed = await seedBasairCircleOnce({
          role: 'support',
          existingStudentIds: new Set(mergedStudentsMap.keys()),
          existingSupervisorIds: new Set(loadedSupervisors.map((s) => s.id)),
          existingCircles: loadedCircles,
        });
        for (const seeded of basairSeed.students) {
          if (!mergedStudentsMap.has(seeded.id)) {
            mergedStudentsMap.set(seeded.id, seeded);
          }
        }

        void migrateStudentTargetsIfNeeded(
          stuSnap.docs.map((d) => ({
            id: d.id,
            rawData: d.data() as Record<string, unknown>,
          })),
        );
        if (!active) return;

        const hasOldSupervisor = loadedSupervisors.some((s) => s.id === DEPRECATED_SUPERVISOR_UID);
        const hasNewSupervisor = loadedSupervisors.some((s) => s.id === SUPERVISOR_UID);
        const shouldEnsureNewSupervisor =
          !hasNewSupervisor && (hasOldSupervisor || loadedSupervisors.length === 0);
        const circlesToMigrate = loadedCircles.filter(
          (c) => c.supervisorId === DEPRECATED_SUPERVISOR_UID,
        );

        if (hasOldSupervisor || circlesToMigrate.length > 0 || shouldEnsureNewSupervisor) {
          const cleanupBatch = writeBatch(db);
          if (hasOldSupervisor) {
            cleanupBatch.delete(doc(db, 'supervisors', DEPRECATED_SUPERVISOR_UID));
            cleanupBatch.delete(doc(db, 'users', DEPRECATED_SUPERVISOR_UID));
            cleanupBatch.delete(doc(db, 'push_tokens', DEPRECATED_SUPERVISOR_UID));
          }

          if (shouldEnsureNewSupervisor) {
            const linkedSup = LINKED_SUPERVISORS[SUPERVISOR_UID];
            const supPayload = {
              id: SUPERVISOR_UID,
              name: linkedSup.name,
              email: linkedSup.email,
              title: linkedSup.title,
              circle: linkedSup.circle ?? TAKWEEN_NASEEM_CIRCLE,
              role: 'supervisor',
            };
            cleanupBatch.set(doc(db, 'supervisors', SUPERVISOR_UID), supPayload, { merge: true });
            cleanupBatch.set(doc(db, 'users', SUPERVISOR_UID), supPayload, {
              merge: true,
            });
          }

          for (const circle of circlesToMigrate) {
            cleanupBatch.set(
              doc(db, 'circles', circle.id),
              { supervisorId: SUPERVISOR_UID },
              { merge: true },
            );
          }

          try {
            await cleanupBatch.commit();
          } catch {
            // تجاهل إذا كانت القواعد تمنع التحديث حاليًا
          }
        }

        const mergedCircles = loadedCircles.map((c) =>
          c.supervisorId === DEPRECATED_SUPERVISOR_UID ? { ...c, supervisorId: SUPERVISOR_UID } : c,
        );
        if (
          newlySeeded.length > 0 &&
          !mergedCircles.some((c) => c.name.trim() === TAKWEEN_NASEEM_CIRCLE)
        ) {
          mergedCircles.push({
            id: 'takween-al-naseem',
            name: TAKWEEN_NASEEM_CIRCLE,
            supervisorId: SUPERVISOR_UID,
            createdAt: new Date().toISOString(),
          });
        }
        if (
          basairSeed.circle &&
          !mergedCircles.some((c) => c.name.trim() === basairSeed.circle!.name.trim())
        ) {
          mergedCircles.push(basairSeed.circle);
        }

        const cleanedSupervisors = loadedSupervisors.filter(
          (s) => s.id !== DEPRECATED_SUPERVISOR_UID,
        );
        if (shouldEnsureNewSupervisor) {
          cleanedSupervisors.push({ ...LINKED_SUPERVISORS[SUPERVISOR_UID] });
        }
        if (
          basairSeed.supervisor &&
          !cleanedSupervisors.some((s) => s.id === basairSeed.supervisor!.id)
        ) {
          cleanedSupervisors.push(basairSeed.supervisor);
        }

        setStudents(
          Array.from(mergedStudentsMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'ar')),
        );
        setSupervisors(cleanedSupervisors.sort((a, b) => a.name.localeCompare(b.name, 'ar')));
        setCircles(mergedCircles.sort((a, b) => a.name.localeCompare(b.name, 'ar')));
        setLoading(false);
      })
      .catch((error: Error) => {
        if (!active) return;
        if (error.message.includes('Missing or insufficient permissions')) {
          setRulesBlocked(true);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [syncVersion]);

  // تحميل أحدث 30 سجل ورد فقط عند فتح تبويب الورد أو النشاط
  const loadInitialEntries = useCallback(async () => {
    if (entriesLoaded || loadingEntries) return;
    setLoadingEntries(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'wird_entries'),
          orderBy('date', 'desc'),
          limit(SUPPORT_ENTRIES_PAGE_SIZE),
        ),
      );
      lastEntryCursorRef.current = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
      setHasMoreEntries(snap.docs.length >= SUPPORT_ENTRIES_PAGE_SIZE);
      const list = snap.docs
        .map((d) => normalizeWirdEntryDoc(d.id, d.data() as Record<string, unknown>))
        .filter((item) => getEntryTotalPages(item) > 0)
        .sort((a, b) => b.date.localeCompare(a.date));
      setEntries(list);
      setEntriesLoaded(true);
    } catch (error) {
      if (error instanceof Error && error.message.includes('Missing or insufficient permissions')) {
        setRulesBlocked(true);
      }
      handleFirestoreError(error, OperationType.LIST, 'wird_entries');
    } finally {
      setLoadingEntries(false);
    }
  }, [entriesLoaded, loadingEntries]);

  // تحميل 30 سجلًا إضافيًا عند الضغط على «تحميل المزيد»
  const loadMoreEntries = useCallback(async () => {
    if (!lastEntryCursorRef.current || loadingEntries) return;
    setLoadingEntries(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'wird_entries'),
          orderBy('date', 'desc'),
          startAfter(lastEntryCursorRef.current),
          limit(SUPPORT_ENTRIES_PAGE_SIZE),
        ),
      );
      if (snap.docs.length > 0) {
        lastEntryCursorRef.current = snap.docs[snap.docs.length - 1];
      }
      setHasMoreEntries(snap.docs.length >= SUPPORT_ENTRIES_PAGE_SIZE);

      const extra = snap.docs
        .map((d) => normalizeWirdEntryDoc(d.id, d.data() as Record<string, unknown>))
        .filter((item) => getEntryTotalPages(item) > 0);

      setEntries((prev) => {
        const byId = new Map(prev.map((e) => [e.id, e]));
        for (const item of extra) byId.set(item.id, item);
        return Array.from(byId.values()).sort((a, b) => b.date.localeCompare(a.date));
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'wird_entries');
    } finally {
      setLoadingEntries(false);
    }
  }, [loadingEntries]);

  // استعلام موجّه اقتصادي عند تصفية الدعم الفني لتاريخ أو طالب محدد
  const fetchEntriesForFilter = useCallback(
    async (filter: { studentId?: string; date?: string }) => {
      setLoadingEntries(true);
      try {
        let snap;
        if (filter.date) {
          snap = await getDocs(
            query(collection(db, 'wird_entries'), where('date', '==', filter.date)),
          );
        } else if (filter.studentId && filter.studentId !== 'all') {
          const uid = filter.studentId;
          snap = await getDocs(
            query(
              collection(db, 'wird_entries'),
              where(documentId(), '>=', `${uid}_0000-00-00`),
              where(documentId(), '<=', `${uid}_9999-99-99`),
              limit(SUPPORT_ENTRIES_PAGE_SIZE),
            ),
          );
        } else {
          return;
        }

        const fetched = snap.docs
          .map((d) => normalizeWirdEntryDoc(d.id, d.data() as Record<string, unknown>))
          .filter((item) => getEntryTotalPages(item) > 0);

        if (fetched.length > 0) {
          setEntries((prev) => {
            const byId = new Map(prev.map((e) => [e.id, e]));
            for (const item of fetched) byId.set(item.id, item);
            return Array.from(byId.values()).sort((a, b) => b.date.localeCompare(a.date));
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'wird_entries');
      } finally {
        setLoadingEntries(false);
      }
    },
    [],
  );

  // يُستدعى فقط عند تصدير نسخة احتياطية كاملة (إكسل / JSON)
  const fetchAllEntriesForBackup = useCallback(async (): Promise<DailyWirdEntry[]> => {
    const snap = await getDocs(collection(db, 'wird_entries'));
    return snap.docs
      .map((d) => normalizeWirdEntryDoc(d.id, d.data() as Record<string, unknown>))
      .filter((item) => getEntryTotalPages(item) > 0)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, []);

  // إضافة طالب جديد أو تعديل بياناته (يكتب في students و users)
  const saveStudentAccount = useCallback(async (input: SaveStudentInput) => {
    const uid = input.uid.trim();
    if (!isValidUid(uid)) throw new Error('معرّف UID غير صالح.');

    const cleanName = input.name.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanCircle = input.circle.trim();

    const batch = writeBatch(db);
    batch.set(
      doc(db, 'students', uid),
      {
        id: uid,
        name: cleanName,
        email: cleanEmail,
        circle: cleanCircle,
        role: 'student',
        currentSurah: deleteField(),
        pendingTarget: deleteField(),
        pendingTargetEffectiveDate: deleteField(),
        targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
        target: {
          ...input.target,
          dailyPagesGoal: deleteField(),
        },
      },
      { merge: true },
    );
    batch.set(
      doc(db, 'users', uid),
      {
        id: uid,
        name: cleanName,
        email: cleanEmail,
        circle: cleanCircle,
        role: 'student',
      },
      { merge: true },
    );

    try {
      await batch.commit();
      setStudents((prev) => {
        const existing = prev.find((s) => s.id === uid);
        const updated: StudentProfile = {
          id: uid,
          name: cleanName,
          email: cleanEmail,
          circle: cleanCircle,
          disabled: existing?.disabled,
          lastLoginAt: existing?.lastLoginAt,
          target: input.target,
          targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
        };
        return [...prev.filter((s) => s.id !== uid), updated].sort((a, b) =>
          a.name.localeCompare(b.name, 'ar'),
        );
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `students/${uid}`);
      throw error;
    }
  }, []);

  // إضافة مشرف جديد أو تعديل بياناته
  const saveSupervisorAccount = useCallback(
    async (input: SaveSupervisorInput) => {
      const uid = input.uid.trim();
      if (!isValidUid(uid)) throw new Error('معرّف UID غير صالح.');

      const cleanName = input.name.trim();
      const cleanEmail = input.email.trim().toLowerCase();
      const cleanTitle = input.title.trim() || 'مشرف الحلقة';
      const cleanCircle = input.circle.trim();

      const payload = {
        id: uid,
        name: cleanName,
        email: cleanEmail,
        title: cleanTitle,
        circle: cleanCircle,
        role: 'supervisor',
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'supervisors', uid), payload, { merge: true });
      batch.set(doc(db, 'users', uid), payload, { merge: true });

      const matchedCircle = circles.find((c) => c.name === cleanCircle);
      if (matchedCircle && matchedCircle.supervisorId !== uid) {
        batch.set(doc(db, 'circles', matchedCircle.id), { supervisorId: uid }, { merge: true });
      }

      try {
        await batch.commit();
        setSupervisors((prev) => {
          const existing = prev.find((s) => s.id === uid);
          const updated: SupervisorProfile = {
            id: uid,
            name: cleanName,
            email: cleanEmail,
            title: cleanTitle,
            circle: cleanCircle,
            disabled: existing?.disabled,
            lastLoginAt: existing?.lastLoginAt,
          };
          return [...prev.filter((s) => s.id !== uid), updated].sort((a, b) =>
            a.name.localeCompare(b.name, 'ar'),
          );
        });
        if (matchedCircle) {
          setCircles((prev) =>
            prev.map((c) => (c.id === matchedCircle.id ? { ...c, supervisorId: uid } : c)),
          );
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `supervisors/${uid}`);
        throw error;
      }
    },
    [circles],
  );

  const toggleAccountDisabled = useCallback(
    async (role: 'student' | 'supervisor', uid: string, disabled: boolean) => {
      const cleanUid = uid.trim();
      if (!isValidUid(cleanUid)) throw new Error('معرّف UID غير صالح.');
      if (cleanUid === SUPPORT_UID) {
        throw new Error('لا يمكن تعطيل حساب الدعم الفني.');
      }
      const col = role === 'student' ? 'students' : 'supervisors';
      const batch = writeBatch(db);
      batch.set(doc(db, col, cleanUid), { disabled }, { merge: true });
      batch.set(doc(db, 'users', cleanUid), { disabled }, { merge: true });
      // الحساب المعطَّل لا تصله إشعارات الهاتف؛ وعند إعادة تفعيله يُعاد ربط جهازه تلقائيًا عند دخوله
      if (disabled) {
        batch.set(doc(db, 'push_tokens', cleanUid), { enabled: false }, { merge: true });
      }

      try {
        await batch.commit();
        if (role === 'student') {
          setStudents((prev) => prev.map((s) => (s.id === cleanUid ? { ...s, disabled } : s)));
        } else {
          setSupervisors((prev) => prev.map((s) => (s.id === cleanUid ? { ...s, disabled } : s)));
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `${col}/${cleanUid}`);
        throw error;
      }
    },
    [],
  );

  const deleteAccountPermanently = useCallback(
    async (role: 'student' | 'supervisor', uid: string, deleteEntries: boolean) => {
      const cleanUid = uid.trim();
      if (!isValidUid(cleanUid)) throw new Error('معرّف UID غير صالح.');
      if (cleanUid === SUPPORT_UID) {
        throw new Error('لا يمكن حذف حساب الدعم الفني.');
      }

      const col = role === 'student' ? 'students' : 'supervisors';
      const baseBatch = writeBatch(db);
      baseBatch.delete(doc(db, col, cleanUid));
      baseBatch.delete(doc(db, 'users', cleanUid));
      baseBatch.delete(doc(db, 'push_tokens', cleanUid));
      baseBatch.set(
        doc(db, 'settings', SEED_DOC_ID),
        {
          seededAt: new Date().toISOString(),
          lockedAfterDelete: true,
        },
        { merge: true },
      );
      baseBatch.set(
        doc(db, 'settings', BASAIR_SEED_DOC_ID),
        {
          seededAt: new Date().toISOString(),
          lockedAfterDelete: true,
        },
        { merge: true },
      );

      if (role === 'supervisor') {
        for (const circle of circles) {
          if (circle.supervisorId === cleanUid) {
            baseBatch.set(doc(db, 'circles', circle.id), { supervisorId: '' }, { merge: true });
          }
        }
      }

      try {
        await baseBatch.commit();
        markLinkedStudentsSeedDoneLocal();
        markBasairSeedDoneLocal();

        if (role === 'student' && deleteEntries) {
          // جلب سجلات هذا الطالب فقط عبر الفهرس الأساسي قبل الحذف لضمان الحذف الكامل
          const stuEntriesSnap = await getDocs(
            query(
              collection(db, 'wird_entries'),
              where(documentId(), '>=', `${cleanUid}_0000-00-00`),
              where(documentId(), '<=', `${cleanUid}_9999-99-99`),
            ),
          );
          const docsToDelete = stuEntriesSnap.docs;
          for (let i = 0; i < docsToDelete.length; i += 400) {
            const chunk = docsToDelete.slice(i, i + 400);
            const entryBatch = writeBatch(db);
            for (const d of chunk) {
              entryBatch.delete(doc(db, 'wird_entries', d.id));
            }
            await entryBatch.commit();
          }
          setEntries((prev) => prev.filter((e) => e.studentId !== cleanUid));
        }

        if (role === 'student') {
          setStudents((prev) => prev.filter((s) => s.id !== cleanUid));
        } else {
          setSupervisors((prev) => prev.filter((s) => s.id !== cleanUid));
          setCircles((prev) =>
            prev.map((c) => (c.supervisorId === cleanUid ? { ...c, supervisorId: '' } : c)),
          );
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `${col}/${cleanUid}`);
        throw error;
      }
    },
    [circles],
  );

  // إنشاء حلقة أو تعديلها وربط الطلاب بها
  const saveCircle = useCallback(
    async (input: SaveCircleInput) => {
      const cleanName = input.name.trim();
      if (!cleanName) throw new Error('يرجى إدخال اسم الحلقة.');

      const circleId = input.id || createCircleDocId(cleanName);
      const selectedSet = new Set(input.studentIds);
      const oldName = input.previousName?.trim();
      const createdAt = input.id ? undefined : new Date().toISOString();

      const batch = writeBatch(db);
      batch.set(
        doc(db, 'circles', circleId),
        {
          id: circleId,
          name: cleanName,
          supervisorId: input.supervisorId.trim(),
          ...(createdAt ? { createdAt } : {}),
        },
        { merge: true },
      );

      if (input.supervisorId.trim()) {
        batch.set(
          doc(db, 'supervisors', input.supervisorId.trim()),
          { circle: cleanName },
          { merge: true },
        );
        batch.set(
          doc(db, 'users', input.supervisorId.trim()),
          { circle: cleanName },
          { merge: true },
        );
      }

      for (const student of students) {
        const wasInCircle =
          student.circle === cleanName || (Boolean(oldName) && student.circle === oldName);
        const nowInCircle = selectedSet.has(student.id);

        if (nowInCircle && student.circle !== cleanName) {
          batch.set(doc(db, 'students', student.id), { circle: cleanName }, { merge: true });
          batch.set(doc(db, 'users', student.id), { circle: cleanName }, { merge: true });
        } else if (wasInCircle && !nowInCircle) {
          batch.set(doc(db, 'students', student.id), { circle: '' }, { merge: true });
          batch.set(doc(db, 'users', student.id), { circle: '' }, { merge: true });
        }
      }

      try {
        await batch.commit();
        setCircles((prev) => {
          const existing = prev.find((c) => c.id === circleId);
          const updated: CircleRecord = {
            id: circleId,
            name: cleanName,
            supervisorId: input.supervisorId.trim(),
            createdAt: existing?.createdAt || createdAt,
          };
          return [...prev.filter((c) => c.id !== circleId), updated].sort((a, b) =>
            a.name.localeCompare(b.name, 'ar'),
          );
        });
        if (input.supervisorId.trim()) {
          setSupervisors((prev) =>
            prev.map((s) => (s.id === input.supervisorId.trim() ? { ...s, circle: cleanName } : s)),
          );
        }
        setStudents((prev) =>
          prev.map((student) => {
            const wasInCircle =
              student.circle === cleanName || (Boolean(oldName) && student.circle === oldName);
            const nowInCircle = selectedSet.has(student.id);
            if (nowInCircle) return { ...student, circle: cleanName };
            if (wasInCircle) return { ...student, circle: '' };
            return student;
          }),
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `circles/${circleId}`);
        throw error;
      }
    },
    [students],
  );

  const deleteCircle = useCallback(
    async (circle: CircleRecord) => {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'circles', circle.id));

      for (const student of students) {
        if (student.circle === circle.name) {
          batch.set(doc(db, 'students', student.id), { circle: '' }, { merge: true });
          batch.set(doc(db, 'users', student.id), { circle: '' }, { merge: true });
        }
      }

      if (circle.supervisorId) {
        batch.set(doc(db, 'supervisors', circle.supervisorId), { circle: '' }, { merge: true });
        batch.set(doc(db, 'users', circle.supervisorId), { circle: '' }, { merge: true });
      }

      try {
        await batch.commit();
        setCircles((prev) => prev.filter((c) => c.id !== circle.id));
        setStudents((prev) =>
          prev.map((s) => (s.circle === circle.name ? { ...s, circle: '' } : s)),
        );
        if (circle.supervisorId) {
          setSupervisors((prev) =>
            prev.map((s) => (s.id === circle.supervisorId ? { ...s, circle: '' } : s)),
          );
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `circles/${circle.id}`);
        throw error;
      }
    },
    [students],
  );

  const transferStudentCircle = useCallback(async (studentId: string, newCircleName: string) => {
    const cleanId = studentId.trim();
    if (!isValidUid(cleanId)) throw new Error('معرّف الطالب غير صالح.');
    const cleanCircle = newCircleName.trim();
    const batch = writeBatch(db);
    batch.set(doc(db, 'students', cleanId), { circle: cleanCircle }, { merge: true });
    batch.set(doc(db, 'users', cleanId), { circle: cleanCircle }, { merge: true });
    try {
      await batch.commit();
      setStudents((prev) =>
        prev.map((s) => (s.id === cleanId ? { ...s, circle: cleanCircle } : s)),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `students/${cleanId}`);
      throw error;
    }
  }, []);

  // يسمح للدعم الفني بتعديل سجل ورد أي طالب
  const saveStudentWirdEntry = useCallback(
    async (studentId: string, date: string, payload: WirdEntryPayload) => {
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

      const hasPages = getEntryTotalPages(newEntry) > 0;
      try {
        if (!hasPages) {
          await deleteDoc(doc(db, 'wird_entries', entryId));
          setEntries((prev) => prev.filter((e) => e.id !== entryId));
        } else {
          const clean = JSON.parse(JSON.stringify(newEntry));
          await setDoc(doc(db, 'wird_entries', entryId), clean);
          setEntries((prev) =>
            [...prev.filter((e) => e.id !== entryId), newEntry].sort((a, b) =>
              b.date.localeCompare(a.date),
            ),
          );
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `wird_entries/${entryId}`);
        throw error;
      }
    },
    [],
  );

  const deleteWirdEntryPermanently = useCallback(async (entryId: string) => {
    try {
      await deleteDoc(doc(db, 'wird_entries', entryId));
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `wird_entries/${entryId}`);
      throw error;
    }
  }, []);

  return {
    students,
    supervisors,
    circles,
    entries,
    entriesLoaded,
    loadingEntries,
    hasMoreEntries,
    loading,
    rulesBlocked,
    retrySync,
    loadInitialEntries,
    loadMoreEntries,
    fetchEntriesForFilter,
    fetchAllEntriesForBackup,
    saveStudentAccount,
    saveSupervisorAccount,
    toggleAccountDisabled,
    deleteAccountPermanently,
    saveCircle,
    deleteCircle,
    transferStudentCircle,
    saveStudentWirdEntry,
    deleteWirdEntryPermanently,
  };
}

/**
 * هوك المزامنة مع Firestore — قلب البيانات في التطبيق.
 *
 * القراءة (لحظية): نشترك بـ onSnapshot فتصلنا أي تغييرات فورًا دون إعادة تحميل.
 *   - الطالب: يشترك في مستنده وسجلاته فقط.
 *   - المشرف: يشترك في كل الطلاب وكل السجلات.
 *
 * الكتابة (Optimistic Update): عند التسجيل نحدّث الواجهة فورًا أولًا، ثم نرفع لـ Firestore.
 *   إن فشل الرفع (انقطاع إنترنت مثلًا) نضع السجل في قائمة «المعلّقة» في localStorage،
 *   ونعيد محاولة رفعه تلقائيًا عند وصول أي تحديث جديد من السحابة.
 *
 * الكاش: كل تغيير في الطلاب/السجلات يُحفظ في localStorage ليظهر فورًا عند فتح التطبيق.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  QuerySnapshot,
  setDoc,
  where,
} from 'firebase/firestore';
import { LINKED_STUDENTS, STUDENT_ANMAR_UID } from '../data/linkedAccounts';
import { db } from '../firebase';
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
  StudentProfile,
  StudentTarget,
  WirdEntryPayload,
} from '../types';
import {
  extractActiveSurahFromPayload,
  normalizeStudentDoc,
  normalizeWirdEntryDoc,
} from '../utils/wirdNormalizers';
import { getEntryTotalPages } from '../utils/wirdStats';

/** Firestore يرفض الحقول ذات القيمة undefined، فنحذفها بتحويل الكائن إلى JSON والعودة */
function withoutUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

/** هل الخطأ سببه قواعد الأمان (firestore.rules)؟ */
function isPermissionError(error: unknown): boolean {
  return error instanceof Error && error.message.includes('Missing or insufficient permissions');
}

/**
 * يدمج السجلات القادمة من السحابة مع السجلات الموجودة محليًا:
 *  - نُبقي السجلات المحلية «المعلّقة» (لم تُرفع بعد) كي لا تختفي من الواجهة.
 *  - للطالب: نُبقي سجلات الطلاب الآخرين كما هي (لأن اشتراكه لا يشملها).
 *  - السجلات ذات 0 صفحة تعني «محذوف»، فلا نعرضها.
 */
function mergeSyncedEntries(
  previous: DailyWirdEntry[],
  remote: DailyWirdEntry[],
  ownStudentId?: string,
): DailyWirdEntry[] {
  const pendingIds = new Set(loadPendingEntryIds());
  const merged = new Map<string, DailyWirdEntry>();

  for (const entry of previous) {
    const isOtherStudent = ownStudentId !== undefined && entry.studentId !== ownStudentId;
    if ((isOtherStudent || pendingIds.has(entry.id)) && getEntryTotalPages(entry) > 0) {
      merged.set(entry.id, entry);
    }
  }
  for (const entry of remote) {
    if (getEntryTotalPages(entry) > 0) merged.set(entry.id, entry);
    else merged.delete(entry.id);
  }

  return [...merged.values()].sort((a, b) => b.date.localeCompare(a.date));
}

/** يعيد محاولة رفع السجلات المعلّقة، ويُرجع معرّفات ما لم يُرفع بعد */
async function flushPendingEntries(user: AuthUser): Promise<string[]> {
  const pendingIds = loadPendingEntryIds();
  if (pendingIds.length === 0) return [];

  const cached = loadCachedEntries();
  const remaining: string[] = [];

  for (const entryId of pendingIds) {
    const entry = cached.find((e) => e.id === entryId);
    if (!entry) continue;
    // الطالب لا يملك صلاحية رفع سجلات غيره (قد تكون من حساب آخر على نفس الجهاز)
    if (user.role === 'student' && entry.studentId !== user.profile.id) {
      remaining.push(entryId);
      continue;
    }
    try {
      await setDoc(doc(db, 'wird_entries', entryId), withoutUndefined(entry), { merge: true });
    } catch {
      remaining.push(entryId);
    }
  }
  return remaining;
}

function entriesFromSnapshot(snapshot: QuerySnapshot): DailyWirdEntry[] {
  return snapshot.docs.map((d) => normalizeWirdEntryDoc(d.id, d.data()));
}

export function useFirestoreSync(currentUser: AuthUser | null) {
  // القيم الأولية من الكاش المحلي لعرض البيانات فورًا
  const [students, setStudents] = useState<StudentProfile[]>(loadCachedStudents);
  const [entries, setEntries] = useState<DailyWirdEntry[]>(loadCachedEntries);
  // true عندما تمنع قواعد الأمان الوصول (يُظهر شريط التنبيه FirestoreRulesBanner)
  const [firestoreBlocked, setFirestoreBlocked] = useState(false);
  // زيادة هذا الرقم تعيد إنشاء الاشتراكات (زر «إعادة الاتصال»)
  const [syncVersion, setSyncVersion] = useState(0);

  const retryFirestoreSync = useCallback(() => {
    setFirestoreBlocked(false);
    setSyncVersion((v) => v + 1);
  }, []);

  const clearWarning = useCallback(() => setFirestoreBlocked(false), []);

  const reportError = useCallback((error: unknown) => {
    if (isPermissionError(error)) setFirestoreBlocked(true);
    console.warn('Firestore error:', error);
  }, []);

  // حفظ نسخة محلية عند كل تغيير
  useEffect(() => saveCachedStudents(students), [students]);
  useEffect(() => saveCachedEntries(entries), [entries]);

  // ── الاشتراكات اللحظية: تُنشأ عند الدخول وتُلغى عند الخروج ──
  const role = currentUser?.role;
  const userId = currentUser?.profile.id;
  const userEmail = currentUser?.profile.email ?? '';

  useEffect(() => {
    if (!currentUser || !role || !userId) return;
    let active = true;

    /** يُستدعى مع كل تحديث للسجلات: يدمجها ثم يحاول رفع المعلّقة */
    const onEntries = (snapshot: QuerySnapshot, ownStudentId?: string) => {
      setFirestoreBlocked(false);
      setEntries((prev) => mergeSyncedEntries(prev, entriesFromSnapshot(snapshot), ownStudentId));
      void flushPendingEntries(currentUser).then((remaining) => {
        if (active) savePendingEntryIds(remaining);
      });
    };

    const unsubscribers =
      role === 'student'
        ? [
            // مستند الطالب نفسه (لتحديث الهدف إن غيّره المشرف)
            onSnapshot(
              doc(db, 'students', userId),
              (snap) => {
                setFirestoreBlocked(false);
                if (!snap.exists()) return;
                const profile = normalizeStudentDoc(snap.id, snap.data(), userEmail);
                setStudents((prev) => [...prev.filter((s) => s.id !== userId), profile]);
              },
              reportError,
            ),
            // سجلات هذا الطالب فقط
            onSnapshot(
              query(collection(db, 'wird_entries'), where('studentId', '==', userId)),
              (snap) => onEntries(snap, userId),
              reportError,
            ),
          ]
        : [
            // كل الطلاب (مع إبقاء الطالب المرتبط ظاهرًا حتى لو لم يكن له مستند بعد)
            onSnapshot(
              collection(db, 'students'),
              (snap) => {
                setFirestoreBlocked(false);
                setStudents((prev) => {
                  const byId = new Map(prev.map((s) => [s.id, s]));
                  if (!byId.has(STUDENT_ANMAR_UID)) {
                    byId.set(STUDENT_ANMAR_UID, LINKED_STUDENTS[STUDENT_ANMAR_UID]);
                  }
                  for (const d of snap.docs) {
                    const data = d.data();
                    byId.set(d.id, normalizeStudentDoc(d.id, data, (data.email as string) || ''));
                  }
                  return [...byId.values()];
                });
              },
              reportError,
            ),
            // كل السجلات
            onSnapshot(collection(db, 'wird_entries'), (snap) => onEntries(snap), reportError),
          ];

    return () => {
      active = false;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
    // نعيد الاشتراك فقط إذا تغيّر المستخدم نفسه (وليس عند كل تحديث لملفه)
  }, [role, userId, userEmail, syncVersion, reportError]);

  /**
   * حفظ ورد يوم: إن كانت كل الخانات فارغة فهذا يعني حذف تسجيل ذلك اليوم.
   */
  const submitWirdEntry = useCallback(
    async (studentId: string, date: string, payload: WirdEntryPayload) => {
      const entryId = `${studentId}_${date}`;
      const newEntry: DailyWirdEntry = {
        id: entryId,
        studentId,
        date,
        ...payload,
        submittedAt: new Date().toISOString(),
      };
      const isDeletion = getEntryTotalPages(newEntry) === 0;
      const activeSurah = extractActiveSurahFromPayload(payload);

      // 1) تحديث الواجهة فورًا
      setEntries((prev) => {
        const others = prev.filter((e) => e.id !== entryId);
        return isDeletion ? others : [newEntry, ...others];
      });
      if (activeSurah) {
        setStudents((prev) =>
          prev.map((s) => (s.id === studentId ? { ...s, currentSurah: activeSurah } : s)),
        );
      }

      // 2) الرفع إلى Firestore: نستبدل المستند كاملًا (لا ندمجه مع القديم) كي تُحذف الخانات الملغاة
      try {
        await setDoc(doc(db, 'wird_entries', entryId), withoutUndefined(newEntry));
        if (activeSurah) {
          await setDoc(
            doc(db, 'students', studentId),
            { currentSurah: activeSurah },
            { merge: true },
          );
        }
        setFirestoreBlocked(false);
        removePendingEntryId(entryId);
      } catch (error) {
        // 3) عند الفشل: نحفظه كمعلّق ليُعاد رفعه لاحقًا
        addPendingEntryId(entryId);
        reportError(error);
      }
    },
    [reportError],
  );

  /** تحديث هدف طالب (من لوحة المشرف) */
  const updateStudentTarget = useCallback(
    async (studentId: string, target: StudentTarget) => {
      setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, target } : s)));

      // للطالب المرتبط نكتب اسمه أيضًا كي لا يُنشأ مستنده بهدف فقط بلا اسم
      const linked = LINKED_STUDENTS[studentId];
      const extra = linked ? { id: studentId, name: linked.name, role: 'student' } : {};
      try {
        await setDoc(doc(db, 'students', studentId), { ...extra, target }, { merge: true });
        setFirestoreBlocked(false);
      } catch (error) {
        reportError(error);
      }
    },
    [reportError],
  );

  return {
    students,
    entries,
    firestoreBlocked,
    clearWarning,
    retryFirestoreSync,
    submitWirdEntry,
    updateStudentTarget,
  };
}

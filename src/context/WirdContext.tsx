import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  computeStudentStats,
  getEntryTotalPages,
  getTodayISO,
} from '../data/mockData';
import {
  AuthUser,
  DailyWirdEntry,
  StudentProfile,
  StudentStats,
  StudentTarget,
  SupervisorProfile,
} from '../types';

export const SUPERVISOR_UID = 'x5ic0kd5v4ehCC2kenFMkbN4NgA2';
export const STUDENT_ANMAR_UID = 'Wod8sKAzS0YzCfdj93TmTXojLRk1';

const LOCAL_CACHE_STUDENTS = 'wird_firestore_cache_students_v1';
const LOCAL_CACHE_ENTRIES = 'wird_firestore_cache_entries_v1';
const LOCAL_PENDING_ENTRY_IDS = 'wird_firestore_pending_entries_v1';

const LINKED_SUPERVISORS: Record<string, SupervisorProfile> = {
  [SUPERVISOR_UID]: {
    id: SUPERVISOR_UID,
    name: 'الشيخ يوسف الأحمدي',
    email: '',
    password: '',
    title: 'مشرف الحلقة',
    circle: '',
  },
};

const LINKED_STUDENTS: Record<string, StudentProfile> = {
  [STUDENT_ANMAR_UID]: {
    id: STUDENT_ANMAR_UID,
    name: 'أنمار أحمد',
    email: '',
    password: '',
    circle: '',
    currentSurah: 'سورة البقرة',
    target: {
      totalHifzPages: 20,
      totalReviewPages: 120,
      dailyPagesGoal: 14,
    },
  },
};

interface LoginResult {
  ok: boolean;
  error?: string;
}

interface WirdContextValue {
  currentUser: AuthUser | null;
  authLoading: boolean;
  firestoreWarning: string | null;
  retryFirestoreSync: () => void;
  students: StudentProfile[];
  entries: DailyWirdEntry[];
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  submitWirdEntry: (
    studentId: string,
    date: string,
    payload: Omit<DailyWirdEntry, 'id' | 'studentId' | 'date' | 'submittedAt'>
  ) => Promise<void>;
  deleteWirdEntry: (studentId: string, date: string) => Promise<void>;
  updateStudentTarget: (
    studentId: string,
    target: StudentTarget
  ) => Promise<void>;
  getEntryForDate: (
    studentId: string,
    date: string
  ) => DailyWirdEntry | undefined;
  getStudentStats: (
    studentId: string,
    referenceDate?: string
  ) => StudentStats | undefined;
}

const WirdContext = createContext<WirdContextValue | null>(null);

function loadCachedStudents(): StudentProfile[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_STUDENTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [LINKED_STUDENTS[STUDENT_ANMAR_UID]];
}

function loadCachedEntries(): DailyWirdEntry[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_ENTRIES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadPendingEntryIds(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PENDING_ENTRY_IDS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((id): id is string => typeof id === 'string');
    }
  } catch {
    // ignore
  }
  return [];
}

function savePendingEntryIds(ids: string[]) {
  try {
    window.localStorage.setItem(LOCAL_PENDING_ENTRY_IDS, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

function normalizeStudentDoc(
  id: string,
  data: Record<string, unknown>,
  fallbackEmail = ''
): StudentProfile {
  const linked = LINKED_STUDENTS[id];
  const rawTarget = (data.target ?? {}) as Record<string, unknown>;
  return {
    id,
    name:
      typeof data.name === 'string' && data.name.trim()
        ? data.name
        : linked?.name ||
          (typeof data.fullName === 'string' && data.fullName.trim()
            ? data.fullName
            : fallbackEmail.split('@')[0] || 'طالب'),
    email:
      typeof data.email === 'string' && data.email.trim()
        ? data.email
        : fallbackEmail || linked?.email || '',
    password: '',
    circle:
      typeof data.circle === 'string' && data.circle.trim()
        ? data.circle
        : linked?.circle || '',
    currentSurah:
      typeof data.currentSurah === 'string' && data.currentSurah.trim()
        ? data.currentSurah
        : linked?.currentSurah || 'القرآن الكريم',
    target: {
      totalHifzPages:
        typeof rawTarget.totalHifzPages === 'number'
          ? rawTarget.totalHifzPages
          : typeof data.totalHifzPages === 'number'
          ? data.totalHifzPages
          : linked?.target.totalHifzPages ?? 20,
      totalReviewPages:
        typeof rawTarget.totalReviewPages === 'number'
          ? rawTarget.totalReviewPages
          : typeof data.totalReviewPages === 'number'
          ? data.totalReviewPages
          : linked?.target.totalReviewPages ?? 120,
      dailyPagesGoal:
        typeof rawTarget.dailyPagesGoal === 'number'
          ? rawTarget.dailyPagesGoal
          : typeof data.dailyPagesGoal === 'number'
          ? data.dailyPagesGoal
          : linked?.target.dailyPagesGoal ?? 14,
    },
  };
}

function normalizeSupervisorDoc(
  id: string,
  data: Record<string, unknown>,
  fallbackEmail = ''
): SupervisorProfile {
  const linked = LINKED_SUPERVISORS[id];
  return {
    id,
    name:
      typeof data.name === 'string' && data.name.trim()
        ? data.name
        : linked?.name ||
          (typeof data.fullName === 'string' && data.fullName.trim()
            ? data.fullName
            : fallbackEmail.split('@')[0] || 'مشرف'),
    email:
      typeof data.email === 'string' && data.email.trim()
        ? data.email
        : fallbackEmail || linked?.email || '',
    password: '',
    title:
      typeof data.title === 'string' && data.title.trim()
        ? data.title
        : linked?.title || 'مشرف الحلقة',
    circle:
      typeof data.circle === 'string' && data.circle.trim()
        ? data.circle
        : linked?.circle || '',
  };
}

function normalizeWirdEntryDoc(
  id: string,
  data: Record<string, unknown>
): DailyWirdEntry {
  const toItem = (raw: unknown) => {
    const obj = (raw ?? {}) as Record<string, unknown>;
    return {
      completed: Boolean(obj.completed),
      pages: typeof obj.pages === 'number' ? obj.pages : 0,
      linesCount:
        typeof obj.linesCount === 'number' ? obj.linesCount : undefined,
      startVerse: obj.startVerse as DailyWirdEntry['hifz']['startVerse'],
      endVerse: obj.endVerse as DailyWirdEntry['hifz']['endVerse'],
      note: typeof obj.note === 'string' ? obj.note : undefined,
    };
  };

  return {
    id,
    studentId: typeof data.studentId === 'string' ? data.studentId : '',
    date: typeof data.date === 'string' ? data.date : getTodayISO(),
    hifz: toItem(data.hifz),
    dabt: toItem(data.dabt),
    majorReview: toItem(data.majorReview),
    minorReview: toItem(data.minorReview),
    submittedAt:
      typeof data.submittedAt === 'string'
        ? data.submittedAt
        : new Date().toISOString(),
  };
}

async function ensureLinkedAccountsInFirestore(
  activeUid: string,
  activeEmail: string
) {
  try {
    if (activeUid === SUPERVISOR_UID) {
      const sup = LINKED_SUPERVISORS[SUPERVISOR_UID];
      await setDoc(
        doc(db, 'supervisors', SUPERVISOR_UID),
        {
          id: SUPERVISOR_UID,
          name: sup.name,
          email: activeEmail || sup.email,
          title: sup.title,
          circle: sup.circle,
          role: 'supervisor',
        },
        { merge: true }
      );
      await setDoc(
        doc(db, 'users', SUPERVISOR_UID),
        {
          id: SUPERVISOR_UID,
          name: sup.name,
          email: activeEmail || sup.email,
          title: sup.title,
          circle: sup.circle,
          role: 'supervisor',
        },
        { merge: true }
      );
    }

    const anmarRef = doc(db, 'students', STUDENT_ANMAR_UID);
    const anmarSnap = await getDoc(anmarRef);
    const baseAnmar = LINKED_STUDENTS[STUDENT_ANMAR_UID];
    if (!anmarSnap.exists()) {
      await setDoc(
        anmarRef,
        {
          id: STUDENT_ANMAR_UID,
          name: baseAnmar.name,
          email:
            activeUid === STUDENT_ANMAR_UID ? activeEmail : baseAnmar.email,
          circle: baseAnmar.circle,
          currentSurah: baseAnmar.currentSurah,
          target: baseAnmar.target,
          role: 'student',
        },
        { merge: true }
      );
    } else if (activeUid === STUDENT_ANMAR_UID && activeEmail) {
      await setDoc(
        anmarRef,
        {
          name: baseAnmar.name,
          email: activeEmail,
          role: 'student',
        },
        { merge: true }
      );
    }
  } catch {
    // Ignore if security rules restrict initial write
  }
}

async function resolveAuthUserFromFirestore(
  fbUser: FirebaseUser
): Promise<AuthUser> {
  const uid = fbUser.uid;
  const email = (fbUser.email || '').toLowerCase();

  if (uid === SUPERVISOR_UID) {
    await ensureLinkedAccountsInFirestore(uid, email);
    try {
      const supSnap = await getDoc(doc(db, 'supervisors', uid));
      if (supSnap.exists()) {
        return {
          role: 'supervisor',
          profile: normalizeSupervisorDoc(
            uid,
            supSnap.data() as Record<string, unknown>,
            email
          ),
        };
      }
    } catch {
      // use linked profile directly
    }
    return {
      role: 'supervisor',
      profile: {
        ...LINKED_SUPERVISORS[SUPERVISOR_UID],
        email,
      },
    };
  }

  if (uid === STUDENT_ANMAR_UID) {
    await ensureLinkedAccountsInFirestore(uid, email);
    try {
      const stuSnap = await getDoc(doc(db, 'students', uid));
      if (stuSnap.exists()) {
        return {
          role: 'student',
          profile: normalizeStudentDoc(
            uid,
            stuSnap.data() as Record<string, unknown>,
            email
          ),
        };
      }
    } catch {
      // use linked profile directly
    }
    return {
      role: 'student',
      profile: {
        ...LINKED_STUDENTS[STUDENT_ANMAR_UID],
        email,
      },
    };
  }

  try {
    const userDocSnap = await getDoc(doc(db, 'users', uid));
    if (userDocSnap.exists()) {
      const data = userDocSnap.data() as Record<string, unknown>;
      const role =
        data.role === 'supervisor' || data.role === 'admin'
          ? 'supervisor'
          : 'student';
      if (role === 'supervisor') {
        return {
          role: 'supervisor',
          profile: normalizeSupervisorDoc(uid, data, email),
        };
      }
      return {
        role: 'student',
        profile: normalizeStudentDoc(uid, data, email),
      };
    }
  } catch {
    // ignore
  }

  try {
    const supDocSnap = await getDoc(doc(db, 'supervisors', uid));
    if (supDocSnap.exists()) {
      return {
        role: 'supervisor',
        profile: normalizeSupervisorDoc(
          uid,
          supDocSnap.data() as Record<string, unknown>,
          email
        ),
      };
    }
  } catch {
    // ignore
  }

  try {
    const stuDocSnap = await getDoc(doc(db, 'students', uid));
    if (stuDocSnap.exists()) {
      return {
        role: 'student',
        profile: normalizeStudentDoc(
          uid,
          stuDocSnap.data() as Record<string, unknown>,
          email
        ),
      };
    }
  } catch {
    // ignore
  }

  const defaultStudent = normalizeStudentDoc(
    uid,
    { name: fbUser.displayName || email.split('@')[0] || 'طالب', email },
    email
  );
  return { role: 'student', profile: defaultStudent };
}

export function WirdProvider({ children }: { children: React.ReactNode }) {
  const [students, setStudents] = useState<StudentProfile[]>(loadCachedStudents);
  const [entries, setEntries] = useState<DailyWirdEntry[]>(loadCachedEntries);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [firestoreWarning, setFirestoreWarning] = useState<string | null>(null);
  const [syncVersion, setSyncVersion] = useState<number>(0);

  const retryFirestoreSync = useCallback(() => {
    setFirestoreWarning(null);
    setSyncVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        LOCAL_CACHE_STUDENTS,
        JSON.stringify(students)
      );
    } catch {
      // ignore
    }
  }, [students]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        LOCAL_CACHE_ENTRIES,
        JSON.stringify(entries)
      );
    } catch {
      // ignore
    }
  }, [entries]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setAuthLoading(false);
        return;
      }

      try {
        const resolved = await resolveAuthUserFromFirestore(fbUser);
        setCurrentUser(resolved);
      } catch (err) {
        console.error('Error resolving user profile:', err);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Real-time Firestore synchronization for students & wird_entries
  useEffect(() => {
    if (!currentUser) return;

    let active = true;

    // Ensure linked accounts exist in Firestore now that rules may be active
    void ensureLinkedAccountsInFirestore(
      currentUser.profile.id,
      currentUser.profile.email
    );

    // Flush any locally saved entries that failed earlier due to rules
    const flushPendingEntries = async () => {
      const pendingIds = loadPendingEntryIds();
      if (pendingIds.length === 0) return;

      const cached = loadCachedEntries();
      const remaining: string[] = [];

      for (const entryId of pendingIds) {
        const entry = cached.find((e) => e.id === entryId);
        if (!entry) continue;
        if (
          currentUser.role === 'student' &&
          entry.studentId !== currentUser.profile.id
        ) {
          remaining.push(entryId);
          continue;
        }
        try {
          const cleanEntry = JSON.parse(JSON.stringify(entry));
          await setDoc(doc(db, 'wird_entries', entryId), cleanEntry, {
            merge: true,
          });
        } catch {
          remaining.push(entryId);
        }
      }

      if (active) {
        savePendingEntryIds(remaining);
      }
    };

    const handlePermissionError = (error: Error) => {
      if (error.message.includes('Missing or insufficient permissions')) {
        setFirestoreWarning('FIRESTORE_RULES_BLOCKED');
      }
    };

    if (currentUser.role === 'student') {
      const studentId = currentUser.profile.id;

      // Student listens only to their own student document
      const unsubStudentDoc = onSnapshot(
        doc(db, 'students', studentId),
        (docSnap) => {
          setFirestoreWarning(null);
          if (docSnap.exists()) {
            const normalized = normalizeStudentDoc(
              docSnap.id,
              docSnap.data() as Record<string, unknown>,
              currentUser.profile.email
            );
            setStudents((prev) => {
              const byId = new Map<string, StudentProfile>();
              for (const s of prev) byId.set(s.id, s);
              byId.set(studentId, normalized);
              return Array.from(byId.values());
            });
          }
        },
        handlePermissionError
      );

      // Student listens only to their own wird_entries
      const studentEntriesQuery = query(
        collection(db, 'wird_entries'),
        where('studentId', '==', studentId)
      );
      const unsubStudentEntries = onSnapshot(
        studentEntriesQuery,
        (snapshot) => {
          setFirestoreWarning(null);
          void flushPendingEntries();
          const remoteEntries: DailyWirdEntry[] = snapshot.docs.map((d) =>
            normalizeWirdEntryDoc(d.id, d.data() as Record<string, unknown>)
          );
          const pendingSet = new Set(loadPendingEntryIds());
          setEntries((prev) => {
            const merged = new Map<string, DailyWirdEntry>();
            for (const item of prev) {
              if (
                (item.studentId !== studentId || pendingSet.has(item.id)) &&
                getEntryTotalPages(item) > 0
              ) {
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
            return Array.from(merged.values()).sort((a, b) =>
              b.date.localeCompare(a.date)
            );
          });
        },
        handlePermissionError
      );

      return () => {
        active = false;
        unsubStudentDoc();
        unsubStudentEntries();
      };
    }

    // Supervisor listens to all students and all wird_entries
    const unsubStudents = onSnapshot(
      collection(db, 'students'),
      (snapshot) => {
        setFirestoreWarning(null);
        setStudents((prev) => {
          const byId = new Map<string, StudentProfile>();
          for (const existing of prev) {
            byId.set(existing.id, existing);
          }
          if (!byId.has(STUDENT_ANMAR_UID)) {
            byId.set(STUDENT_ANMAR_UID, LINKED_STUDENTS[STUDENT_ANMAR_UID]);
          }
          for (const d of snapshot.docs) {
            const normalized = normalizeStudentDoc(
              d.id,
              d.data() as Record<string, unknown>,
              (d.data().email as string) || ''
            );
            byId.set(d.id, normalized);
          }
          return Array.from(byId.values());
        });
      },
      handlePermissionError
    );

    const unsubEntries = onSnapshot(
      collection(db, 'wird_entries'),
      (snapshot) => {
        setFirestoreWarning(null);
        void flushPendingEntries();
        const remoteEntries: DailyWirdEntry[] = snapshot.docs.map((d) =>
          normalizeWirdEntryDoc(d.id, d.data() as Record<string, unknown>)
        );
        const pendingSet = new Set(loadPendingEntryIds());
        setEntries((prev) => {
          const merged = new Map<string, DailyWirdEntry>();
          for (const item of prev) {
            if (pendingSet.has(item.id) && getEntryTotalPages(item) > 0) {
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
          return Array.from(merged.values()).sort((a, b) =>
            b.date.localeCompare(a.date)
          );
        });
      },
      handlePermissionError
    );

    return () => {
      active = false;
      unsubStudents();
      unsubEntries();
    };
  }, [
    currentUser?.role,
    currentUser?.profile.id,
    currentUser?.profile.email,
    syncVersion,
  ]);

  // Keep active student profile synced when targets or currentSurah change
  const syncedUser = useMemo<AuthUser | null>(() => {
    if (!currentUser) return null;
    if (currentUser.role === 'student') {
      const updated = students.find((s) => s.id === currentUser.profile.id);
      return updated ? { role: 'student', profile: updated } : currentUser;
    }
    return currentUser;
  }, [currentUser, students]);

  const login = useCallback(
    async (emailInput: string, passwordInput: string): Promise<LoginResult> => {
      const email = emailInput.trim().toLowerCase();
      const password = passwordInput.trim();

      if (!email || !password) {
        return {
          ok: false,
          error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
        };
      }

      try {
        const credential = await signInWithEmailAndPassword(
          auth,
          email,
          password
        );
        const resolved = await resolveAuthUserFromFirestore(credential.user);
        setCurrentUser(resolved);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
        };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    setFirestoreWarning(null);
    setCurrentUser(null);
  }, []);

  const submitWirdEntry = useCallback(
    async (
      studentId: string,
      date: string,
      payload: Omit<DailyWirdEntry, 'id' | 'studentId' | 'date' | 'submittedAt'>
    ) => {
      const entryId = `${studentId}_${date}`;
      const newEntry: DailyWirdEntry = {
        id: entryId,
        studentId,
        date,
        hifz: payload.hifz,
        dabt: payload.dabt,
        majorReview: payload.majorReview,
        minorReview: payload.minorReview,
        submittedAt: new Date().toISOString(),
      };

      // Find latest surah name from the completed categories to update student's currentSurah
      const activeSurah =
        (payload.hifz.completed &&
          payload.hifz.endVerse?.chapterNameArabic &&
          `سورة ${payload.hifz.endVerse.chapterNameArabic}`) ||
        (payload.dabt.completed &&
          payload.dabt.endVerse?.chapterNameArabic &&
          `سورة ${payload.dabt.endVerse.chapterNameArabic}`) ||
        (payload.minorReview.completed &&
          payload.minorReview.endVerse?.chapterNameArabic &&
          `سورة ${payload.minorReview.endVerse.chapterNameArabic}`) ||
        (payload.majorReview.completed &&
          payload.majorReview.endVerse?.chapterNameArabic &&
          `سورة ${payload.majorReview.endVerse.chapterNameArabic}`);

      const hasAnyCompleted = getEntryTotalPages(newEntry) > 0;

      setEntries((prev) => {
        const filtered = prev.filter(
          (item) => !(item.studentId === studentId && item.date === date)
        );
        return hasAnyCompleted ? [newEntry, ...filtered] : filtered;
      });

      if (activeSurah) {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === studentId ? { ...s, currentSurah: activeSurah } : s
          )
        );
      }

      const cleanEntry = JSON.parse(JSON.stringify(newEntry));
      const path = `wird_entries/${entryId}`;
      try {
        await setDoc(doc(db, 'wird_entries', entryId), cleanEntry);
        if (activeSurah) {
          await setDoc(
            doc(db, 'students', studentId),
            { currentSurah: activeSurah },
            { merge: true }
          );
        }
        setFirestoreWarning(null);
        const pending = loadPendingEntryIds().filter((id) => id !== entryId);
        savePendingEntryIds(pending);
      } catch (error) {
        const pending = loadPendingEntryIds();
        if (!pending.includes(entryId)) {
          savePendingEntryIds([...pending, entryId]);
        }
        if (
          error instanceof Error &&
          error.message.includes('Missing or insufficient permissions')
        ) {
          setFirestoreWarning('FIRESTORE_RULES_BLOCKED');
        }
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    []
  );

  const deleteWirdEntry = useCallback(
    async (studentId: string, date: string) => {
      const emptyItem = { completed: false, pages: 0, note: '' };
      await submitWirdEntry(studentId, date, {
        hifz: emptyItem,
        dabt: emptyItem,
        majorReview: emptyItem,
        minorReview: emptyItem,
      });
    },
    [submitWirdEntry]
  );

  const updateStudentTarget = useCallback(
    async (studentId: string, target: StudentTarget) => {
      const linked = LINKED_STUDENTS[studentId];
      setStudents((prev) =>
        prev.map((student) =>
          student.id === studentId ? { ...student, target } : student
        )
      );

      const path = `students/${studentId}`;
      try {
        await setDoc(
          doc(db, 'students', studentId),
          {
            ...(linked
              ? { id: studentId, name: linked.name, role: 'student' }
              : {}),
            target,
          },
          { merge: true }
        );
        setFirestoreWarning(null);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes('Missing or insufficient permissions')
        ) {
          setFirestoreWarning('FIRESTORE_RULES_BLOCKED');
        }
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    []
  );

  const getEntryForDate = useCallback(
    (studentId: string, date: string) => {
      return entries.find(
        (e) =>
          e.studentId === studentId &&
          e.date === date &&
          getEntryTotalPages(e) > 0
      );
    },
    [entries]
  );

  const getStudentStats = useCallback(
    (studentId: string, referenceDate: string = getTodayISO()) => {
      const student =
        students.find((s) => s.id === studentId) ??
        LINKED_STUDENTS[studentId] ??
        (syncedUser?.role === 'student' && syncedUser.profile.id === studentId
          ? syncedUser.profile
          : undefined);
      if (!student) return undefined;
      return computeStudentStats(student, entries, referenceDate);
    },
    [students, entries, syncedUser]
  );

  const value = useMemo<WirdContextValue>(
    () => ({
      currentUser: syncedUser,
      authLoading,
      firestoreWarning,
      retryFirestoreSync,
      students,
      entries,
      login,
      logout,
      submitWirdEntry,
      deleteWirdEntry,
      updateStudentTarget,
      getEntryForDate,
      getStudentStats,
    }),
    [
      syncedUser,
      authLoading,
      firestoreWarning,
      retryFirestoreSync,
      students,
      entries,
      login,
      logout,
      submitWirdEntry,
      deleteWirdEntry,
      updateStudentTarget,
      getEntryForDate,
      getStudentStats,
    ]
  );

  return <WirdContext.Provider value={value}>{children}</WirdContext.Provider>;
}

export function useWird() {
  const ctx = useContext(WirdContext);
  if (!ctx) {
    throw new Error('useWird must be used within WirdProvider');
  }
  return ctx;
}

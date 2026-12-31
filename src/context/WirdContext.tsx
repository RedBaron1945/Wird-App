/**
 * السياق المركزي (Context) لتطبيق «ورد»؛ يركّب المصادقة والمزامنة السحابية ويوفر دوال القراءة للحالة.
 */
import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { LoginResult, useAuthSession } from '../hooks/useAuthSession';
import { useFirestoreSync, WirdEntryPayload } from '../hooks/useFirestoreSync';
import {
  AuthUser,
  DailyWirdEntry,
  LateExceptionRecord,
  StudentProfile,
  StudentStats,
  StudentTarget,
  WeeklyDeadlineSettings,
} from '../types';
import { getStudentDateLockReason } from '../utils/wirdDeadline';
import { getTodayISO } from '../utils/wirdFormat';
import { computeStudentStats, getEntryTotalPages } from '../utils/wirdStats';

// كل ما يوفّره السياق للمكوّنات: المستخدم، البيانات، ودوال الدخول والتسجيل
interface WirdContextValue {
  currentUser: AuthUser | null;
  authLoading: boolean;
  authNotice: string | null;
  firestoreWarning: string | null;
  retryFirestoreSync: () => void;
  students: StudentProfile[];
  entries: DailyWirdEntry[];
  deadlineSettings: WeeklyDeadlineSettings;
  lateExceptions: LateExceptionRecord[];
  hasLateException: (studentId: string, dateISO: string) => boolean;
  loadedSinceDate: string;
  loadingOlderEntries: boolean;
  entriesSynced: boolean;
  loadOlderEntries: (targetDateISO?: string) => Promise<number>;
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  submitWirdEntry: (studentId: string, date: string, payload: WirdEntryPayload) => Promise<boolean>;
  updateStudentTarget: (
    studentId: string,
    target: StudentTarget,
    options?: { effectiveDate?: string; clearPending?: boolean },
  ) => Promise<void>;
  updateStudentSubSupervisor: (studentId: string, subSupervisor: string) => Promise<boolean>;
  updateStudentsSubSupervisorBatch: (
    updates: { studentId: string; subSupervisor: string }[],
  ) => Promise<boolean>;
  getEntryForDate: (studentId: string, date: string) => DailyWirdEntry | undefined;
  getStudentStats: (
    studentId: string,
    referenceDate?: string,
    todayISO?: string,
  ) => StudentStats | undefined;
}

// السياق نفسه (قيمته null خارج WirdProvider)
const WirdContext = createContext<WirdContextValue | null>(null);

/**
 * المزوّد الرئيسي: يجمع هوك الجلسة وهوك المزامنة في مكان واحد،
 * ويغلّف التطبيق كله في App.tsx حتى تصل البيانات لأي مكوّن.
 */
export function WirdProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, authLoading, authNotice, login, logout: signOutSession } = useAuthSession();
  const {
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
    submitWirdEntry: rawSubmitWirdEntry,
    updateStudentTarget,
    updateStudentSubSupervisor,
    updateStudentsSubSupervisorBatch,
  } = useFirestoreSync(currentUser);

  // إبقاء ملف الطالب أو المشرف النشط محدثًا عند تغيّر بياناته من الدعم الفني أو المزامنة
  const syncedUser = useMemo<AuthUser | null>(() => {
    if (!currentUser) return null;
    if (currentUser.role === 'supervisor') {
      return syncedSupervisor && syncedSupervisor.id === currentUser.profile.id
        ? { role: 'supervisor', profile: syncedSupervisor }
        : currentUser;
    }
    if (currentUser.role !== 'student') return currentUser;
    const updated = students.find((student) => student.id === currentUser.profile.id);
    return updated ? { role: 'student', profile: updated } : currentUser;
  }, [currentUser, students, syncedSupervisor]);

  const lateExceptionMap = useMemo(() => {
    const map = new Map<string, LateExceptionRecord>();
    for (const ex of lateExceptions) {
      if (ex.active) {
        map.set(`${ex.studentId}_${ex.date}`, ex);
      }
    }
    return map;
  }, [lateExceptions]);

  const hasLateException = useCallback(
    (studentId: string, dateISO: string) => {
      const record = lateExceptionMap.get(`${studentId}_${dateISO}`);
      if (!record || !record.active) return false;
      if (typeof record.expiresAtMs === 'number' && Number.isFinite(record.expiresAtMs)) {
        return Date.now() <= record.expiresAtMs;
      }
      return true;
    },
    [lateExceptionMap],
  );

  const submitWirdEntry = useCallback(
    async (studentId: string, date: string, payload: WirdEntryPayload): Promise<boolean> => {
      if (syncedUser?.role === 'student') {
        const reason = getStudentDateLockReason(date, deadlineSettings);
        if (reason === 'non-wird-day') return false;
        if (reason === 'deadline' && !hasLateException(studentId, date)) {
          return false;
        }
      }
      return rawSubmitWirdEntry(studentId, date, payload);
    },
    [syncedUser?.role, deadlineSettings, hasLateException, rawSubmitWirdEntry],
  );

  const logout = useCallback(async () => {
    clearWarning();
    await signOutSession();
  }, [clearWarning, signOutSession]);

  const getEntryForDate = useCallback(
    (studentId: string, date: string) => {
      return entries.find(
        (entry) =>
          entry.studentId === studentId && entry.date === date && getEntryTotalPages(entry) > 0,
      );
    },
    [entries],
  );

  const getStudentStats = useCallback(
    (
      studentId: string,
      referenceDate: string = getTodayISO(),
      todayISO: string = getTodayISO(),
    ) => {
      const student =
        students.find((s) => s.id === studentId) ??
        (syncedUser?.role === 'student' && syncedUser.profile.id === studentId
          ? syncedUser.profile
          : undefined);
      if (!student) return undefined;
      return computeStudentStats(student, entries, referenceDate, loadedSinceDate, todayISO);
    },
    [students, entries, syncedUser, loadedSinceDate],
  );

  const value = useMemo<WirdContextValue>(
    () => ({
      currentUser: syncedUser,
      authLoading,
      authNotice,
      firestoreWarning,
      retryFirestoreSync,
      students,
      entries,
      deadlineSettings,
      lateExceptions,
      hasLateException,
      loadedSinceDate,
      loadingOlderEntries,
      entriesSynced,
      loadOlderEntries,
      login,
      logout,
      submitWirdEntry,
      updateStudentTarget,
      updateStudentSubSupervisor,
      updateStudentsSubSupervisorBatch,
      getEntryForDate,
      getStudentStats,
    }),
    [
      syncedUser,
      authLoading,
      authNotice,
      firestoreWarning,
      retryFirestoreSync,
      students,
      entries,
      deadlineSettings,
      lateExceptions,
      hasLateException,
      loadedSinceDate,
      loadingOlderEntries,
      entriesSynced,
      loadOlderEntries,
      login,
      logout,
      submitWirdEntry,
      updateStudentTarget,
      updateStudentSubSupervisor,
      updateStudentsSubSupervisorBatch,
      getEntryForDate,
      getStudentStats,
    ],
  );

  return <WirdContext.Provider value={value}>{children}</WirdContext.Provider>;
}

// الطريقة التي تستخدمها المكوّنات للوصول للسياق: const { currentUser } = useWird();
export function useWird() {
  const ctx = useContext(WirdContext);
  if (!ctx) {
    throw new Error('useWird must be used within WirdProvider');
  }
  return ctx;
}

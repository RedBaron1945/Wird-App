/**
 * السياق المركزي (React Context) للتطبيق.
 *
 * يجمع هوكين في مكان واحد ويوفّر نتيجتهما لكل المكوّنات عبر useWird():
 *   - useAuthSession  → من المستخدم الحالي؟ (تسجيل الدخول/الخروج)
 *   - useFirestoreSync → بيانات الطلاب والسجلات + دوال الحفظ
 * إضافةً إلى دوال قراءة مساعدة: getEntryForDate و getStudentStats.
 *
 * بهذا لا يحتاج أي مكوّن لتمرير البيانات يدويًا عبر الطبقات (Prop drilling).
 */
import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { LoginResult, useAuthSession } from '../hooks/useAuthSession';
import { useFirestoreSync } from '../hooks/useFirestoreSync';
import {
  AuthUser,
  DailyWirdEntry,
  StudentProfile,
  StudentStats,
  StudentTarget,
  WirdEntryPayload,
} from '../types';
import { getTodayISO } from '../utils/wirdFormat';
import { computeStudentStats, getEntryTotalPages } from '../utils/wirdStats';

interface WirdContextValue {
  currentUser: AuthUser | null;
  authLoading: boolean;
  firestoreBlocked: boolean;
  retryFirestoreSync: () => void;
  students: StudentProfile[];
  entries: DailyWirdEntry[];
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  submitWirdEntry: (studentId: string, date: string, payload: WirdEntryPayload) => Promise<void>;
  updateStudentTarget: (studentId: string, target: StudentTarget) => Promise<void>;
  /** تسجيل طالب في تاريخ معيّن (undefined إن لم يسجّل) */
  getEntryForDate: (studentId: string, date: string) => DailyWirdEntry | undefined;
  getStudentStats: (studentId: string, referenceDate?: string) => StudentStats | undefined;
}

const WirdContext = createContext<WirdContextValue | null>(null);

export function WirdProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, authLoading, login, logout: signOutSession } = useAuthSession();
  const {
    students,
    entries,
    firestoreBlocked,
    clearWarning,
    retryFirestoreSync,
    submitWirdEntry,
    updateStudentTarget,
  } = useFirestoreSync(currentUser);

  // إن كان المستخدم طالبًا نأخذ أحدث نسخة من ملفه من قائمة الطلاب المتزامنة
  // (مثلًا: إذا عدّل المشرف هدفه يظهر التعديل عنده فورًا)
  const syncedUser = useMemo<AuthUser | null>(() => {
    if (currentUser?.role !== 'student') return currentUser;
    const updated = students.find((s) => s.id === currentUser.profile.id);
    return updated ? { role: 'student', profile: updated } : currentUser;
  }, [currentUser, students]);

  const logout = useCallback(async () => {
    clearWarning();
    await signOutSession();
  }, [clearWarning, signOutSession]);

  const getEntryForDate = useCallback(
    (studentId: string, date: string) =>
      entries.find(
        (e) => e.studentId === studentId && e.date === date && getEntryTotalPages(e) > 0,
      ),
    [entries],
  );

  const getStudentStats = useCallback(
    (studentId: string, referenceDate: string = getTodayISO()) => {
      const student =
        students.find((s) => s.id === studentId) ??
        (syncedUser?.role === 'student' && syncedUser.profile.id === studentId
          ? syncedUser.profile
          : undefined);
      return student ? computeStudentStats(student, entries, referenceDate) : undefined;
    },
    [students, entries, syncedUser],
  );

  const value = useMemo<WirdContextValue>(
    () => ({
      currentUser: syncedUser,
      authLoading,
      firestoreBlocked,
      retryFirestoreSync,
      students,
      entries,
      login,
      logout,
      submitWirdEntry,
      updateStudentTarget,
      getEntryForDate,
      getStudentStats,
    }),
    [
      syncedUser,
      authLoading,
      firestoreBlocked,
      retryFirestoreSync,
      students,
      entries,
      login,
      logout,
      submitWirdEntry,
      updateStudentTarget,
      getEntryForDate,
      getStudentStats,
    ],
  );

  return <WirdContext.Provider value={value}>{children}</WirdContext.Provider>;
}

/** الطريقة الوحيدة لقراءة السياق من أي مكوّن */
export function useWird() {
  const ctx = useContext(WirdContext);
  if (!ctx) throw new Error('useWird must be used within WirdProvider');
  return ctx;
}

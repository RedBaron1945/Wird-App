/**
 * هوك إدارة جلسة المصادقة مع Firebase (تسجيل الدخول والخروج وتحديد الدور).
 * يتحقق من حالة تعطيل الحساب ويسجّل وقت آخر دخول للمستخدمين في Firestore.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  DEFAULT_STUDENT_TARGET,
  LINKED_STUDENTS,
  LINKED_SUPERVISORS,
  LINKED_SUPPORT_PROFILE,
  SUPERVISOR_UID,
  SUPPORT_UID,
  UNIFIED_TARGET_POLICY_VERSION,
} from '../data/linkedAccounts';
import { auth, db } from '../firebase';
import { cleanupLegacyAccountDoc, cleanupLegacyStudentDoc } from '../services/firestoreCleanup';
import { AuthUser } from '../types';
import { normalizeStudentDoc, normalizeSupervisorDoc } from '../utils/wirdNormalizers';

/** نتيجة محاولة تسجيل الدخول: نجحت أم لا، مع رسالة الخطأ إن وُجدت */
export interface LoginResult {
  ok: boolean;
  error?: string;
}

// الرسالة التي تظهر لصاحب الحساب المعطَّل بعد إخراجه تلقائيًا
const DISABLED_ACCOUNT_MESSAGE =
  'تم تعطيل هذا الحساب مؤقتًا من قِبل الدعم الفني. يرجى التواصل مع الإدارة.';
const REMOVED_ACCOUNT_MESSAGE = 'تم حذف هذا الحساب نهائيًا ولم يعد مرتبطًا بالتطبيق.';
const DEPRECATED_SUPERVISOR_UID = 'x5ic0kd5v4ehCC2kenFMkbN4NgA2';

// نحفظ هنا من سجّلنا له «آخر دخول» في هذه الجلسة حتى لا نكرر الكتابة في Firestore
const recordedLoginSessionUids = new Set<string>();

// يسجّل وقت آخر دخول في مستند الطالب أو المشرف (حساب الدعم الفني لا يُسجَّل)
async function recordUserLastLogin(user: AuthUser, force = false): Promise<void> {
  if (user.role === 'support') return;
  const uid = user.profile.id;
  if (!force && recordedLoginSessionUids.has(uid)) return;
  recordedLoginSessionUids.add(uid);

  const nowISO = new Date().toISOString();
  const primaryCol = user.role === 'supervisor' ? 'supervisors' : 'students';
  try {
    await setDoc(doc(db, primaryCol, uid), { lastLoginAt: nowISO }, { merge: true });
  } catch {
    // تجاهل إذا كانت قواعد الأمان أو الشبكة تمنع التحديث حاليًا
  }
}

// مفتاح في sessionStorage يمنع تكرار إنشاء مستندات الحسابات المرتبطة في نفس الجلسة
const LINKED_ENSURED_SESSION_KEY = 'wird_linked_ensured_v1';

// يضمن وجود مستند الحساب المرتبط في Firestore مرة واحدة لكل جلسة (للمشرف أو لأي طالب في القائمة المرتبطة)
export async function ensureLinkedAccountsInFirestore(
  activeUid: string,
  activeEmail: string,
): Promise<void> {
  const isLinkedSupervisor = activeUid === SUPERVISOR_UID;
  const linkedStudent = LINKED_STUDENTS[activeUid];
  if (!isLinkedSupervisor && !linkedStudent) {
    return;
  }
  try {
    if (sessionStorage.getItem(LINKED_ENSURED_SESSION_KEY) === activeUid) {
      return;
    }
  } catch {
    // تجاهل تعذر الوصول إلى sessionStorage
  }

  try {
    if (isLinkedSupervisor) {
      const supervisor = LINKED_SUPERVISORS[SUPERVISOR_UID];
      const payload = {
        id: SUPERVISOR_UID,
        name: supervisor.name,
        email: activeEmail || supervisor.email,
        title: supervisor.title,
        circle: supervisor.circle ?? '',
        role: 'supervisor',
      };

      const [supSnap, userSnap] = await Promise.all([
        getDoc(doc(db, 'supervisors', SUPERVISOR_UID)),
        getDoc(doc(db, 'users', SUPERVISOR_UID)),
      ]);

      if (!supSnap.exists()) {
        await setDoc(doc(db, 'supervisors', SUPERVISOR_UID), payload);
      } else {
        await cleanupLegacyAccountDoc(
          'supervisors',
          SUPERVISOR_UID,
          supSnap.data() as Record<string, unknown>,
        );
      }

      if (!userSnap.exists()) {
        await setDoc(doc(db, 'users', SUPERVISOR_UID), payload);
      } else {
        await cleanupLegacyAccountDoc(
          'users',
          SUPERVISOR_UID,
          userSnap.data() as Record<string, unknown>,
        );
      }
    }

    if (linkedStudent) {
      const studentRef = doc(db, 'students', activeUid);
      const studentSnap = await getDoc(studentRef);

      if (!studentSnap.exists()) {
        await setDoc(studentRef, {
          id: activeUid,
          name: linkedStudent.name,
          email: activeEmail || linkedStudent.email,
          circle: linkedStudent.circle,
          target: linkedStudent.target,
          targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
          role: 'student',
        });
      } else {
        const studentData = studentSnap.data() as Record<string, unknown>;
        await cleanupLegacyStudentDoc(activeUid, studentData);

        const currentName = typeof studentData.name === 'string' ? studentData.name.trim() : '';
        const currentCircle =
          typeof studentData.circle === 'string' ? studentData.circle.trim() : '';
        const updates: Record<string, unknown> = {};

        if (!currentName) updates.name = linkedStudent.name;
        if (!currentCircle && linkedStudent.circle) {
          updates.circle = linkedStudent.circle;
        }
        if (activeEmail && studentData.email !== activeEmail) {
          updates.email = activeEmail;
          updates.role = 'student';
        }
        if (studentData.targetPolicyVersion !== UNIFIED_TARGET_POLICY_VERSION) {
          updates.target = { ...DEFAULT_STUDENT_TARGET };
          updates.targetPolicyVersion = UNIFIED_TARGET_POLICY_VERSION;
        }

        if (Object.keys(updates).length > 0) {
          await setDoc(studentRef, updates, { merge: true });
        }
      }
    }

    try {
      sessionStorage.setItem(LINKED_ENSURED_SESSION_KEY, activeUid);
    } catch {
      // تجاهل تعذر الوصول إلى sessionStorage
    }
  } catch {
    // تجاهل إذا كانت قواعد الأمان تمنع الكتابة الأولية
  }
}

// يقرأ مستندًا واحدًا، ويرجع null بدل رمي خطأ إذا منعته قواعد الأمان أو الشبكة
async function fetchDocSafely(collectionName: string, uid: string) {
  try {
    return await getDoc(doc(db, collectionName, uid));
  } catch {
    return null;
  }
}

/**
 * يتعامل مع الحسابات «المرتبطة» المعروفة مسبقًا في src/data/linkedAccounts.ts:
 * الدعم الفني، المشرف الأساسي، والطلاب المسجّلون في LINKED_STUDENTS.
 * يرجع null إذا لم يكن المستخدم منهم، فنبحث عنه بعدها في Firestore.
 */
async function resolveLinkedAccountUser(uid: string, email: string): Promise<AuthUser | null> {
  if (uid === SUPPORT_UID) {
    return {
      role: 'support',
      profile: {
        ...LINKED_SUPPORT_PROFILE,
        email: email || LINKED_SUPPORT_PROFILE.email,
      },
    };
  }

  if (uid === SUPERVISOR_UID) {
    await ensureLinkedAccountsInFirestore(uid, email);
    const supSnap = await fetchDocSafely('supervisors', uid);
    const profile = supSnap?.exists()
      ? normalizeSupervisorDoc(uid, supSnap.data(), email)
      : { ...LINKED_SUPERVISORS[SUPERVISOR_UID], email };
    return { role: 'supervisor', profile };
  }

  const linkedStudent = LINKED_STUDENTS[uid];
  if (linkedStudent) {
    await ensureLinkedAccountsInFirestore(uid, email);
    const studentSnap = await fetchDocSafely('students', uid);
    const profile = studentSnap?.exists()
      ? normalizeStudentDoc(uid, studentSnap.data(), email)
      : { ...linkedStudent, email };
    return { role: 'student', profile };
  }

  return null;
}

/**
 * يحدد دور المستخدم بعد تسجيل الدخول بهذا الترتيب:
 * 1) الحسابات المرتبطة  2) مجموعة supervisors  3) مجموعة students  4) مجموعة users القديمة.
 * إن لم يوجد في أي منها يُعامل كطالب جديد. ويرجع أيضًا هل الحساب معطَّل أم لا.
 */
async function resolveAuthUserFromFirestore(
  fbUser: FirebaseUser,
): Promise<{ user: AuthUser; disabled: boolean; notice?: string }> {
  const uid = fbUser.uid;
  const email = (fbUser.email || '').toLowerCase();

  if (uid === DEPRECATED_SUPERVISOR_UID) {
    return {
      user: {
        role: 'supervisor',
        profile: {
          id: uid,
          name: '',
          email,
          title: '',
          circle: '',
          disabled: true,
        },
      },
      disabled: true,
      notice: REMOVED_ACCOUNT_MESSAGE,
    };
  }

  const linkedUser = await resolveLinkedAccountUser(uid, email);
  if (linkedUser) {
    const disabled = linkedUser.role !== 'support' && Boolean(linkedUser.profile.disabled);
    return { user: linkedUser, disabled };
  }

  const [supSnap, studentSnap, userSnap] = await Promise.all([
    fetchDocSafely('supervisors', uid),
    fetchDocSafely('students', uid),
    fetchDocSafely('users', uid),
  ]);

  if (supSnap?.exists()) {
    const data = supSnap.data();
    void cleanupLegacyAccountDoc('supervisors', uid, data as Record<string, unknown>);
    const profile = normalizeSupervisorDoc(uid, data, email);
    return {
      user: { role: 'supervisor', profile },
      disabled: Boolean(profile.disabled || userSnap?.data()?.disabled),
    };
  }

  if (studentSnap?.exists()) {
    const data = studentSnap.data();
    const profile = normalizeStudentDoc(uid, data, email);
    return {
      user: { role: 'student', profile },
      disabled: Boolean(profile.disabled || userSnap?.data()?.disabled),
    };
  }

  if (userSnap?.exists()) {
    const data = userSnap.data();
    void cleanupLegacyAccountDoc('users', uid, data as Record<string, unknown>);
    const isSupervisor = data.role === 'supervisor' || data.role === 'admin';
    if (isSupervisor) {
      const profile = normalizeSupervisorDoc(uid, data, email);
      return {
        user: { role: 'supervisor', profile },
        disabled: Boolean(profile.disabled),
      };
    }
    const profile = normalizeStudentDoc(uid, data, email);
    return {
      user: { role: 'student', profile },
      disabled: Boolean(profile.disabled),
    };
  }

  return {
    user: {
      role: 'student',
      profile: normalizeStudentDoc(
        uid,
        { name: fbUser.displayName || email.split('@')[0] || 'طالب', email },
        email,
      ),
    },
    disabled: false,
  };
}

/**
 * الهوك الرئيسي للجلسة: يراقب حالة الدخول في Firebase ويحوّلها إلى مستخدم بدوره (طالب/مشرف/دعم).
 * إذا كان الحساب معطَّلًا يُخرجه فورًا ويعرض رسالة توضيحية.
 */
export function useAuthSession() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    // يُستدعى عند فتح الموقع وعند كل تسجيل دخول أو خروج
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setAuthLoading(false);
        return;
      }

      try {
        const { user, disabled, notice } = await resolveAuthUserFromFirestore(fbUser);
        if (disabled) {
          await signOut(auth);
          setCurrentUser(null);
          setAuthNotice(notice ?? DISABLED_ACCOUNT_MESSAGE);
          return;
        }
        setAuthNotice(null);
        setCurrentUser(user);
        void recordUserLastLogin(user);
      } catch (err) {
        console.error('Error resolving user profile:', err);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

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
        const credential = await signInWithEmailAndPassword(auth, email, password);
        const { user, disabled, notice } = await resolveAuthUserFromFirestore(credential.user);
        if (disabled) {
          await signOut(auth);
          setCurrentUser(null);
          return { ok: false, error: notice ?? DISABLED_ACCOUNT_MESSAGE };
        }
        setAuthNotice(null);
        setCurrentUser(user);
        void recordUserLastLogin(user, true);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
        };
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // تجاهل أخطاء تسجيل الخروج الشبكية
    }
    setCurrentUser(null);
  }, []);

  return { currentUser, authLoading, authNotice, login, logout };
}

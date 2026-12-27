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
  BASAIR_STUDENTS,
  BASAIR_SUPERVISOR_UID,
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
import { BASAIR_SEED_DOC_ID } from '../services/seedLinkedStudents';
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

// يضمن وجود مستند الحساب المرتبط في Firestore مرة واحدة لكل جلسة (للمشرفين أو لأي طالب في القائمة المرتبطة)
export async function ensureLinkedAccountsInFirestore(
  activeUid: string,
  activeEmail: string,
): Promise<void> {
  const linkedSupervisor = LINKED_SUPERVISORS[activeUid];
  const linkedStudent = LINKED_STUDENTS[activeUid];
  if (!linkedSupervisor && !linkedStudent) {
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
    if (linkedSupervisor) {
      const payload = {
        id: activeUid,
        name: linkedSupervisor.name,
        email: activeEmail || linkedSupervisor.email,
        title: linkedSupervisor.title,
        circle: linkedSupervisor.circle ?? '',
        role: 'supervisor',
      };

      const [supSnap, userSnap] = await Promise.all([
        getDoc(doc(db, 'supervisors', activeUid)),
        getDoc(doc(db, 'users', activeUid)),
      ]);

      let allowCreateMissing = activeUid === SUPERVISOR_UID;
      if (!supSnap.exists() && activeUid === BASAIR_SUPERVISOR_UID) {
        const basairSeedSnap = await getDoc(doc(db, 'settings', BASAIR_SEED_DOC_ID));
        allowCreateMissing = !basairSeedSnap.exists();
      }

      if (!supSnap.exists()) {
        if (allowCreateMissing) {
          await setDoc(doc(db, 'supervisors', activeUid), payload);
        }
      } else {
        await cleanupLegacyAccountDoc(
          'supervisors',
          activeUid,
          supSnap.data() as Record<string, unknown>,
        );
      }

      if (!userSnap.exists()) {
        if (allowCreateMissing || supSnap.exists()) {
          await setDoc(doc(db, 'users', activeUid), payload);
        }
      } else {
        await cleanupLegacyAccountDoc(
          'users',
          activeUid,
          userSnap.data() as Record<string, unknown>,
        );
      }
    }

    if (linkedStudent) {
      const studentRef = doc(db, 'students', activeUid);
      const studentSnap = await getDoc(studentRef);

      // إذا حذف الدعم الفني مستند الطالب من Firestore لا نعيد إنشاءه تلقائيًا
      if (studentSnap.exists()) {
        const studentData = studentSnap.data() as Record<string, unknown>;
        await cleanupLegacyStudentDoc(activeUid, studentData);

        const currentName = typeof studentData.name === 'string' ? studentData.name.trim() : '';
        const hasCircleField = typeof studentData.circle === 'string';
        const updates: Record<string, unknown> = {};

        if (!currentName) updates.name = linkedStudent.name;
        if (!hasCircleField && linkedStudent.circle) {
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
      } else if (BASAIR_STUDENTS[activeUid]) {
        const basairSeedSnap = await getDoc(doc(db, 'settings', BASAIR_SEED_DOC_ID));
        if (!basairSeedSnap.exists()) {
          const email = activeEmail || linkedStudent.email;
          await Promise.all([
            setDoc(
              studentRef,
              {
                id: activeUid,
                name: linkedStudent.name,
                email,
                circle: linkedStudent.circle,
                target: { ...DEFAULT_STUDENT_TARGET },
                targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
                role: 'student',
              },
              { merge: true },
            ),
            setDoc(
              doc(db, 'users', activeUid),
              {
                id: activeUid,
                name: linkedStudent.name,
                email,
                circle: linkedStudent.circle,
                role: 'student',
              },
              { merge: true },
            ),
          ]);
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
 * يحدد دور المستخدم بعد تسجيل الدخول بهذا الترتيب:
 * 1) الدعم الفني والمشرف الأساسي  2) مجموعة supervisors  3) مجموعة students  4) مجموعة users القديمة.
 * إن نجحت القراءة ولم يوجد في أي منها فالحساب محذوف من الدعم الفني (لا يُعاد إنشاؤه).
 * وإن تعذّرت القراءة مؤقتًا يُستخدم ملف الطالب المرتبط إن وُجد. ويرجع أيضًا هل الحساب معطَّل أم لا.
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

  if (uid === SUPPORT_UID) {
    return {
      user: {
        role: 'support',
        profile: {
          ...LINKED_SUPPORT_PROFILE,
          email: email || LINKED_SUPPORT_PROFILE.email,
        },
      },
      disabled: false,
    };
  }

  const linkedSupervisor = LINKED_SUPERVISORS[uid];
  if (linkedSupervisor) {
    let allowLinkedSupervisor = true;
    if (uid === BASAIR_SUPERVISOR_UID) {
      const [existingSup, basairSeedSnap] = await Promise.all([
        fetchDocSafely('supervisors', uid),
        fetchDocSafely('settings', BASAIR_SEED_DOC_ID),
      ]);
      if (
        existingSup !== null &&
        !existingSup.exists() &&
        basairSeedSnap !== null &&
        basairSeedSnap.exists()
      ) {
        allowLinkedSupervisor = false;
      }
    }

    if (allowLinkedSupervisor) {
      await ensureLinkedAccountsInFirestore(uid, email);
      const supSnap = await fetchDocSafely('supervisors', uid);
      const profile = supSnap?.exists()
        ? normalizeSupervisorDoc(uid, supSnap.data(), email)
        : { ...linkedSupervisor, email };
      return {
        user: { role: 'supervisor', profile },
        disabled: Boolean(profile.disabled),
      };
    }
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

  // إذا نجحت القراءة من Firestore ولم يُعثر على أي مستند فهذا يعني أن الحساب محذوف من الدعم الفني
  // باستثناء طلاب حلقة «بصائر» الجدد قبل تشغيل دفعة التهيئة لأول مرة
  const allChecksSucceeded = supSnap !== null && studentSnap !== null && userSnap !== null;
  if (allChecksSucceeded) {
    const basairStudent = BASAIR_STUDENTS[uid];
    if (basairStudent) {
      const basairSeedSnap = await fetchDocSafely('settings', BASAIR_SEED_DOC_ID);
      if (basairSeedSnap !== null && !basairSeedSnap.exists()) {
        await ensureLinkedAccountsInFirestore(uid, email);
        return {
          user: { role: 'student', profile: { ...basairStudent, email } },
          disabled: false,
        };
      }
    }

    return {
      user: {
        role: 'student',
        profile: normalizeStudentDoc(uid, { name: '', email, circle: '' }, email),
      },
      disabled: true,
      notice: REMOVED_ACCOUNT_MESSAGE,
    };
  }

  // في حالة تعذر الوصول المؤقت لـ Firestore فقط نعود للملف المرتبط مؤقتًا
  const linkedStudent = LINKED_STUDENTS[uid];
  if (linkedStudent) {
    return {
      user: { role: 'student', profile: { ...linkedStudent, email } },
      disabled: false,
    };
  }

  return {
    user: {
      role: 'student',
      profile: normalizeStudentDoc(
        uid,
        { name: fbUser.displayName || email.split('@')[0] || 'طالب', email, circle: '' },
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

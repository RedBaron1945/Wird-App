/**
 * هوك جلسة المستخدم: تسجيل الدخول والخروج، ومعرفة «من هو المستخدم الحالي ودوره».
 *
 * التدفق:
 *  1) Firebase Auth يتحقق من البريد وكلمة المرور ويعطينا uid.
 *  2) نبحث عن ملف هذا الـ uid في Firestore لنعرف دوره (طالب/مشرف) وبياناته:
 *       الحسابات المرتبطة أولًا ← مجموعة users ← supervisors ← students.
 *     وإن لم نجد شيئًا نعامله كطالب جديد.
 *  3) onAuthStateChanged يُبقي الجلسة محفوظة بعد إعادة تحميل الصفحة.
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
  LINKED_STUDENTS,
  LINKED_SUPERVISORS,
  STUDENT_ANMAR_UID,
  SUPERVISOR_UID,
} from '../data/linkedAccounts';
import { auth, db } from '../firebase';
import { AuthUser } from '../types';
import { normalizeStudentDoc, normalizeSupervisorDoc } from '../utils/wirdNormalizers';

export interface LoginResult {
  ok: boolean;
  error?: string;
}

const LOGIN_ERROR = 'البريد الإلكتروني أو كلمة المرور غير صحيحة';

/** يقرأ مستندًا، ويُرجع null بدل رمي خطأ (مثلًا إن منعت قواعد الأمان القراءة) */
async function fetchDocSafely(collectionName: string, uid: string) {
  try {
    return await getDoc(doc(db, collectionName, uid));
  } catch {
    return null;
  }
}

/**
 * يُنشئ مستندات الحسابات المرتبطة في Firestore إن لم تكن موجودة (عند أول دخول).
 * أي فشل هنا نتجاهله، لأن التطبيق يعمل بالبيانات الاحتياطية في linkedAccounts.
 */
async function ensureLinkedAccountsInFirestore(uid: string, email: string): Promise<void> {
  try {
    if (uid === SUPERVISOR_UID) {
      const supervisor = LINKED_SUPERVISORS[SUPERVISOR_UID];
      const payload = { ...supervisor, email: email || supervisor.email, role: 'supervisor' };
      await setDoc(doc(db, 'supervisors', uid), payload, { merge: true });
      await setDoc(doc(db, 'users', uid), payload, { merge: true });
    }

    const anmar = LINKED_STUDENTS[STUDENT_ANMAR_UID];
    const anmarRef = doc(db, 'students', STUDENT_ANMAR_UID);
    const anmarSnap = await getDoc(anmarRef);

    if (!anmarSnap.exists()) {
      // إنشاء ملف الطالب التجريبي لأول مرة
      const anmarEmail = uid === STUDENT_ANMAR_UID ? email : anmar.email;
      await setDoc(anmarRef, { ...anmar, email: anmarEmail, role: 'student' }, { merge: true });
    } else if (uid === STUDENT_ANMAR_UID && email) {
      // تحديث بريد الطالب عند دخوله بنفسه
      await setDoc(anmarRef, { name: anmar.name, email, role: 'student' }, { merge: true });
    }
  } catch {
    // قواعد الأمان قد تمنع الكتابة؛ لا مشكلة
  }
}

/** للحسابات المرتبطة: نضمن وجود مستنداتها ثم نقرأ ملفها (أو نستخدم البيانات الاحتياطية) */
async function resolveLinkedAccountUser(uid: string, email: string): Promise<AuthUser | null> {
  if (uid !== SUPERVISOR_UID && uid !== STUDENT_ANMAR_UID) return null;

  await ensureLinkedAccountsInFirestore(uid, email);

  if (uid === SUPERVISOR_UID) {
    const snap = await fetchDocSafely('supervisors', uid);
    const profile = snap?.exists()
      ? normalizeSupervisorDoc(uid, snap.data(), email)
      : { ...LINKED_SUPERVISORS[uid], email };
    return { role: 'supervisor', profile };
  }

  const snap = await fetchDocSafely('students', uid);
  const profile = snap?.exists()
    ? normalizeStudentDoc(uid, snap.data(), email)
    : { ...LINKED_STUDENTS[uid], email };
  return { role: 'student', profile };
}

/** يحدد دور المستخدم وملفه انطلاقًا من حساب Firebase */
async function resolveAuthUser(fbUser: FirebaseUser): Promise<AuthUser> {
  const uid = fbUser.uid;
  const email = (fbUser.email || '').toLowerCase();

  const linkedUser = await resolveLinkedAccountUser(uid, email);
  if (linkedUser) return linkedUser;

  // مجموعة users فيها حقل role يحدد الدور
  const userSnap = await fetchDocSafely('users', uid);
  if (userSnap?.exists()) {
    const data = userSnap.data();
    return data.role === 'supervisor' || data.role === 'admin'
      ? { role: 'supervisor', profile: normalizeSupervisorDoc(uid, data, email) }
      : { role: 'student', profile: normalizeStudentDoc(uid, data, email) };
  }

  const supervisorSnap = await fetchDocSafely('supervisors', uid);
  if (supervisorSnap?.exists()) {
    return {
      role: 'supervisor',
      profile: normalizeSupervisorDoc(uid, supervisorSnap.data(), email),
    };
  }

  const studentSnap = await fetchDocSafely('students', uid);
  if (studentSnap?.exists()) {
    return { role: 'student', profile: normalizeStudentDoc(uid, studentSnap.data(), email) };
  }

  // مستخدم جديد بلا أي مستند: نعتبره طالبًا
  const name = fbUser.displayName || email.split('@')[0] || 'طالب';
  return { role: 'student', profile: normalizeStudentDoc(uid, { name, email }, email) };
}

export function useAuthSession() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true); // true حتى نعرف هل يوجد مستخدم محفوظ

  // يستعيد الجلسة تلقائيًا عند فتح التطبيق، ويتابع أي تغيّر في حالة الدخول
  useEffect(() => {
    return onAuthStateChanged(auth, async (fbUser) => {
      try {
        setCurrentUser(fbUser ? await resolveAuthUser(fbUser) : null);
      } catch (err) {
        console.error('Error resolving user profile:', err);
      } finally {
        setAuthLoading(false);
      }
    });
  }, []);

  const login = useCallback(
    async (emailInput: string, passwordInput: string): Promise<LoginResult> => {
      const email = emailInput.trim().toLowerCase();
      const password = passwordInput.trim();
      if (!email || !password) return { ok: false, error: LOGIN_ERROR };

      try {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        setCurrentUser(await resolveAuthUser(credential.user));
        return { ok: true };
      } catch {
        return { ok: false, error: LOGIN_ERROR };
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // نتجاهل أخطاء الشبكة؛ نُخرج المستخدم محليًا على أي حال
    }
    setCurrentUser(null);
  }, []);

  return { currentUser, authLoading, login, logout };
}

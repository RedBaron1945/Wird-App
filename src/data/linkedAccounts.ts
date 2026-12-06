/**
 * الحسابات «المرتبطة» مسبقًا: حساب المشرف وحساب طالب تجريبي معروفان بمعرّفهما (uid).
 *
 * تُستخدم هذه البيانات كقيم احتياطية إن لم تكن مستنداتهم موجودة بعد في Firestore،
 * وتُنشأ مستنداتهم تلقائيًا عند أول دخول (انظر ensureLinkedAccountsInFirestore).
 *
 * مهم: SUPERVISOR_UID يجب أن يطابق المعرّف المكتوب في firestore.rules،
 * لأن القواعد تعطي صلاحيات المشرف لهذا المعرّف فقط.
 */
import { StudentProfile, SupervisorProfile } from '../types';

export const SUPERVISOR_UID = 'x5ic0kd5v4ehCC2kenFMkbN4NgA2';
export const STUDENT_ANMAR_UID = 'Wod8sKAzS0YzCfdj93TmTXojLRk1';

export const LINKED_SUPERVISORS: Record<string, SupervisorProfile> = {
  [SUPERVISOR_UID]: {
    id: SUPERVISOR_UID,
    name: 'الشيخ يوسف الأحمدي',
    email: '',
    title: 'مشرف الحلقة',
  },
};

export const LINKED_STUDENTS: Record<string, StudentProfile> = {
  [STUDENT_ANMAR_UID]: {
    id: STUDENT_ANMAR_UID,
    name: 'أنمار أحمد',
    email: '',
    currentSurah: 'سورة البقرة',
    target: {
      totalHifzPages: 20,
      totalReviewPages: 120,
    },
  },
};

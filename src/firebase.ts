/**
 * الاتصال بمشروع Firebase: يصدّر auth (تسجيل الدخول) و db (قاعدة البيانات Firestore).
 * مفتاح apiKey هنا ليس سرًّا؛ هو معرّف المشروع فقط، والحماية الحقيقية في ملف firestore.rules.
 */
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyDoo702wf6BcdpznrY7TBZascFoPsH5lh4',
  authDomain: 'wird-app-6e2d2.firebaseapp.com',
  projectId: 'wird-app-6e2d2',
  storageBucket: 'wird-app-6e2d2.firebasestorage.app',
  messagingSenderId: '1030101217335',
  appId: '1:1030101217335:web:230d36564b2de5586b4fb2',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  // Long Polling (طلبات HTTP متكررة) بدل WebSockets لأنه أكثر استقرارًا في بعض الشبكات
  experimentalForceLongPolling: true,
});

/** نوع عملية Firestore (يُكتب في رسالة التحذير لتسهيل معرفة سبب الفشل) */
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

/**
 * يطبع في الـ Console تحذيرًا مفصّلًا عند فشل عملية Firestore:
 * نوع العملية والمسار وبيانات المستخدم الحالي، لتسهيل تتبّع أخطاء قواعد الأمان.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): void {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('Firestore operation warning:', JSON.stringify(errInfo));
}

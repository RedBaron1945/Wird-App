/**
 * تهيئة Firebase: نحتاج خدمتين فقط
 *  - auth: تسجيل الدخول بالبريد وكلمة المرور (Firebase Authentication)
 *  - db:   قاعدة البيانات (Cloud Firestore)
 *
 * مفتاح الويب (apiKey) معرّف عام وليس سرًّا؛ الحماية الفعلية تأتي من ملف firestore.rules.
 */
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';

const app = initializeApp({
  apiKey: 'AIzaSyDoo702wf6BcdpznrY7TBZascFoPsH5lh4',
  authDomain: 'wird-app-6e2d2.firebaseapp.com',
  projectId: 'wird-app-6e2d2',
  storageBucket: 'wird-app-6e2d2.firebasestorage.app',
  messagingSenderId: '1030101217335',
  appId: '1:1030101217335:web:230d36564b2de5586b4fb2',
});

export const auth = getAuth(app);

// Long Polling (طلبات HTTP متكررة) بدل WebSockets لأنه أكثر استقرارًا في بعض الشبكات
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
});

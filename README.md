# ورد — Wird

منصة ويب لمتابعة الورد القرآني اليومي في حلقات التحفيظ.
A web app for tracking daily Quran memorization (wird) in Quran circles.

## الأدوار

| الدور | ماذا يفعل |
|---|---|
| **الطالب** | يسجّل وِرده اليومي (الحفظ، الضبط، المراجعة الكبرى، الصغرى) باختيار الآيات من صفحة المصحف، ويتابع إنجازه وسجل أيامه |
| **المشرف** | يتابع طلاب حلقته: الترتيب، ومن لم يسجّل، وجدول كل طالب، ويحدد الأهداف اليومية |
| **الدعم الفني (IT)** | يدير الحسابات والحلقات، ومهلة التسجيل الأسبوعية، والإشعارات، والنشاط والنسخ الاحتياطي |

## التقنيات

React 19 · TypeScript · Vite · Tailwind CSS 4 · Firebase (Auth + Firestore + Cloud Messaging) · PWA · Cloudflare Worker (للإشعارات والتذكير اليومي) · Quran.com API

## التشغيل محليًا

يحتاج **Node.js 20.19 أو أحدث**.

```bash
npm install
npm run dev
```

ثم افتح `http://localhost:3000`.

| الأمر | الوظيفة |
|---|---|
| `npm run dev` | تشغيل نسخة التطوير |
| `npm run build` | بناء نسخة النشر في `dist/` |
| `npm run preview` | معاينة نسخة النشر |
| `npm run lint` | فحص الأنواع (TypeScript) |
| `npm run format` | تنسيق الكود بـ Prettier |

### متغيرات البيئة

انسخ `.env.example` إلى `.env.local` واملأ القيم (كلها اختيارية للتشغيل الأساسي؛ مطلوبة للإشعارات):

- `VITE_FIREBASE_VAPID_KEY`: مفتاح Web Push من Firebase Console
- `VITE_PUSH_WORKER_URL`: رابط Cloudflare Worker بعد نشره
- `VITE_PUBLIC_APP_URL`: رابط موقعك (لوسوم معاينة الروابط)

## النشر

**الموقع (Cloudflare):** Build command `npm run build` · Output directory `dist`.

**قواعد الأمان:** انسخ محتوى `firestore.rules` إلى Firebase Console ← Firestore Database ← Rules ← Publish.

**Worker الإشعارات:** راجع التعليقات في أعلى `cloudflare-worker/worker.js` (المتغيرات والأسرار المطلوبة)، ثم انشره من مجلد `cloudflare-worker` بأداة `wrangler deploy`.

## معرّفات ثابتة مهمة

معرّف حساب الدعم (`SUPPORT_UID`) والمشرف الأصلي (`SUPERVISOR_UID`) مكتوبان في **ثلاثة أماكن يجب أن تتطابق**:

1. `src/data/linkedAccounts.ts`
2. `firestore.rules`
3. `cloudflare-worker/worker.js`

## هيكل المشروع

```
src/
├── types/        شكل البيانات (الأنواع)
├── utils/        دوال الحساب والتنسيق النقية (الإحصاءات، التواريخ، المهلة، النسخ الاحتياطي)
├── services/     الاتصال بالخارج (Quran.com، التخزين المحلي، إشعارات الويب، تنظيف Firestore)
├── data/         الحسابات المرتبطة والمعرّفات الثابتة
├── hooks/        منطق React (الجلسة، المزامنة، المصحف، الإشعارات، إدارة الدعم)
├── context/      المخزن المشترك للبيانات (WirdContext)
└── components/
    ├── auth/        شاشة الدخول
    ├── common/      مكوّنات مشتركة
    ├── student/     واجهة الطالب
    ├── supervisor/  واجهة المشرف
    └── support/     واجهة الدعم الفني
```

للشرح التفصيلي راجع [`PROJECT_GUIDE.md`](PROJECT_GUIDE.md).

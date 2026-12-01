# ورد

منصة عربية (RTL) لمتابعة الورد القرآني اليومي للطلاب والمشرفين: تسجيل الحفظ والضبط والمراجعة الكبرى والصغرى، ومتابعة الإنجاز والأهداف.

## الأدوار

- **الطالب:** تسجيل وِرده اليومي بنطاق آيات من المصحف، وتحديد أهدافه، ومتابعة إنجازه.
- **المشرف:** متابعة جميع الطلاب وإنجازهم وأهدافهم وسجلات وردهم.

## التقنيات

- React 19 و TypeScript
- Vite و Tailwind CSS 4
- Firebase: المصادقة وقاعدة بيانات Firestore
- واجهة Quran.com لجلب السور والآيات
- أيقونات lucide-react

## التشغيل محليًا

المتطلبات: Node.js 20 أو أحدث.

```bash
npm install
npm run dev
```

يعمل التطبيق على `http://localhost:3000`.

## الأوامر

| الأمر | الوظيفة |
| --- | --- |
| `npm run dev` | تشغيل خادم التطوير |
| `npm run build` | بناء النسخة النهائية في مجلد `dist` |
| `npm run preview` | معاينة النسخة المبنية |
| `npm run lint` | فحص الأنواع عبر TypeScript |

## هيكل المشروع

```
src/
  components/   الدخول ولوحة الطالب ولوحة المشرف ونوافذ الورد والأهداف
  context/      سياق الورد والمصادقة والمزامنة
  data/         دوال التنسيق والبيانات المساعدة
  services/     الاتصال بواجهة Quran.com
  firebase.ts   تهيئة Firebase
  types.ts      الأنواع المشتركة
public/assets/  شعار التطبيق
firestore.rules قواعد أمان Firestore
```

## إعداد Firebase

إعدادات Firebase للويب في `src/firebase.ts`. مفتاح الويب معرّف عام وليس سرًّا، والحماية الفعلية تأتي من `firestore.rules`. انشر القواعد بعد أي تعديل:

```bash
firebase deploy --only firestore:rules
```

حساب المشرف محدد بمعرّفه في `SUPERVISOR_UID` داخل `src/context/WirdContext.tsx` وفي `firestore.rules`، ويجب أن يتطابقا.

## النشر

شغّل `npm run build` ثم ارفع محتوى `dist/` على أي استضافة ثابتة.

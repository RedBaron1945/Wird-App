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
- vite-plugin-pwa لتطبيق الويب التقدمي
- أيقونات lucide-react

## التشغيل محليًا

المتطلبات: Node.js 20.19 أو أحدث (أو 22.12 فأحدث).

```bash
npm install
npm run dev
```

يعمل التطبيق على `http://localhost:3000`. التطبيق قابل للتثبيت على الجوال كتطبيق ويب تقدمي (PWA).

## الأوامر

| الأمر | الوظيفة |
| --- | --- |
| `npm run dev` | تشغيل خادم التطوير |
| `npm run build` | بناء النسخة النهائية في مجلد `dist` |
| `npm run preview` | معاينة النسخة المبنية |
| `npm run lint` | فحص الأنواع عبر TypeScript |
| `npm run format` | تنسيق الكود تلقائيًا عبر Prettier |

## هيكل المشروع

> للشرح التفصيلي لطريقة عمل التطبيق وتدفّق البيانات راجع [`PROJECT_GUIDE.md`](PROJECT_GUIDE.md).

```
src/
  main.tsx        نقطة البداية (تسجيل Service Worker ورسم التطبيق)
  App.tsx         يختار الشاشة: تحميل / دخول / لوحة الطالب / لوحة المشرف
  firebase.ts     تهيئة Firebase (auth و db)
  types/          الأنواع المشتركة وثوابت فئات الورد الأربع (WIRD_CATEGORIES)
  context/        WirdContext: يجمع الدخول والمزامنة ويقدّمها لكل المكوّنات عبر useWird()
  hooks/
    useAuthSession    تسجيل الدخول والخروج وتحديد دور المستخدم
    useFirestoreSync  المزامنة اللحظية مع Firestore والحفظ والعمل بدون إنترنت
    useMushafRange    منطق اختيار نطاق الآيات من المصحف
    useToast          رسالة التأكيد المؤقتة
    usePWAInstall     تثبيت التطبيق على الجهاز
  services/
    quranApi      واجهة Quran.com وحساب عدد الصفحات من عدد الأسطر
    localCache    التخزين المحلي والسجلات المعلّقة
  utils/
    wirdStats       الإحصاءات (الصفحات، النسب، الأسابيع، التقويم)
    wirdFormat      تنسيق التواريخ والأرقام ونطاقات الآيات
    wirdNormalizers تحويل مستندات Firestore إلى أنواع التطبيق
  data/           linkedAccounts: الحسابات المرتبطة افتراضيًا
  components/
    auth/         شاشة الدخول
    common/       مكوّنات مشتركة (الترويسة، التنبيهات، مؤشرات التقدم، زر التثبيت)
    student/      لوحة الطالب ونافذة التسجيل واختيار نطاق المصحف والتقويم
    supervisor/   لوحة المشرف وتبويباتها (الترتيب، من لم يسجل، الاستعلام، الأهداف)
public/           أيقونات PWA وصور المشاركة وشعار التطبيق
firestore.rules   قواعد أمان Firestore
```

## إعداد Firebase

إعدادات Firebase للويب في `src/firebase.ts`. مفتاح الويب معرّف عام وليس سرًّا، والحماية الفعلية تأتي من `firestore.rules`. انشر القواعد بعد أي تعديل:

```bash
firebase deploy --only firestore:rules
```

حساب المشرف محدد بمعرّفه في `SUPERVISOR_UID` داخل `src/data/linkedAccounts.ts` وفي `firestore.rules`، ويجب أن يتطابقا.

## النشر

```bash
APP_URL=https://your-domain.com npm run build
```

ثم ارفع محتوى `dist/` على أي استضافة ثابتة. المتغير `APP_URL` اختياري: عند ضبطه يستبدل البناء عنوان المعاينة القديم داخل `index.html` (وسوم المشاركة `og:` و`canonical`) بعنوان موقعك الفعلي، وإن تركته فارغًا بقيت الوسوم تشير إلى عنوان المعاينة القديم.

/**
 * الحسابات المرتبطة مسبقًا: معرّف الدعم الفني والمشرفون وطلاب الحلقات المرتبطة («تكوين النسيم» و«بصائر»).
 * || تُستخدم كبيانات احتياطية عند الدخول (إن لم تُنشأ مستنداتهم في Firestore بعد)،
 * ولإنشاء هذه المستندات تلقائيًا عند أول دخول.
 * || مهم: SUPPORT_UID و SUPERVISOR_UID و BASAIR_SUPERVISOR_UID مكتوبة أيضًا في firestore.rules،
 * و SUPPORT_UID و SUPERVISOR_UID في cloudflare-worker/worker.js، ويجب أن تتطابق القيم.
 */
import { StudentProfile, StudentTarget, SupervisorProfile, SupportProfile } from '../types';

export const SUPPORT_UID = 'lSInGaCCBYaIs78ixqdmn7woXdu2';
// مشرف حلقة «تكوين النسيم»
export const SUPERVISOR_UID = 'YBmWBJx8zMftVQ0CvwMvrC0y6jj2';
// مشرف حلقة «بصائر»
export const BASAIR_SUPERVISOR_UID = 'XZsnEvtEdPYmbifBxozAMxhT0oD2';
export const STUDENT_ANMAR_UID = 'Wod8sKAzS0YzCfdj93TmTXojLRk1';

export const TAKWEEN_NASEEM_CIRCLE = 'تكوين النسيم';
export const BASAIR_CIRCLE = 'بصائر';

// رقم «سياسة الأهداف»: إن اختلف عن المحفوظ في ملف الطالب، يُعاد ضبط هدفه إلى DEFAULT_STUDENT_TARGET
export const UNIFIED_TARGET_POLICY_VERSION = 'unified_1_20_15_v1';

/** الهدف اليومي الافتراضي: صفحة حفظ + 20 كبرى + 15 صغرى */
export const DEFAULT_STUDENT_TARGET: StudentTarget = {
  totalHifzPages: 1,
  dabtPages: 0,
  majorReviewPages: 20,
  minorReviewPages: 15,
  totalReviewPages: 35,
};

export const LINKED_SUPPORT_PROFILE: SupportProfile = {
  id: SUPPORT_UID,
  name: 'الدعم الفني',
  email: '',
  title: 'إدارة النظام والدعم الفني',
};

export const LINKED_SUPERVISORS: Record<string, SupervisorProfile> = {
  [SUPERVISOR_UID]: {
    id: SUPERVISOR_UID,
    name: 'الشيخ يوسف الأحمدي',
    email: '',
    title: 'مشرف الحلقة',
    circle: TAKWEEN_NASEEM_CIRCLE,
  },
  [BASAIR_SUPERVISOR_UID]: {
    id: BASAIR_SUPERVISOR_UID,
    name: 'محمد أشرف',
    email: '',
    title: 'مشرف الحلقة',
    circle: BASAIR_CIRCLE,
  },
};

const TAKWEEN_NASEEM_ROSTER: readonly [uid: string, name: string][] = [
  [STUDENT_ANMAR_UID, 'أنمار أحمد'],
  ['e5KZzaA6DVW629bfnziiWwCj7Av2', 'أسامة باحشوان'],
  ['uBBQW5OpSoWlDTTfM9gEzoYMNln2', 'بندر جوهر'],
  ['0SlvqkWwoIbbpArQYB0SF8DRf5f2', 'عبدالرحمن السيد'],
  ['QCOp8G6dmLTnRS37pOkV4hmREA83', 'عبدالقادر الزمهري'],
  ['tTFfEdiWMQdehJbjjflQxqJWWo13', 'عصام الجعدبي'],
  ['3l8sEXQ9VbTQFJq2gKj4GalnpgR2', 'علي باطهف'],
  ['V3GEmZxknfYYHeB1CbpqP24t4sB2', 'علي نور'],
  ['KS7FAhtfHkUDeZxyMWyovMxK2uA3', 'عمر سراج'],
  ['oBDvHCYyo8h8ISW2FmRuxxENPrv2', 'فيصل علي'],
  ['xtP3Qg6JGXMdzh8qhg7BsJV2CyY2', 'مؤيد العمودي'],
  ['eWDhbdrFtYbjDLwMWicKFZj4L8n1', 'محمد المطيري'],
  ['qYJT8taP56bearO6M4d1tZljPRx1', 'محمد علي'],
  ['IztO4rUAQRTz7cQ6HxT0t1bbXw72', 'مشاري نوشي'],
  ['PddY98d48ZX0A9DEnc4qsNoPV7H2', 'يزيد باطويل'],
  ['0wjnP53AJoaXp2ps2lTx1RpqQnc2', 'يوسف قطان'],
  ['oXxmiSkunfPA1FMBkbj0tjQOkla2', 'عبدالرحمن قطان'],
  ['1kfFStw2RpUxMnd8uNfOm7FbML83', 'أحمد بخاري'],
  ['ZFNOMOvJdDfnbjp02zaEZBtXDXO2', 'المهند بن شامس'],
  ['zcCD3qYeuOaLtG4E2ySXQmJetDb2', 'تركي الشمراني'],
  ['hCErPCR3Z2MrVWH6BKM4vTME4E43', 'تركي اليافعي'],
  ['Vkd2ogHwWZPaNAgsUj7agwvIzrh1', 'حمد كشميم'],
  ['lXQV8uxRWpZY807a1W7KX9rI5su1', 'راشد الغامدي'],
  ['bX9IwXfyn1QgBi0uXUz8Bji3Pc83', 'راكان السلمي'],
  ['n8r0HgX5yOTi56on8lzsLyBdSJv1', 'عبدالرحمن خيار'],
  ['pj60vKhl0OU4fbjvSyxLpvqRoat1', 'عبدالرحمن قصاب'],
  ['tirFEZylbNOqNBbPmXg0ilsbpmt2', 'عمر عصفور'],
  ['6VLalTLu56PIwvTd313PSr7YAOf1', 'فهد فتحي'],
  ['xa0Fa649ozQZabdDGJvHKpY2qr33', 'قصي الشيخ'],
  ['cSghIpEfByMCH1VgZifEuKTyURm1', 'محمد ادريس'],
  ['r4sCEQRFJORJ91h1xPOHyxnpM9o2', 'أحمد الزهراني'],
  ['BM6Wq0wTGHa4hVUDV6eL3FebCcR2', 'زياد كيال'],
  ['cGP8gBYZesbUMRhLN1kFN7DOGZ43', 'سليمان قطان'],
  ['TTxNDZh6GtT2EtABcpwXkuXFDnh1', 'صهيب الصارم'],
  ['ZmB7vsElWJZQChRaKsnm0Of4Hgg1', 'عمار بادحدوح'],
  ['sVy6vMMeXkan27FVKcqjwGPkB3N2', 'عمر الزهراني'],
  ['PTLMfDWYIHXVXs7ZnImDjcfsFYs1', 'مازن الشمراني'],
  ['9FhxGTnDKTTpdxo1Nrzn7yoivR52', 'محمد الشرعبي'],
  ['ZdeIidlQQ9eJLXSm1Lh8CU1ZNMZ2', 'محمد باسويدان'],
  ['t9j4bgX3YVbkUy7EpZdY9SS1G4A3', 'منصور الطميحي'],
  ['MqEzLOgoQwUdnrFAc0jTxvj7xHe2', 'يوسف برناوي'],
  ['Cens6eKvcYOGNWSnFo0Ktnr4f6y1', 'البراء الشريف'],
  ['LDA37qnL6CSXD986Q3IXNYvQg9l1', 'خالد ابو بكر'],
  ['ehGSMdH1SSVnLUiVYEs6KI57IYA2', 'سالم باطرفي'],
  ['0nJxFdz4Ozep0Oe8dEWamw7qGK03', 'سلمان العمودي'],
  ['okS1wyRnBbYA5j5kx1sSFXuND0D2', 'طاهر العجيلي'],
  ['oSc6a3LKS6Nfl9svWAPdLL0Rp4F3', 'عادل باعظيم'],
  ['YZmLhzAwCeM8Cr56GzeG2nQD5fq1', 'عبدالفتاح هوسي'],
  ['GcuagE8ulCY4DKOajAjYhEX3fnp2', 'عبدالله باشراحيل'],
  ['bnZquk9nhugwU2y6be55NZSBQNQ2', 'علي اليافعي'],
  ['sMupJiAGarXpVVqzRxCNghcZQy33', 'محمد العصيري'],
  ['RquN1D4TJVYMgPxUHcD8zVuCMPz1', 'محمود العبسي'],
  ['pEMJGAwNurODgVar5YevhRsRMPv2', 'مهند العمودي'],
  ['L5zPnQSEGmaOTcHo0k4ogSA9B7a2', 'يوسف اليافعي'],
];

/** ملفات طلاب الحلقة المرتبطين، تُبنى من القائمة أعلاه بالهدف الافتراضي */
const BASAIR_ROSTER: readonly [uid: string, name: string][] = [
  ['DODDzC3LgqPpliO4htA9JnbZekY2', 'احمد بن سهل'],
  ['2RLPp2a4l2UTljaGXOC4gizPMmg1', 'يزن فلمبان'],
  ['gKfofx0vrHWaVwCLcuYnTSxmRY23', 'عبدالله طارق'],
  ['1KOI772GZNYtCS7qLXgxqoYQ8Ay1', 'هاشم عبدالله'],
  ['SJzt7ldjg1WYvGrHbDe5vmQ8FiZ2', 'محمد اليافعي'],
  ['loRGajY17yRPd3E3sBxQq9GGuGY2', 'عثمان عسكر'],
  ['ZKe6eePWncVO9DntEAIR4epdTMy2', 'علي عسكر'],
  ['wZF0LVyMPIPqFRgjNKVXztvz8lt1', 'يوسف العليمي'],
  ['gO48fwIK5pXDA70ouUakKlYMX8b2', 'عبدالرحمن باشميل'],
  ['AJS5JXyRzyNf2mDjIgq82mp3Rf83', 'يوسف الصباحي'],
  ['TODXPpPcO6RLw8gPp5Vw9k5FVZj2', 'يزن زكريا'],
  ['CveRf0ljtlVXM9jPijTeKZLGdKX2', 'عبدالعزيز ساري'],
  ['Dk6A3HoND9TAgtpqDLv9h4kCKFo1', 'محمد جهاد'],
  ['tOwB3FFoEybjiLFwk0l5hkLPvA73', 'احمد جهاد'],
  ['59bqA3ALJSSUy5ds06WIrubYoTy1', 'إبراهيم عيدروس'],
  ['GPx8219bofUieg1f5RSBlt6POTK2', 'عبدالعزيز إسحاق'],
  ['YdbhyKv7lTVBmnCvzLHgbgpmU1A3', 'عبيدة وائل'],
  ['8pgnj6tB9hTGsNUL9uPUGepJOZh1', 'عمر وائل'],
  ['oKuIXAxGvFWbaib3ta0AJY9zDhn1', 'عبدالرحمن الزهراوي'],
  ['loMdNiIomXV3hU19kWtJ3kj0XRH3', 'صادق عباد'],
];

function buildCircleStudentsMap(
  roster: readonly [uid: string, name: string][],
  circle: string,
): Record<string, StudentProfile> {
  return Object.fromEntries(
    roster.map(([id, name]) => [
      id,
      {
        id,
        name,
        email: '',
        circle,
        target: { ...DEFAULT_STUDENT_TARGET },
        targetPolicyVersion: UNIFIED_TARGET_POLICY_VERSION,
      },
    ]),
  );
}

export const TAKWEEN_STUDENTS: Record<string, StudentProfile> = buildCircleStudentsMap(
  TAKWEEN_NASEEM_ROSTER,
  TAKWEEN_NASEEM_CIRCLE,
);

export const BASAIR_STUDENTS: Record<string, StudentProfile> = buildCircleStudentsMap(
  BASAIR_ROSTER,
  BASAIR_CIRCLE,
);

export const LINKED_STUDENTS: Record<string, StudentProfile> = {
  ...TAKWEEN_STUDENTS,
  ...BASAIR_STUDENTS,
};

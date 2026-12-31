/**
 * قائمة المشرفين الفرعيين في حلقة «تكوين النسيم» (واجهة المشرف العام - الشيخ يوسف الأحمدي)
 * والتوزيع الافتراضي للطلبة عليهم، مع مطابقة دقيقة بالمعرّف والاسم العربي الموحّد.
 */

export interface SubSupervisorDefinition {
  id: string;
  name: string;
}

export const TAKWEEN_SUB_SUPERVISORS: readonly SubSupervisorDefinition[] = [
  { id: 'yousef-bamusa', name: 'يوسف باموسى' },
  { id: 'akram-alalawi', name: 'أكرم العلاوي' },
  { id: 'bassam-saad', name: 'بسام سعد' },
  { id: 'mohammed-almaqtari', name: 'محمد المقطري' },
  { id: 'abdulrahman-bawazir', name: 'عبد الرحمن باوزير' },
] as const;

export const TAKWEEN_SUB_SUPERVISOR_NAMES: readonly string[] = TAKWEEN_SUB_SUPERVISORS.map(
  (s) => s.name,
);

// توحيد الاسم العربي للمطابقة الدقيقة رغم اختلاف الهمزات أو التاء المربوطة أو المسافة بعد «عبد»
export function normalizeArabicPersonName(name: string): string {
  return name
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\bعبد\s+/g, 'عبد')
    .replace(/\s+/g, ' ');
}

// الربط الافتراضي بمعرّفات الطلاب الثابتة (UIDs)
const DEFAULT_SUB_SUPERVISOR_BY_UID: Record<string, string> = {
  // يوسف باموسى
  oSc6a3LKS6Nfl9svWAPdLL0Rp4F3: 'يوسف باموسى', // عادل باعظيم
  PddY98d48ZX0A9DEnc4qsNoPV7H2: 'يوسف باموسى', // يزيد باطويل
  Vkd2ogHwWZPaNAgsUj7agwvIzrh1: 'يوسف باموسى', // حمد كشميم
  TTxNDZh6GtT2EtABcpwXkuXFDnh1: 'يوسف باموسى', // صهيب الصارم
  r4sCEQRFJORJ91h1xPOHyxnpM9o2: 'يوسف باموسى', // أحمد الزهراني
  sMupJiAGarXpVVqzRxCNghcZQy33: 'يوسف باموسى', // محمد العصيري
  e5KZzaA6DVW629bfnziiWwCj7Av2: 'يوسف باموسى', // أسامة باحشوان
  qYJT8taP56bearO6M4d1tZljPRx1: 'يوسف باموسى', // محمد علي
  Cens6eKvcYOGNWSnFo0Ktnr4f6y1: 'يوسف باموسى', // البراء الشريف
  '6VLalTLu56PIwvTd313PSr7YAOf1': 'يوسف باموسى', // فهد فتحي
  uBBQW5OpSoWlDTTfM9gEzoYMNln2: 'يوسف باموسى', // بندر جوهر

  // أكرم العلاوي
  lXQV8uxRWpZY807a1W7KX9rI5su1: 'أكرم العلاوي', // راشد الغامدي
  YZmLhzAwCeM8Cr56GzeG2nQD5fq1: 'أكرم العلاوي', // عبدالفتاح هوسي
  ZFNOMOvJdDfnbjp02zaEZBtXDXO2: 'أكرم العلاوي', // المهند بن شامس
  L5zPnQSEGmaOTcHo0k4ogSA9B7a2: 'أكرم العلاوي', // يوسف اليافعي
  ehGSMdH1SSVnLUiVYEs6KI57IYA2: 'أكرم العلاوي', // سالم باطرفي
  pj60vKhl0OU4fbjvSyxLpvqRoat1: 'أكرم العلاوي', // عبدالرحمن قصاب
  okS1wyRnBbYA5j5kx1sSFXuND0D2: 'أكرم العلاوي', // طاهر العجيلي
  cGP8gBYZesbUMRhLN1kFN7DOGZ43: 'أكرم العلاوي', // سليمان قطان
  t9j4bgX3YVbkUy7EpZdY9SS1G4A3: 'أكرم العلاوي', // منصور الطميحي
  PTLMfDWYIHXVXs7ZnImDjcfsFYs1: 'أكرم العلاوي', // مازن الشمراني
  xa0Fa649ozQZabdDGJvHKpY2qr33: 'أكرم العلاوي', // قصي الشيخ
  eWDhbdrFtYbjDLwMWicKFZj4L8n1: 'أكرم العلاوي', // محمد المطيري

  // بسام سعد
  '0SlvqkWwoIbbpArQYB0SF8DRf5f2': 'بسام سعد', // عبدالرحمن السيد
  xtP3Qg6JGXMdzh8qhg7BsJV2CyY2: 'بسام سعد', // مؤيد العمودي
  IztO4rUAQRTz7cQ6HxT0t1bbXw72: 'بسام سعد', // مشاري نوشي
  QCOp8G6dmLTnRS37pOkV4hmREA83: 'بسام سعد', // عبدالقادر الزمهري
  oXxmiSkunfPA1FMBkbj0tjQOkla2: 'بسام سعد', // عبدالرحمن قطان
  V3GEmZxknfYYHeB1CbpqP24t4sB2: 'بسام سعد', // علي نور
  hCErPCR3Z2MrVWH6BKM4vTME4E43: 'بسام سعد', // تركي اليافعي
  MqEzLOgoQwUdnrFAc0jTxvj7xHe2: 'بسام سعد', // يوسف برناوي
  LDA37qnL6CSXD986Q3IXNYvQg9l1: 'بسام سعد', // خالد ابو بكر
  '0nJxFdz4Ozep0Oe8dEWamw7qGK03': 'بسام سعد', // سلمان العمودي
  '9FhxGTnDKTTpdxo1Nrzn7yoivR52': 'بسام سعد', // محمد الشرعبي
  pEMJGAwNurODgVar5YevhRsRMPv2: 'بسام سعد', // مهند العمودي
  ZdeIidlQQ9eJLXSm1Lh8CU1ZNMZ2: 'بسام سعد', // محمد باسويدان

  // محمد المقطري
  ZmB7vsElWJZQChRaKsnm0Of4Hgg1: 'محمد المقطري', // عمار بادحدوح
  sVy6vMMeXkan27FVKcqjwGPkB3N2: 'محمد المقطري', // عمر الزهراني
  bX9IwXfyn1QgBi0uXUz8Bji3Pc83: 'محمد المقطري', // راكان السلمي
  BM6Wq0wTGHa4hVUDV6eL3FebCcR2: 'محمد المقطري', // زياد كيال
  RquN1D4TJVYMgPxUHcD8zVuCMPz1: 'محمد المقطري', // محمود العبسي
  '3l8sEXQ9VbTQFJq2gKj4GalnpgR2': 'محمد المقطري', // علي باطهف

  // عبد الرحمن باوزير
  tTFfEdiWMQdehJbjjflQxqJWWo13: 'عبد الرحمن باوزير', // عصام الجعدبي
  KS7FAhtfHkUDeZxyMWyovMxK2uA3: 'عبد الرحمن باوزير', // عمر سراج
  tirFEZylbNOqNBbPmXg0ilsbpmt2: 'عبد الرحمن باوزير', // عمر عصفور
  GcuagE8ulCY4DKOajAjYhEX3fnp2: 'عبد الرحمن باوزير', // عبدالله باشراحيل
  cSghIpEfByMCH1VgZifEuKTyURm1: 'عبد الرحمن باوزير', // محمد ادريس
  zcCD3qYeuOaLtG4E2ySXQmJetDb2: 'عبد الرحمن باوزير', // تركي الشمراني
};

// مطابقة احتياطية بالاسم الموحّد (لتغطية الطلاب المضافين لاحقًا مثل «عبدالرحمن صالح» أو اختلاف المعرّف)
const DEFAULT_STUDENTS_BY_SUB_SUPERVISOR: Record<string, readonly string[]> = {
  'يوسف باموسى': [
    'عادل باعظيم',
    'يزيد باطويل',
    'حمد كشميم',
    'صهيب الصارم',
    'أحمد الزهراني',
    'محمد العصيري',
    'عبدالرحمن صالح',
    'أسامة باحشوان',
    'محمد علي',
    'البراء',
    'البراء الشريف',
    'فهد فتحي',
    'بندر جوهر',
  ],
  'أكرم العلاوي': [
    'راشد الغامدي',
    'عبدالفتاح هوسي',
    'المهند بن شامس',
    'يوسف اليافعي',
    'سالم باطرفي',
    'عبدالرحمن قصاب',
    'طاهر العجيلي',
    'سليمان قطان',
    'منصور الطميحي',
    'مازن الشمراني',
    'قصي',
    'قصي الشيخ',
    'محمد المطيري',
  ],
  'بسام سعد': [
    'عبدالرحمن السيد',
    'مؤيد العمودي',
    'مشاري نوشي',
    'عبدالقادر الزمهري',
    'عبدالرحمن قطان',
    'علي نور',
    'تركي اليافعي',
    'يوسف برناوي',
    'خالد ابو بكر',
    'سلمان العمودي',
    'محمد الشرعبي',
    'مهند العمودي',
    'محمد باسويدان',
  ],
  'محمد المقطري': [
    'عمار بادحدوح',
    'عمر الزهراني',
    'راكان السلمي',
    'زياد كيال',
    'محمود العبسي',
    'علي باطهف',
  ],
  'عبد الرحمن باوزير': [
    'عصام الجعدبي',
    'عمر سراج',
    'عمر عصفور',
    'عبدالله باشراحيل',
    'محمد ادريس',
    'تركي الشمراني',
  ],
};

const DEFAULT_SUB_SUPERVISOR_BY_NORM_NAME = new Map<string, string>();
for (const [supervisorName, studentNames] of Object.entries(DEFAULT_STUDENTS_BY_SUB_SUPERVISOR)) {
  for (const sName of studentNames) {
    DEFAULT_SUB_SUPERVISOR_BY_NORM_NAME.set(normalizeArabicPersonName(sName), supervisorName);
  }
}

export function getDefaultSubSupervisorForStudent(
  studentId: string,
  studentName?: string,
): string | undefined {
  if (DEFAULT_SUB_SUPERVISOR_BY_UID[studentId]) {
    return DEFAULT_SUB_SUPERVISOR_BY_UID[studentId];
  }
  if (!studentName) return undefined;
  const norm = normalizeArabicPersonName(studentName);
  const exact = DEFAULT_SUB_SUPERVISOR_BY_NORM_NAME.get(norm);
  if (exact) return exact;

  // مطابقة الأسماء المختصرة مثل «البراء» أو «قصي»
  const firstToken = norm.split(' ')[0];
  if (firstToken === 'البراء' || firstToken === 'قصي') {
    return DEFAULT_SUB_SUPERVISOR_BY_NORM_NAME.get(firstToken);
  }
  return undefined;
}

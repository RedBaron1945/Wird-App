/**
 * الأنواع الأساسية لتطبيق «ورد»: شكل كل البيانات المحفوظة في Firestore والمستخدمة في الواجهة،
 * وثوابت فئات الورد الأربعة.
 * || مجموعات Firestore الرئيسية:
 * students / supervisors / users  ← ملفات الحسابات
 * circles                         ← الحلقات (اسم الحلقة + مشرفها)
 * wird_entries                    ← تسجيل يومي لكل طالب، معرّفه `${studentId}_${date}`
 * notifications / push_tokens     ← الإشعارات داخل التطبيق ورموز إشعارات الويب
 * settings                        ← إعدادات عامة (المهلة الأسبوعية، الإشعارات التلقائية)
 * late_exceptions                 ← استثناءات التسجيل المتأخر، معرّفها `${studentId}_${date}`
 * audit_logs                      ← سجل التدقيق لمنح الاستثناءات وإلغائها
 */

/** الخانات الأربع للورد: الحفظ، الضبط، المراجعة الكبرى، المراجعة الصغرى */
export type WirdCategoryKey = 'hifz' | 'dabt' | 'majorReview' | 'minorReview';

/** آية مختارة من المصحف (مع رقم صفحتها في مصحف المدينة) */
export interface VerseSelection {
  verseId: number;
  verseKey: string; // e.g. "2:5"
  chapterId: number;
  chapterNameArabic: string;
  verseNumber: number;
  pageNumber: number;
}

/** نطاق آيات واحد داخل الخانة (الخانة قد تحتوي أكثر من نطاق) */
export interface WirdVerseRange {
  pages: number;
  linesCount?: number;
  startVerse: VerseSelection;
  endVerse: VerseSelection;
  note?: string;
}

/**
 * خانة واحدة من خانات الورد في يوم معيّن.
 * completed: هل سجّلها الطالب؟ pages: مجموع صفحاتها.
 * startVerse/endVerse: أول نطاق (للتوافق مع البيانات القديمة)، و ranges: كل النطاقات.
 */
export interface WirdCategoryItem {
  completed: boolean;
  pages: number;
  linesCount?: number;
  startVerse?: VerseSelection;
  endVerse?: VerseSelection;
  ranges?: WirdVerseRange[];
  note?: string;
}

/** تسجيل يوم كامل لطالب (مستند في wird_entries) */
export interface DailyWirdEntry {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  hifz: WirdCategoryItem;
  dabt: WirdCategoryItem;
  majorReview: WirdCategoryItem;
  minorReview: WirdCategoryItem;
  submittedAt: string; // ISO timestamp
}

/**
 * الهدف اليومي للطالب بالصفحات.
 * totalReviewPages = الضبط + الكبرى + الصغرى.
 */
export interface StudentTarget {
  totalHifzPages: number;
  dabtPages?: number;
  majorReviewPages?: number;
  minorReviewPages?: number;
  totalReviewPages: number;
}

/** ملف الطالب (مستند في students). disabled = عطّله الدعم الفني */
export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  circle: string;
  disabled?: boolean;
  lastLoginAt?: string;
  target: StudentTarget;
  pendingTarget?: StudentTarget;
  pendingTargetEffectiveDate?: string; // YYYY-MM-DD (الأحد القادم)
  targetPolicyVersion?: string;
  /** المشرف الفرعي المرتبط بالطالب داخل حلقة المشرف العام (نص فارغ يعني غير مرتبط صراحةً) */
  subSupervisor?: string;
  /** نسخة للعرض فقط عند المشرف — لا تُستخدم في حساب الطالب */
  streakCurrent?: number;
  streakBest?: number;
  streakUpdatedAt?: string;
}

/** ملف المشرف (مستند في supervisors) */
export interface SupervisorProfile {
  id: string;
  name: string;
  email: string;
  title: string;
  circle?: string;
  disabled?: boolean;
  lastLoginAt?: string;
}

/** ملف حساب الدعم الفني (IT) */
export interface SupportProfile {
  id: string;
  name: string;
  email: string;
  title: string;
}

/** حلقة تحفيظ (مستند في circles) ومعرّف مشرفها */
export interface CircleRecord {
  id: string;
  name: string;
  supervisorId: string;
  createdAt?: string;
}

/** إشعار داخل التطبيق (مستند في notifications). readBy = معرّفات من قرأه */
export interface AppNotification {
  id: string;
  title: string;
  body: string;
  /** معرّف المستلم: uid محدد أو 'all' أو 'role:student' أو 'role:supervisor' */
  recipientId: string;
  senderId: string;
  senderName: string;
  createdAt: string;
  readBy: string[];
  url?: string;
}

export interface PushTokenRecord {
  userId: string;
  role: 'student' | 'supervisor' | 'support';
  token: string;
  enabled: boolean;
  updatedAt: string;
  userAgent?: string;
}

/** حالة إشعارات الويب (Web Push) في هذا المتصفح */
export type WpnStatus = 'unsupported' | 'ios-needs-install' | 'default' | 'granted' | 'denied';

/** إعدادات المهلة الأسبوعية لإغلاق التسجيل (settings/wird_deadline) */
export interface WeeklyDeadlineSettings {
  enabled: boolean;
  /** 0 = الأحد ... 6 = السبت */
  cutoffDayOfWeek: number;
  /** صيغة 24 ساعة مثل "22:00" */
  cutoffTime: string;
  timeZone: string;
  updatedAt?: string;
}

/**
 * الإشعارات التلقائية التي يرسلها الـ Worker:
 * تذكير يومي لمن لم يسجّل، وتنبيه قبل إغلاق المهلة الأسبوعية.
 */
export interface AutoNotificationSettings {
  dailyMissingReminder: {
    enabled: boolean;
    time: string;
    title: string;
    bodyTemplate: string;
  };
  preDeadlineReminder: {
    enabled: boolean;
    hoursBefore: number;
    title: string;
    bodyTemplate: string;
  };
  updatedAt?: string;
}

/** المستخدم الحالي: دوره (طالب / مشرف / دعم) وملفه */
export type AuthUser =
  | { role: 'student'; profile: StudentProfile }
  | { role: 'supervisor'; profile: SupervisorProfile }
  | { role: 'support'; profile: SupportProfile };

/**
 * إحصاءات طالب محسوبة (لا تُحفظ في Firestore):
 * إجماليات كل الأيام + أرقام «اليوم المحدد» ونسب الإنجاز من الهدف اليومي.
 */
export interface StudentStats {
  studentId: string;
  hifzPages: number;
  dabtPages: number;
  majorReviewPages: number;
  minorReviewPages: number;
  totalReviewPages: number; // dabt + majorReview + minorReview
  totalPages: number; // hifz + totalReview
  daysLogged: number;
  streakDays: number;
  bestStreakDays: number;
  streakReachedLoadedEdge?: boolean;
  lastLoggedDate: string | null;
  loggedOnSelectedDate: boolean;
  selectedDayHifzPages: number;
  selectedDayDabtPages: number;
  selectedDayMajorReviewPages: number;
  selectedDayMinorReviewPages: number;
  selectedDayReviewPages: number;
  selectedDayTotalPages: number;
  goalCompletionPercent: number;
  hifzPercent: number;
  dabtPercent: number;
  majorReviewPercent: number;
  minorReviewPercent: number;
  reviewPercent: number;
}

export interface LateExceptionRecord {
  id: string; // `${studentId}_${date}`
  studentId: string;
  studentName: string;
  date: string; // YYYY-MM-DD
  grantedBy: string;
  grantedByName: string;
  grantedAt: string; // ISO
  durationMinutes?: number;
  expiresAtMs?: number; // Unix timestamp in ms
  active: boolean;
  reason?: string;
}

export interface AuditLogRecord {
  id?: string;
  action: 'grant_late_exception' | 'revoke_late_exception' | 'bulk_update_target';
  actorId: string;
  actorName: string;
  actorRole: 'supervisor' | 'support';
  targetStudentId?: string;
  targetStudentName?: string;
  dates?: string[];
  durationMinutes?: number;
  details?: string;
  createdAt: string;
}

export const WIRD_LOGO_URL = '/assets/wird-logo-transparent.png';

/** ترتيب الخانات الأربع وعناوينها كما تظهر في الواجهة */
export const WIRD_CATEGORIES: {
  key: WirdCategoryKey;
  label: string;
}[] = [
  { key: 'hifz', label: 'تسجيل الحفظ' },
  { key: 'dabt', label: 'تسجيل الضبط' },
  { key: 'majorReview', label: 'تسجيل المراجعة الكبرى' },
  { key: 'minorReview', label: 'تسجيل المراجعة الصغرى' },
];

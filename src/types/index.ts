/**
 * الأنواع (Types) والثوابت المشتركة في تطبيق «ورد».
 *
 * نموذج البيانات باختصار:
 *  - كل طالب له ملف StudentProfile وهدف يومي StudentTarget.
 *  - كل يوم يسجّل فيه الطالب = مستند واحد DailyWirdEntry في Firestore
 *    معرّفه `${studentId}_${date}`، ويحتوي على 4 خانات (فئات) للورد.
 *  - كل خانة WirdCategoryItem تحفظ: هل أُنجزت؟ كم صفحة؟ ومن أي آية إلى أي آية.
 */

/** مفاتيح فئات الورد الأربع كما تُحفظ في قاعدة البيانات */
export type WirdCategoryKey = 'hifz' | 'dabt' | 'majorReview' | 'minorReview';

/** آية مختارة من المصحف (بداية أو نهاية نطاق) */
export interface VerseSelection {
  verseId: number; // رقم الآية العام في المصحف (1..6236) ويُستخدم للمقارنة والترتيب
  verseKey: string; // "سورة:آية" مثل "2:5"
  chapterId: number; // رقم السورة
  chapterNameArabic: string;
  verseNumber: number; // رقم الآية داخل السورة
  pageNumber: number; // رقم الصفحة في مصحف المدينة (1..604)
}

/** خانة واحدة من خانات الورد (مثلًا: الحفظ) ليوم معيّن */
export interface WirdCategoryItem {
  completed: boolean;
  pages: number; // عدد الصفحات المحسوب من عدد الأسطر (السطر = 1/15 صفحة)
  linesCount?: number;
  startVerse?: VerseSelection;
  endVerse?: VerseSelection;
  note?: string; // وصف نصي للنطاق (يُعرض فقط إن لم تتوفر الآيات)
}

/** الخانات الأربع ليوم واحد (بدون بيانات التعريف) — هذا ما ترسله نافذة التسجيل */
export type WirdEntryPayload = Record<WirdCategoryKey, WirdCategoryItem>;

/** تسجيل يوم كامل لطالب = مستند في مجموعة wird_entries */
export interface DailyWirdEntry extends WirdEntryPayload {
  id: string; // `${studentId}_${date}`
  studentId: string;
  date: string; // YYYY-MM-DD
  submittedAt: string; // ISO timestamp
}

/**
 * الهدف اليومي للطالب.
 * ملاحظة: رغم كلمة "total" في الاسم فهذه أهداف **يومية**؛ أبقينا الأسماء كما هي
 * لأنها محفوظة بهذا الاسم في Firestore.
 */
export interface StudentTarget {
  totalHifzPages: number; // هدف الحفظ اليومي (صفحات)
  totalReviewPages: number; // هدف المراجعة اليومي (ضبط + كبرى + صغرى)
}

export interface StudentProfile {
  id: string; // نفس معرّف المستخدم (uid) في Firebase Auth
  name: string;
  email: string;
  currentSurah: string; // آخر سورة سجّلها الطالب (يُحدَّث تلقائيًا عند التسجيل)
  target: StudentTarget;
}

export interface SupervisorProfile {
  id: string;
  name: string;
  email: string;
  title: string;
}

/** المستخدم الحالي: إما طالب أو مشرف (Discriminated Union حسب الحقل role) */
export type AuthUser =
  { role: 'student'; profile: StudentProfile } | { role: 'supervisor'; profile: SupervisorProfile };

/** إحصاءات طالب محسوبة من سجلاته (انظر computeStudentStats) */
export interface StudentStats {
  // إجماليات تراكمية لكل الأيام
  hifzPages: number;
  totalReviewPages: number; // ضبط + كبرى + صغرى
  totalPages: number; // حفظ + مراجعة
  daysLogged: number;
  streakDays: number; // عدد الأيام المتتالية الملتزم فيها
  lastLoggedDate: string | null;
  // أرقام اليوم المحدد فقط (اليوم المرجعي)
  loggedOnSelectedDate: boolean;
  selectedDayHifzPages: number;
  selectedDayReviewPages: number;
  selectedDayTotalPages: number;
  // نسب الإنجاز لليوم المحدد مقارنةً بالهدف اليومي (0..100)
  goalCompletionPercent: number;
  hifzPercent: number;
  reviewPercent: number;
}

// ─────────────────────────── الثوابت ───────────────────────────

export const WIRD_LOGO_URL = '/assets/wird-logo-transparent.png';

/**
 * تعريف فئات الورد الأربع في مكان واحد. أي واجهة تعرض الفئات تمرّ على هذه القائمة
 * بدل كتابة الأسماء يدويًا في كل مكوّن.
 *  - label: عنوان الزر في نافذة التسجيل
 *  - name: الاسم الكامل في الجداول والتفاصيل
 *  - shortName: الاسم المختصر في الأماكن الضيقة
 */
export const WIRD_CATEGORIES: {
  key: WirdCategoryKey;
  label: string;
  name: string;
  shortName: string;
}[] = [
  { key: 'hifz', label: 'تسجيل الحفظ', name: 'الحفظ', shortName: 'حفظ' },
  { key: 'dabt', label: 'تسجيل الضبط', name: 'الضبط', shortName: 'ضبط' },
  {
    key: 'majorReview',
    label: 'تسجيل المراجعة الكبرى',
    name: 'المراجعة الكبرى',
    shortName: 'كبرى',
  },
  {
    key: 'minorReview',
    label: 'تسجيل المراجعة الصغرى',
    name: 'المراجعة الصغرى',
    shortName: 'صغرى',
  },
];

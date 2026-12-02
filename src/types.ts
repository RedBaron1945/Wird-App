export type UserRole = 'student' | 'supervisor';

export type WirdCategoryKey = 'hifz' | 'dabt' | 'majorReview' | 'minorReview';

export interface VerseSelection {
  verseId: number;
  verseKey: string; // e.g. "2:5"
  chapterId: number;
  chapterNameArabic: string;
  verseNumber: number;
  pageNumber: number;
}

export interface WirdCategoryItem {
  completed: boolean;
  pages: number;
  linesCount?: number;
  startVerse?: VerseSelection;
  endVerse?: VerseSelection;
  note?: string;
}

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

export interface StudentTarget {
  totalHifzPages: number;
  totalReviewPages: number;
  dailyPagesGoal: number;
}

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  password: string;
  circle: string;
  currentSurah: string;
  target: StudentTarget;
}

export interface SupervisorProfile {
  id: string;
  name: string;
  email: string;
  password: string;
  title: string;
  circle: string;
}

export type AuthUser =
  | { role: 'student'; profile: StudentProfile }
  | { role: 'supervisor'; profile: SupervisorProfile };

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
  lastLoggedDate: string | null;
  loggedOnSelectedDate: boolean;
  selectedDayHifzPages: number;
  selectedDayReviewPages: number;
  selectedDayTotalPages: number;
  goalCompletionPercent: number;
  hifzPercent: number;
  reviewPercent: number;
}

export const WIRD_LOGO_URL = '/assets/wird-logo-transparent.png';

export const WIRD_CATEGORIES: {
  key: WirdCategoryKey;
  label: string;
  shortLabel: string;
  description: string;
  placeholderNote: string;
  quickPages: number[];
}[] = [
  {
    key: 'hifz',
    label: 'تسجيل الحفظ',
    shortLabel: 'الحفظ',
    description: 'الصفحات الجديدة التي تم حفظها اليوم',
    placeholderNote: 'مثال: سورة آل عمران (من آية 10 إلى 22)',
    quickPages: [0.5, 1, 1.5, 2, 3, 4],
  },
  {
    key: 'dabt',
    label: 'تسجيل الضبط',
    shortLabel: 'الضبط',
    description: 'تثبيت وإتقان المحفوظ القريب قبل التسميع',
    placeholderNote: 'مثال: ضبط آخر 3 أوجه من سورة البقرة',
    quickPages: [1, 2, 3, 4, 5, 6],
  },
  {
    key: 'majorReview',
    label: 'تسجيل المراجعة الكبرى',
    shortLabel: 'المراجعة الكبرى',
    description: 'مراجعة الأجزاء والأحزاب السابقة بشكل شامل',
    placeholderNote: 'مثال: الجزء الثالث كاملًا',
    quickPages: [5, 10, 15, 20, 25, 30],
  },
  {
    key: 'minorReview',
    label: 'تسجيل المراجعة الصغرى',
    shortLabel: 'المراجعة الصغرى',
    description: 'مراجعة السور والصفحات المحفوظة حديثًا',
    placeholderNote: 'مثال: مراجعة الوجهين السابقين',
    quickPages: [1, 2, 3, 4, 5, 8],
  },
];

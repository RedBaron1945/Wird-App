/**
 * دوال «التطبيع» (Normalization): تحويل مستندات Firestore الخام إلى أنواع التطبيق.
 *
 * لماذا نحتاجها؟ لأن البيانات في Firestore قد تكون ناقصة أو قديمة الشكل، فهذه الدوال
 * تضمن أن كل حقل له قيمة صحيحة (قيمة افتراضية آمنة عند غيابه) قبل وصوله للواجهة.
 */
import { LINKED_STUDENTS, LINKED_SUPERVISORS } from '../data/linkedAccounts';
import {
  DailyWirdEntry,
  StudentProfile,
  SupervisorProfile,
  WirdCategoryItem,
  WirdEntryPayload,
} from '../types';
import { getTodayISO } from './wirdFormat';

type RawDoc = Record<string, unknown>;

/** يُرجع النص إن كان غير فارغ، وإلا undefined (لاستخدامه مع ??) */
function pickString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function pickNumber(value: unknown): number | undefined {
  return typeof value === 'number' ? value : undefined;
}

/** الاسم من المستند، أو من الحسابات المرتبطة، أو من بداية البريد الإلكتروني */
function resolveName(
  data: RawDoc,
  linkedName: string | undefined,
  email: string,
  fallback: string,
) {
  return (
    pickString(data.name) ??
    linkedName ??
    pickString(data.fullName) ??
    (email.split('@')[0] || fallback)
  );
}

export function normalizeStudentDoc(id: string, data: RawDoc, fallbackEmail = ''): StudentProfile {
  const linked = LINKED_STUDENTS[id];
  const rawTarget = (data.target ?? {}) as RawDoc;

  return {
    id,
    name: resolveName(data, linked?.name, fallbackEmail, 'طالب'),
    email: pickString(data.email) ?? (fallbackEmail || linked?.email || ''),
    currentSurah: pickString(data.currentSurah) ?? linked?.currentSurah ?? 'القرآن الكريم',
    target: {
      // الهدف قد يكون داخل target (الشكل الحالي) أو في جذر المستند (شكل قديم)
      totalHifzPages:
        pickNumber(rawTarget.totalHifzPages) ??
        pickNumber(data.totalHifzPages) ??
        linked?.target.totalHifzPages ??
        20,
      totalReviewPages:
        pickNumber(rawTarget.totalReviewPages) ??
        pickNumber(data.totalReviewPages) ??
        linked?.target.totalReviewPages ??
        120,
    },
  };
}

export function normalizeSupervisorDoc(
  id: string,
  data: RawDoc,
  fallbackEmail = '',
): SupervisorProfile {
  const linked = LINKED_SUPERVISORS[id];
  return {
    id,
    name: resolveName(data, linked?.name, fallbackEmail, 'مشرف'),
    email: pickString(data.email) ?? (fallbackEmail || linked?.email || ''),
    title: pickString(data.title) ?? linked?.title ?? 'مشرف الحلقة',
  };
}

function normalizeWirdCategoryItem(raw: unknown): WirdCategoryItem {
  const obj = (raw ?? {}) as RawDoc;
  return {
    completed: Boolean(obj.completed),
    pages: pickNumber(obj.pages) ?? 0,
    linesCount: pickNumber(obj.linesCount),
    startVerse: obj.startVerse as WirdCategoryItem['startVerse'],
    endVerse: obj.endVerse as WirdCategoryItem['endVerse'],
    note: typeof obj.note === 'string' ? obj.note : undefined,
  };
}

export function normalizeWirdEntryDoc(id: string, data: RawDoc): DailyWirdEntry {
  return {
    id,
    studentId: pickString(data.studentId) ?? '',
    date: pickString(data.date) ?? getTodayISO(),
    hifz: normalizeWirdCategoryItem(data.hifz),
    dabt: normalizeWirdCategoryItem(data.dabt),
    majorReview: normalizeWirdCategoryItem(data.majorReview),
    minorReview: normalizeWirdCategoryItem(data.minorReview),
    submittedAt: pickString(data.submittedAt) ?? new Date().toISOString(),
  };
}

/**
 * يستخرج اسم السورة التي وصل إليها الطالب من تسجيل اليوم (آية النهاية لأول خانة مكتملة)،
 * لتحديث حقل currentSurah في ملفه. الأولوية: الحفظ ثم الضبط ثم الصغرى ثم الكبرى.
 */
export function extractActiveSurahFromPayload(payload: WirdEntryPayload): string | undefined {
  const ordered = [payload.hifz, payload.dabt, payload.minorReview, payload.majorReview];
  const item = ordered.find((i) => i.completed && i.endVerse?.chapterNameArabic);
  return item ? `سورة ${item.endVerse!.chapterNameArabic}` : undefined;
}

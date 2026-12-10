/**
 * تنظيف الحقول القديمة والمهجورة من مستندات Firestore (مثل currentSurah وdailyPagesGoal)
 * وحذف سجلات الورد الفارغة (صفر صفحات) تلقائيًا لمرة واحدة لكل مستند دون تكرار الكتابة.
 */
import { deleteDoc, deleteField, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { DailyWirdEntry, WirdCategoryItem } from '../types';

// نتذكر المستندات التي نظّفناها في هذه الجلسة حتى لا نكتب عليها مرة أخرى
const cleanedStudentDocs = new Set<string>();
const cleanedAccountDocs = new Set<string>();
const cleanedEmptyEntries = new Set<string>();

// ينظّف فئة ورد واحدة: إن لم تكتمل أو صفحاتها صفر تُحفظ فارغة، وإلا تُحفظ الحقول المفيدة فقط
function sanitizeCategoryItem(item: WirdCategoryItem): WirdCategoryItem {
  if (!item.completed || item.pages <= 0) {
    return { completed: false, pages: 0 };
  }
  const clean: WirdCategoryItem = {
    completed: true,
    pages: item.pages,
  };
  if (typeof item.linesCount === 'number' && item.linesCount > 0) {
    clean.linesCount = item.linesCount;
  }
  if (item.startVerse) clean.startVerse = item.startVerse;
  if (item.endVerse) clean.endVerse = item.endVerse;
  if (Array.isArray(item.ranges) && item.ranges.length > 0) {
    const cleanRanges = item.ranges
      .filter((r) => r && r.pages > 0 && r.startVerse && r.endVerse)
      .map((r) => ({
        pages: r.pages,
        ...(typeof r.linesCount === 'number' && r.linesCount > 0
          ? { linesCount: r.linesCount }
          : {}),
        startVerse: r.startVerse,
        endVerse: r.endVerse,
        ...(r.note && r.note.trim() ? { note: r.note.trim() } : {}),
      }));
    if (cleanRanges.length > 0) {
      clean.ranges = cleanRanges;
    }
  }
  if (item.note && item.note.trim()) clean.note = item.note.trim();
  return clean;
}

// يجهّز سجل الورد للكتابة في Firestore بدون حقول فارغة أو غير مستخدمة
export function sanitizeWirdEntryForFirestore(entry: DailyWirdEntry): DailyWirdEntry {
  return {
    id: entry.id,
    studentId: entry.studentId,
    date: entry.date,
    hifz: sanitizeCategoryItem(entry.hifz),
    dabt: sanitizeCategoryItem(entry.dabt),
    majorReview: sanitizeCategoryItem(entry.majorReview),
    minorReview: sanitizeCategoryItem(entry.minorReview),
    submittedAt: entry.submittedAt,
  };
}

// يحذف الحقول المهجورة من مستند الطالب في Firestore عند اكتشافها لأول مرة في الجلسة
export async function cleanupLegacyStudentDoc(
  studentId: string,
  rawData: Record<string, unknown>,
): Promise<void> {
  if (cleanedStudentDocs.has(studentId)) return;

  const updates: Record<string, ReturnType<typeof deleteField>> = {};
  if ('currentSurah' in rawData) updates.currentSurah = deleteField();
  if ('dailyPagesGoal' in rawData) updates.dailyPagesGoal = deleteField();
  if ('totalHifzPages' in rawData) updates.totalHifzPages = deleteField();
  if ('totalReviewPages' in rawData) updates.totalReviewPages = deleteField();

  const rawTarget = rawData.target as Record<string, unknown> | undefined;
  if (rawTarget && typeof rawTarget === 'object' && 'dailyPagesGoal' in rawTarget) {
    updates['target.dailyPagesGoal'] = deleteField();
  }

  if (Object.keys(updates).length === 0) return;

  cleanedStudentDocs.add(studentId);
  try {
    await updateDoc(doc(db, 'students', studentId), updates);
  } catch {
    cleanedStudentDocs.delete(studentId);
  }
}

// يحذف الحقول المهجورة (currentSurah) من مستندات supervisors وusers
export async function cleanupLegacyAccountDoc(
  collectionName: 'supervisors' | 'users',
  uid: string,
  rawData: Record<string, unknown>,
): Promise<void> {
  const key = `${collectionName}/${uid}`;
  if (cleanedAccountDocs.has(key)) return;

  const updates: Record<string, ReturnType<typeof deleteField>> = {};
  if ('currentSurah' in rawData) updates.currentSurah = deleteField();

  if (Object.keys(updates).length === 0) return;

  cleanedAccountDocs.add(key);
  try {
    await updateDoc(doc(db, collectionName, uid), updates);
  } catch {
    cleanedAccountDocs.delete(key);
  }
}

// يحذف سجلات الورد الصفرية الملغاة من Firestore عند مزامنة المشرف (بصلاحية المشرف فقط)
export async function cleanupEmptyWirdEntryDoc(entryId: string): Promise<void> {
  if (cleanedEmptyEntries.has(entryId)) return;
  cleanedEmptyEntries.add(entryId);
  try {
    await deleteDoc(doc(db, 'wird_entries', entryId));
  } catch {
    cleanedEmptyEntries.delete(entryId);
  }
}

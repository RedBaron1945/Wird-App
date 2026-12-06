/**
 * التخزين المحلي (localStorage) لدعم العمل بدون إنترنت.
 *
 * نحفظ ثلاثة أشياء في المتصفح:
 *  1) قائمة الطلاب        → لعرضها فورًا عند فتح التطبيق قبل وصول بيانات السحابة.
 *  2) سجلات الورد          → للسبب نفسه.
 *  3) قائمة «المعلّقة»     → معرّفات السجلات التي فشل رفعها لـ Firestore (انقطاع/صلاحيات)
 *                           ليُعاد رفعها تلقائيًا عند عودة الاتصال.
 */
import { LINKED_STUDENTS, STUDENT_ANMAR_UID } from '../data/linkedAccounts';
import { DailyWirdEntry, StudentProfile } from '../types';

const KEYS = {
  students: 'wird_firestore_cache_students_v1',
  entries: 'wird_firestore_cache_entries_v1',
  pending: 'wird_firestore_pending_entries_v1',
};

/** يقرأ مصفوفة JSON من التخزين المحلي، ويُرجع [] عند غيابها أو تلفها */
function readArray<T>(key: string): T[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJSON(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // نتجاهل امتلاء مساحة التخزين؛ الكاش ميزة إضافية وليس ضروريًا
  }
}

// ── الطلاب ──
export function loadCachedStudents(): StudentProfile[] {
  const students = readArray<StudentProfile>(KEYS.students);
  return students.length > 0 ? students : [LINKED_STUDENTS[STUDENT_ANMAR_UID]];
}

export function saveCachedStudents(students: StudentProfile[]): void {
  writeJSON(KEYS.students, students);
}

// ── السجلات ──
export function loadCachedEntries(): DailyWirdEntry[] {
  return readArray<DailyWirdEntry>(KEYS.entries);
}

export function saveCachedEntries(entries: DailyWirdEntry[]): void {
  writeJSON(KEYS.entries, entries);
}

// ── السجلات المعلّقة (لم تُرفع بعد) ──
export function loadPendingEntryIds(): string[] {
  return readArray<unknown>(KEYS.pending).filter((id): id is string => typeof id === 'string');
}

export function savePendingEntryIds(ids: string[]): void {
  writeJSON(KEYS.pending, ids);
}

export function addPendingEntryId(entryId: string): void {
  const pending = loadPendingEntryIds();
  if (!pending.includes(entryId)) savePendingEntryIds([...pending, entryId]);
}

export function removePendingEntryId(entryId: string): void {
  savePendingEntryIds(loadPendingEntryIds().filter((id) => id !== entryId));
}

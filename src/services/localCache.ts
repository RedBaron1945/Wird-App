/**
 * إدارة التخزين المحلي (localStorage) لكاش بيانات الطلاب والسجلات وقائمة المزامنة المعلّقة.
 * يتيح عمل التطبيق واسترجاع السجلات عند انقطاع الاتصال أو تعذّر الوصول للسحابة.
 */
import { LINKED_STUDENTS } from '../data/linkedAccounts';
import { DailyWirdEntry, StudentProfile } from '../types';
import { normalizeStudentDoc } from '../utils/wirdNormalizers';

// أسماء المفاتيح في localStorage: الطلاب، سجلات الورد، والسجلات التي لم تُرفع بعد
const LOCAL_CACHE_STUDENTS = 'wird_firestore_cache_students_v1';
const LOCAL_CACHE_ENTRIES = 'wird_firestore_cache_entries_v1';
const LOCAL_PENDING_ENTRY_IDS = 'wird_firestore_pending_entries_v1';

// يقرأ الطلاب المحفوظين محليًا (وإن لم يوجد شيء يرجع الطلاب المرتبطين الافتراضيين)
export function loadCachedStudents(): StudentProfile[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_STUDENTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item) => {
          const record = (item ?? {}) as Record<string, unknown>;
          return normalizeStudentDoc(
            String(record.id ?? ''),
            record,
            typeof record.email === 'string' ? record.email : '',
          );
        });
      }
    }
  } catch {
    // تجاهل أخطاء قراءة التخزين المحلي والعودة للقائمة الافتراضية
  }
  return Object.values(LINKED_STUDENTS);
}

// يحفظ قائمة الطلاب محليًا
export function saveCachedStudents(students: StudentProfile[]): void {
  try {
    window.localStorage.setItem(LOCAL_CACHE_STUDENTS, JSON.stringify(students));
  } catch {
    // تجاهل امتلاء مساحة التخزين المحلي
  }
}

// يقرأ سجلات الورد المحفوظة محليًا
export function loadCachedEntries(): DailyWirdEntry[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_ENTRIES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // تجاهل أخطاء تحليل JSON في التخزين المحلي
  }
  return [];
}

// يحفظ سجلات الورد محليًا
export function saveCachedEntries(entries: DailyWirdEntry[]): void {
  try {
    window.localStorage.setItem(LOCAL_CACHE_ENTRIES, JSON.stringify(entries));
  } catch {
    // تجاهل امتلاء مساحة التخزين المحلي
  }
}

// يقرأ معرّفات السجلات المحفوظة محليًا التي تنتظر الرفع إلى Firestore
export function loadPendingEntryIds(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PENDING_ENTRY_IDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

// يحفظ قائمة السجلات المنتظرة للرفع
export function savePendingEntryIds(ids: string[]): void {
  try {
    window.localStorage.setItem(LOCAL_PENDING_ENTRY_IDS, JSON.stringify(ids));
  } catch {
    // تجاهل أخطاء التخزين المحلي
  }
}

// يضيف سجلًا إلى قائمة الانتظار (عند فشل الحفظ في السحابة)
export function addPendingEntryId(entryId: string): void {
  const pending = loadPendingEntryIds();
  if (!pending.includes(entryId)) {
    savePendingEntryIds([...pending, entryId]);
  }
}

// يحذف سجلًا من قائمة الانتظار بعد رفعه بنجاح
export function removePendingEntryId(entryId: string): void {
  const pending = loadPendingEntryIds().filter((id) => id !== entryId);
  savePendingEntryIds(pending);
}

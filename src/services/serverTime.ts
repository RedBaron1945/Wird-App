/**
 * مزامنة وقت الخادم عبر ترويسة HTTP Date من نفس النطاق لحساب المهلة بتوقيت الرياض
 * بدقة مستقلة عن ساعة جهاز الطالب، مع إعادة مزامنة عند عودة التبويب للنشاط.
 */

let cachedServerOffsetMs = 0;
let lastSyncedAtMs = 0;
let inflightSync: Promise<number> | null = null;
const listeners = new Set<(offsetMs: number) => void>();

const RESYNC_MIN_INTERVAL_MS = 5 * 60 * 1000; // 5 دقائق

export function getServerTimeOffsetMs(): number {
  return cachedServerOffsetMs;
}

export function getServerNowMs(): number {
  return Date.now() + cachedServerOffsetMs;
}

export function subscribeServerTimeOffset(listener: (offsetMs: number) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners(offsetMs: number) {
  for (const fn of listeners) {
    try {
      fn(offsetMs);
    } catch {
      // تجاهل أخطاء المستمعين
    }
  }
}

export async function syncServerTimeOffset(force = false): Promise<number> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return cachedServerOffsetMs;
  }

  const now = Date.now();
  if (!force && lastSyncedAtMs > 0 && now - lastSyncedAtMs < RESYNC_MIN_INTERVAL_MS) {
    return cachedServerOffsetMs;
  }

  if (inflightSync) return inflightSync;

  inflightSync = (async () => {
    try {
      const t0 = Date.now();
      const url = `${window.location.origin}/?_t=${t0}`;
      const res = await fetch(url, {
        method: 'HEAD',
        cache: 'no-store',
        credentials: 'same-origin',
      });
      const t1 = Date.now();
      const dateHeader = res.headers.get('date');
      if (dateHeader) {
        const parsedServerMs = Date.parse(dateHeader);
        if (Number.isFinite(parsedServerMs)) {
          // تعويض نصف زمن الرحلة ذهابًا وإيابًا لتقدير أدق للحظة الحالية على الخادم
          const estimatedServerAtT1 = parsedServerMs + Math.round((t1 - t0) / 2);
          const nextOffset = estimatedServerAtT1 - t1;
          lastSyncedAtMs = t1;
          if (Math.abs(nextOffset - cachedServerOffsetMs) > 1000) {
            cachedServerOffsetMs = nextOffset;
            notifyListeners(cachedServerOffsetMs);
          }
        }
      }
    } catch {
      // عند انقطاع الشبكة يُبقى آخر انحراف معروف دون تعطيل الواجهة
    } finally {
      inflightSync = null;
    }
    return cachedServerOffsetMs;
  })();

  return inflightSync;
}

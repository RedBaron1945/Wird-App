/**
 * نافذة عرض حالة تفعيل إشعارات الهاتف (من فعّل الإشعارات ومن لم يفعّلها)
 * بقراءة اقتصادية لمرة واحدة عند الفتح من مجموعة push_tokens في Firestore.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { BellOff, BellRing, CheckCircle2, RefreshCw, Search, X } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { formatArabicDateTime } from '../../utils/wirdFormat';

export interface PushRecipientCandidate {
  id: string;
  name: string;
  role: 'student' | 'supervisor';
  circle?: string;
  disabled?: boolean;
}

interface TokenStatusInfo {
  isLinked: boolean;
  hasPermissionOnly: boolean;
  deviceCount: number;
  updatedAt?: string;
}

type StatusFilter = 'all' | 'enabled' | 'not-enabled';

interface PushActivationModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipients: PushRecipientCandidate[];
  title?: string;
}

function extractTokenSet(data: Record<string, unknown>): Set<string> {
  const tokens = new Set<string>();
  if (typeof data.token === 'string' && data.token.trim()) {
    tokens.add(data.token.trim());
  }
  if (Array.isArray(data.tokens)) {
    for (const item of data.tokens) {
      if (typeof item === 'string' && item.trim()) {
        tokens.add(item.trim());
      }
    }
  }
  return tokens;
}

export function PushActivationModal({
  isOpen,
  onClose,
  recipients,
  title = 'حالة تفعيل إشعارات الهاتف',
}: PushActivationModalProps) {
  const [statusMap, setStatusMap] = useState<Map<string, TokenStatusInfo>>(() => new Map());
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const fetchStatuses = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      // مهلة 12 ثانية حتى لا يبقى التحميل معلقًا مع اتصال ضعيف
      const snap = await Promise.race([
        getDocs(collection(db, 'push_tokens')),
        new Promise<never>((_, reject) => {
          window.setTimeout(() => reject(new Error('timeout')), 12000);
        }),
      ]);
      const map = new Map<string, TokenStatusInfo>();
      for (const docSnap of snap.docs) {
        const data = docSnap.data() as Record<string, unknown>;
        const uid =
          typeof data.userId === 'string' && data.userId.trim() ? data.userId.trim() : docSnap.id;
        const enabled = data.enabled === true;
        const tokens = extractTokenSet(data);
        const updatedAt = typeof data.updatedAt === 'string' ? data.updatedAt : undefined;

        map.set(uid, {
          isLinked: enabled && tokens.size > 0,
          hasPermissionOnly: enabled && tokens.size === 0,
          deviceCount: tokens.size,
          updatedAt,
        });
      }
      setStatusMap(map);
    } catch (err) {
      // رسالة مختلفة لانتهاء المهلة ولرفض الصلاحية ولغيرهما
      const code =
        typeof err === 'object' && err && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : err instanceof Error
            ? err.message
            : '';
      if (code === 'timeout') {
        setErrorMsg('انتهت مهلة تحميل حالة التفعيل. تحقق من الاتصال وأعد المحاولة.');
      } else if (code.includes('permission-denied')) {
        setErrorMsg('ليس لديك صلاحية قراءة حالة التفعيل في قواعد Firestore الحالية.');
      } else {
        setErrorMsg('تعذر جلب حالة تفعيل الإشعارات. تحقق من الاتصال أو قواعد الأمان.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void fetchStatuses();
  }, [isOpen, fetchStatuses]);

  useEffect(() => {
    if (!isOpen) return;
    // منع تمرير الصفحة خلف النافذة أثناء فتحها
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const rows = useMemo(() => {
    const active = recipients.filter((r) => !r.disabled);
    return active
      .map((person) => {
        const info = statusMap.get(person.id);
        return {
          ...person,
          isLinked: Boolean(info?.isLinked),
          hasPermissionOnly: Boolean(info?.hasPermissionOnly),
          deviceCount: info?.deviceCount ?? 0,
          updatedAt: info?.updatedAt,
        };
      })
      .sort((a, b) => {
        if (a.isLinked !== b.isLinked) return a.isLinked ? -1 : 1;
        return a.name.localeCompare(b.name, 'ar');
      });
  }, [recipients, statusMap]);

  const enabledCount = useMemo(() => rows.filter((r) => r.isLinked).length, [rows]);
  const notEnabledCount = rows.length - enabledCount;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === 'enabled' && !row.isLinked) return false;
      if (filter === 'not-enabled' && row.isLinked) return false;
      if (!q) return true;
      return row.name.toLowerCase().includes(q) || (row.circle || '').toLowerCase().includes(q);
    });
  }, [rows, filter, search]);

  if (!isOpen) return null;

  // تُرسم النافذة مباشرة داخل body: الشريط العلوي (backdrop-blur) يحبس العناصر الثابتة داخله
  // فتظهر النافذة مضغوطة أعلى الصفحة إن رُسمت داخله
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[86dvh] pb-[env(safe-area-inset-bottom)] sm:pb-0"
      >
        <div className="px-5 py-4 border-b border-neutral-200/80 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1117] truncate">
              {title}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
              مفعّل: <span className="font-semibold text-emerald-700">{enabledCount}</span>
              {' · '}
              غير مفعّل: <span className="font-semibold text-[#E65300]">{notEnabledCount}</span>
              {' · '}
              الإجمالي: {rows.length}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void fetchStatuses()}
              disabled={loading}
              aria-label="تحديث القائمة"
              className="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 hover:bg-neutral-50 disabled:opacity-60 text-neutral-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="min-w-[40px] min-h-[40px] rounded-xl text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="px-5 py-3 bg-[#F7F8FA] border-b border-neutral-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 bg-white border border-neutral-200 rounded-xl p-1 w-fit">
            {(
              [
                { id: 'all', label: `الكل (${rows.length})` },
                { id: 'enabled', label: `مفعّلون (${enabledCount})` },
                { id: 'not-enabled', label: `لم يفعّلوا (${notEnabledCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                  filter === tab.id
                    ? 'bg-[#0D1117] text-white'
                    : 'text-neutral-600 hover:text-[#0D1117]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:max-w-[210px]">
            <Search
              size={14}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالاسم..."
              className="w-full min-h-[38px] pr-8 pl-3 rounded-xl border border-neutral-200 bg-white text-xs outline-none focus:border-[#0D1117]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-neutral-200/70">
          {loading ? (
            <div className="p-6 space-y-3">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="h-11 rounded-xl bg-neutral-100 animate-pulse" />
              ))}
            </div>
          ) : errorMsg ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-xs text-red-700 font-medium">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void fetchStatuses()}
                className="min-h-[36px] px-4 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0D1117] cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="p-10 text-center space-y-1.5">
              <BellRing size={22} className="mx-auto text-neutral-300" />
              <p className="text-xs text-neutral-500">لا توجد نتائج مطابقة للتصفية الحالية.</p>
            </div>
          ) : (
            filteredRows.map((row) => (
              <div
                key={`${row.role}-${row.id}`}
                className="px-5 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0D1117] truncate">{row.name}</p>
                  <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                    {row.role === 'supervisor' ? 'مشرف' : 'طالب'}
                    {row.circle ? ` · ${row.circle}` : ''}
                    {row.isLinked && row.updatedAt
                      ? ` · آخر تحديث: ${formatArabicDateTime(row.updatedAt)}`
                      : ''}
                  </p>
                </div>

                {row.isLinked ? (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 shrink-0 tabular-nums">
                    <CheckCircle2 size={15} className="shrink-0" />
                    <span>
                      مفعّل
                      {row.deviceCount > 1 ? ` (${row.deviceCount} أجهزة)` : ''}
                    </span>
                  </div>
                ) : row.hasPermissionOnly ? (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 shrink-0">
                    <BellOff size={15} className="shrink-0" />
                    <span>بانتظار ربط الجهاز</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-400 shrink-0">
                    <BellOff size={15} className="shrink-0" />
                    <span>لم يفعّل</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

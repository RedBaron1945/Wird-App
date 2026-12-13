/**
 * بطاقة «فحص نظام إشعارات الهاتف» في لوحة الدعم الفني.
 * تفحص خطوة بخطوة كل ما يلزم لوصول الإشعار إلى الهاتف والموقع مغلق:
 * الـ Worker منشور، أسراره مضبوطة، مفتاح Google صحيح، نطاق الموقع مسموح،
 * عدد الأجهزة المرتبطة، ثم إرسال إشعار تجريبي فعلي إلى جهاز الدعم.
 */
import { useState } from 'react';
import { CheckCircle2, CircleAlert, Loader2, Stethoscope, XCircle } from 'lucide-react';
import { arrayUnion, collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import {
  checkPushWorkerHealth,
  getPushWorkerUrl,
  getWpnStatus,
  isUnregisteredTokenError,
  subscribeToWebPush,
  triggerWorkerWebPush,
} from '../../services/webPush';

// يربط جهاز الدعم الحالي برمز FCM جديد ويحفظه في push_tokens (لإصلاح رمز قديم)
async function relinkThisDevice(uid: string): Promise<boolean> {
  const result = await subscribeToWebPush({ forceNew: true });
  if (!result.token) return false;
  await setDoc(
    doc(db, 'push_tokens', uid),
    {
      userId: uid,
      role: 'support',
      token: result.token,
      tokens: arrayUnion(result.token),
      enabled: true,
      updatedAt: new Date().toISOString(),
      userAgent: navigator.userAgent.slice(0, 180),
    },
    { merge: true },
  );
  return true;
}

type CheckState = 'ok' | 'fail' | 'warn';

interface CheckRow {
  label: string;
  state: CheckState;
  detail: string;
}

// عدد المستخدمين الذين لديهم جهاز مرتبط فعليًا (رمز FCM محفوظ ومفعّل)
async function countLinkedDevices(): Promise<{ users: number; devices: number }> {
  const snap = await getDocs(collection(db, 'push_tokens'));
  let users = 0;
  let devices = 0;
  for (const d of snap.docs) {
    const data = d.data() as { enabled?: boolean; token?: unknown; tokens?: unknown };
    if (data.enabled !== true) continue;
    const set = new Set<string>();
    if (typeof data.token === 'string' && data.token) set.add(data.token);
    if (Array.isArray(data.tokens)) {
      for (const t of data.tokens) if (typeof t === 'string' && t) set.add(t);
    }
    if (set.size > 0) {
      users += 1;
      devices += set.size;
    }
  }
  return { users, devices };
}

export function PushDiagnosticsCard() {
  const [rows, setRows] = useState<CheckRow[] | null>(null);
  const [running, setRunning] = useState(false);

  const runChecks = async () => {
    setRunning(true);
    const out: CheckRow[] = [];
    try {
      const workerUrl = getPushWorkerUrl();
      const health = await checkPushWorkerHealth();

      if (!health.reachable) {
        out.push({
          label: 'الاتصال بخادم الإشعارات (Worker)',
          state: 'fail',
          detail:
            health.error === 'NETWORK_ERROR'
              ? `تعذر الاتصال بـ ${workerUrl}. إما أن الـ Worker غير منشور، أو أن رابط هذا الموقع (${window.location.origin}) غير مضاف في ALLOWED_ORIGINS.`
              : `رد الـ Worker بخطأ (${health.error}). تأكد من الرابط ${workerUrl}.`,
        });
      } else {
        out.push({
          label: 'الاتصال بخادم الإشعارات (Worker)',
          state: 'ok',
          detail: workerUrl,
        });
        out.push({
          label: 'نطاق الموقع مسموح (ALLOWED_ORIGINS)',
          state: health.originAllowed === false ? 'fail' : 'ok',
          detail:
            health.originAllowed === false
              ? `أضف ${window.location.origin} إلى ALLOWED_ORIGINS في إعدادات الـ Worker.`
              : window.location.origin,
        });
        out.push({
          label: 'أسرار الـ Worker مضبوطة',
          state: health.configured ? 'ok' : 'fail',
          detail: health.configured
            ? 'كل المتغيرات المطلوبة موجودة.'
            : `ناقص: ${health.missing.join('، ') || 'غير معروف'} (Settings ← Variables and Secrets).`,
        });
        if (health.configured) {
          out.push({
            label: 'مفتاح Google (Service Account)',
            state: health.oauthOk === false ? 'fail' : health.oauthOk ? 'ok' : 'warn',
            detail:
              health.oauthOk === false
                ? `رفضت Google المفتاح: ${health.oauthError || ''}. انسخ client_email و private_key من ملف Service Account من جديد.`
                : health.oauthOk
                  ? 'تم الحصول على صلاحية الإرسال من Google.'
                  : 'نسخة الـ Worker المنشورة قديمة ولا تدعم هذا الفحص؛ انشر cloudflare-worker/worker.js الجديد.',
          });
        }
      }

      try {
        const { users, devices } = await countLinkedDevices();
        out.push({
          label: 'الأجهزة المرتبطة بالإشعارات',
          state: users > 0 ? 'ok' : 'warn',
          detail:
            users > 0
              ? `${users} مستخدم (${devices} جهاز). من لم يفعّل الإشعارات لا يصله إشعار الهاتف؛ راجع «حالة تفعيل الإشعارات».`
              : 'لا يوجد أي جهاز مرتبط بعد؛ يجب أن يضغط كل مستخدم «تفعيل الإشعارات» على هاتفه.',
        });
      } catch {
        out.push({
          label: 'الأجهزة المرتبطة بالإشعارات',
          state: 'warn',
          detail: 'تعذرت قراءة push_tokens (تحقق من نشر قواعد الأمان).',
        });
      }

      // إرسال تجريبي فعلي إلى أجهزة حساب الدعم نفسه
      const uid = auth.currentUser?.uid || '';
      const permission = getWpnStatus();
      if (health.reachable && uid) {
        const sendOnce = () =>
          triggerWorkerWebPush({
            title: 'فحص إشعارات ورد',
            body: 'إذا ظهر هذا الإشعار على جهازك فنظام الإشعارات يعمل.',
            recipientId: uid,
            url: '/',
            tag: `wird-diag-${Date.now()}`,
          });
        let res = await sendOnce();
        // رمز الجهاز قديم (Device unregistered) أو غير محفوظ: يحذفه الـ Worker، ونربط هذا الجهاز برمز جديد ونعيد المحاولة
        let relinked = false;
        if (
          !(res.ok && res.sent > 0) &&
          permission === 'granted' &&
          (res.total === 0 || isUnregisteredTokenError(res.error))
        ) {
          relinked = await relinkThisDevice(uid).catch(() => false);
          if (relinked) res = await sendOnce();
        }
        if (relinked) {
          out.push({
            label: 'إعادة ربط هذا الجهاز',
            state: 'ok',
            detail: 'كان عنوان جهازك قديمًا ولم تعد Google تقبله، فحُذف وأُنشئ عنوان جديد تلقائيًا.',
          });
        }
        out.push({
          label: 'إرسال تجريبي إلى أجهزتك',
          state: res.ok && res.sent > 0 ? 'ok' : res.ok && res.total === 0 ? 'warn' : 'fail',
          detail:
            res.ok && res.sent > 0
              ? `أُرسل إلى ${res.sent} من ${res.total} جهاز. أغلق الموقع وجرّب مرة أخرى للتأكد من وصوله والموقع مغلق.`
              : res.ok && res.total === 0
                ? permission === 'granted'
                  ? 'لا يوجد جهاز مرتبط لحسابك؛ افتح الجرس واضغط «ربط هذا الجهاز».'
                  : 'لم تفعّل الإشعارات على هذا الجهاز؛ افتح الجرس واضغط «تفعيل الإشعارات».'
                : isUnregisteredTokenError(res.error)
                  ? 'عنوان جهازك قديم ولم تعد Google تقبله (حُذف تلقائيًا). اسمح بالإشعارات في هذا المتصفح ثم أعد الفحص ليُربط من جديد.'
                  : `فشل الإرسال: ${res.error || 'خطأ غير معروف'}`,
        });
      }
    } finally {
      setRows(out);
      setRunning(false);
    }
  };

  const icon = (state: CheckState) =>
    state === 'ok' ? (
      <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
    ) : state === 'warn' ? (
      <CircleAlert size={16} className="text-amber-600 shrink-0 mt-0.5" />
    ) : (
      <XCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
    );

  return (
    <section className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0D1117]">فحص نظام إشعارات الهاتف</h2>
          <p className="text-xs text-neutral-500 mt-1">
            يتحقق من كل ما يلزم لوصول الإشعار إلى الهاتف حتى والموقع مغلق.
          </p>
        </div>
        <button
          type="button"
          onClick={runChecks}
          disabled={running}
          className="min-h-[42px] px-4 rounded-xl bg-[#0D1117] hover:bg-black disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {running ? <Loader2 size={15} className="animate-spin" /> : <Stethoscope size={15} />}
          <span>{running ? 'جاري الفحص...' : 'ابدأ الفحص'}</span>
        </button>
      </div>

      {rows && (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.label}
              className="flex items-start gap-2.5 rounded-2xl border border-neutral-200/80 bg-[#F7F8FA] px-3.5 py-3"
            >
              {icon(row.state)}
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0D1117]">{row.label}</p>
                <p className="text-[11px] text-neutral-600 leading-relaxed break-words">
                  {row.detail}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

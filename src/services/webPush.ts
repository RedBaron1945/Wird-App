/**
 * خدمة إشعارات الويب الفورية (Web Push Notifications / FCM).
 * تتولى التحقق من دعم المتصفح، تسجيل عامل الخدمة وتفعيله، طلب الإذن،
 * استخراج رمز FCM عند توفر مفتاح VAPID، والإرسال عبر Cloudflare Worker المجاني.
 */
import {
  getMessaging,
  getToken,
  isSupported as isMessagingSupported,
  onMessage,
} from 'firebase/messaging';
import { app, auth } from '../firebase';
import { WpnStatus } from '../types';

// ملف Service Worker الخاص بإشعارات Firebase ونطاقه
const PUSH_SW_PATH = '/firebase-messaging-sw.js';
const PUSH_SW_SCOPE = '/firebase-cloud-messaging-push-scope';

const DEFAULT_VAPID_PUBLIC_KEY =
  'BNwfMRHsBoxLTu83h5g436Ry9DZGvlUgmvbIR5UkyJmCY3JytTpDezAb6fRq2y_UQ_xDtjfFbq253aw9C8WvCe0';
const DEFAULT_PUSH_WORKER_URL = 'https://werd-push-worker.bbrys005.workers.dev';

// مفتاح VAPID العام من ملف .env (مطلوب لاشتراك إشعارات الجوال)
export function getVapidPublicKey(): string {
  const key = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  return typeof key === 'string' && key.trim() ? key.trim() : DEFAULT_VAPID_PUBLIC_KEY;
}

// هل الجهاز آيفون أو آيباد؟
function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

// هل الموقع مفتوح كتطبيق مثبّت على الشاشة الرئيسية؟
function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/**
 * حالة إشعارات الجوال على هذا الجهاز: مدعومة، مسموحة، مرفوضة،
 * أو «ios-needs-install» (في الآيفون يجب تثبيت الموقع على الشاشة الرئيسية أولًا).
 */
export function getWpnStatus(): WpnStatus {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'unsupported';
  }
  if (isIOSDevice() && !isStandalonePWA()) {
    return 'ios-needs-install';
  }
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * ينتظر حتى يصبح عامل الخدمة الخاص بالدفع في الحالة active
 * لتجنّب خطأ "no active Service Worker" عند أول تفعيل على الجوال أو المتصفح.
 */
async function waitForActiveWorker(
  registration: ServiceWorkerRegistration,
): Promise<ServiceWorkerRegistration> {
  if (registration.active) return registration;

  const worker = registration.installing || registration.waiting;
  if (!worker) return registration;

  await new Promise<void>((resolve) => {
    const timeout = window.setTimeout(resolve, 6000);
    const onStateChange = () => {
      if (worker.state === 'activated' || worker.state === 'redundant') {
        window.clearTimeout(timeout);
        worker.removeEventListener('statechange', onStateChange);
        resolve();
      }
    };
    worker.addEventListener('statechange', onStateChange);
  });

  return registration;
}

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register(PUSH_SW_PATH, {
      scope: PUSH_SW_SCOPE,
    });
    return await waitForActiveWorker(registration);
  } catch {
    return null;
  }
}

// يعرض إشعارًا على الجهاز مباشرة (بدون خادم)
export async function showLocalPushNotification(
  title: string,
  body: string,
  url = '/',
  tag?: string,
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') return false;

  const safeUrl = url.startsWith('/') ? url : '/';
  const options: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/favicon-64x64.png',
    dir: 'rtl',
    lang: 'ar',
    ...(tag ? { tag } : {}),
    data: { url: safeUrl },
  };

  try {
    const registration = await registerPushServiceWorker();
    if (registration && typeof registration.showNotification === 'function') {
      await registration.showNotification(title, options);
      return true;
    }
    new Notification(title, options);
    return true;
  } catch {
    try {
      new Notification(title, options);
      return true;
    } catch {
      return false;
    }
  }
}

// نتيجة محاولة الاشتراك في إشعارات الجوال
export interface WpnSubscribeResult {
  status: WpnStatus;
  token: string | null;
  fcmReady: boolean;
  message: string;
}

/**
 * يستخرج رمز FCM بصمت دون طلب إذن جديد إذا كان المستخدم قد سمح بالإشعارات سابقًا.
 */
export async function refreshFcmTokenSilently(): Promise<string | null> {
  if (getWpnStatus() !== 'granted') return null;
  const vapidKey = getVapidPublicKey();
  if (!vapidKey) return null;

  try {
    const supported = await isMessagingSupported();
    if (!supported) return null;
    const registration = await registerPushServiceWorker();
    if (!registration) return null;

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });
    return token || null;
  } catch {
    return null;
  }
}

// يطلب إذن الإشعارات من المستخدم ثم يستخرج رمز FCM الخاص بهذا الجهاز
/**
 * يطلب إذن الإشعارات ويستخرج رمز FCM لهذا الجهاز.
 * forceNew: يلغي اشتراك الدفع الحالي أولًا فيُنشأ رمز جديد (لإصلاح رمز قديم رفضته Google: Device unregistered)
 */
export async function subscribeToWebPush(
  options: { forceNew?: boolean } = {},
): Promise<WpnSubscribeResult> {
  const initialStatus = getWpnStatus();
  if (initialStatus === 'ios-needs-install') {
    return {
      status: 'ios-needs-install',
      token: null,
      fcmReady: false,
      message:
        'على أجهزة iPhone و iPad يلزم أولًا تثبيت التطبيق عبر «مشاركة ← إضافة إلى الشاشة الرئيسية» ثم تفعيل الإشعارات.',
    };
  }

  if (initialStatus === 'unsupported') {
    return {
      status: 'unsupported',
      token: null,
      fcmReady: false,
      message: 'هذا المتصفح لا يدعم الإشعارات الفورية.',
    };
  }

  const isInIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    if (isInIframe) {
      return {
        status: permission,
        token: null,
        fcmReady: false,
        message:
          'المتصفح يمنع طلب إذن الإشعارات داخل نافذة المعاينة المدمجة. افتح التطبيق في تبويب مستقل ثم اضغط «تفعيل الإشعارات».',
      };
    }
    return {
      status: permission,
      token: null,
      fcmReady: false,
      message:
        permission === 'denied'
          ? 'تم حظر الإشعارات من المتصفح. يمكنك إعادة السماح بها من إعدادات الموقع بجانب شريط العنوان.'
          : 'لم يتم منح إذن الإشعارات. تأكد من عدم استخدام التصفح الخفي واضغط «السماح» عند ظهور نافذة المتصفح.',
    };
  }

  const registration = await registerPushServiceWorker();
  const vapidKey = getVapidPublicKey();

  if (!vapidKey) {
    return {
      status: 'granted',
      token: null,
      fcmReady: false,
      message:
        'تم تفعيل إشعارات المتصفح الفورية. لاستقبال إشعارات الخلفية عند إغلاق الموقع أضف مفتاح VITE_FIREBASE_VAPID_KEY.',
    };
  }

  try {
    const supported = await isMessagingSupported();
    if (!supported || !registration) {
      return {
        status: 'granted',
        token: null,
        fcmReady: false,
        message: 'تم تفعيل إشعارات المتصفح المحلية بنجاح.',
      };
    }

    if (options.forceNew) {
      try {
        const existing = await registration.pushManager.getSubscription();
        if (existing) await existing.unsubscribe();
      } catch {
        // تجاهل: سيُنشأ اشتراك جديد على أي حال
      }
    }

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    return {
      status: 'granted',
      token: token || null,
      fcmReady: Boolean(token),
      message: token
        ? 'تم تفعيل الإشعارات وربط الجهاز بنجاح لاستقبال التنبيهات حتى عند إغلاق التطبيق.'
        : 'تم منح إذن الإشعارات، ولكن تعذر استخراج رمز الجهاز حاليًا.',
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : '';
    return {
      status: 'granted',
      token: null,
      fcmReady: false,
      message: reason
        ? `تم منح الإذن، لكن تعذر ربط هذا الجهاز بالإشعارات (${reason}).`
        : 'تم منح إذن إشعارات المتصفح، لكن تعذر ربط هذا الجهاز بالإشعارات.',
    };
  }
}

// يستقبل الإشعارات أثناء فتح الموقع (لأن المتصفح لا يعرضها تلقائيًا في هذه الحالة)
export async function listenForegroundPush(
  onReceive: (title: string, body: string, tag?: string) => void,
): Promise<() => void> {
  try {
    const supported = await isMessagingSupported();
    if (!supported) return () => {};
    const messaging = getMessaging(app);
    return onMessage(messaging, (payload) => {
      const title = payload.notification?.title || payload.data?.title || 'إشعار جديد من ورد';
      const body = payload.notification?.body || payload.data?.body || '';
      const tag = payload.data?.tag;
      onReceive(title, body, tag);
    });
  } catch {
    return () => {};
  }
}

// عنوان Cloudflare Worker الذي يرسل الإشعارات (من VITE_PUSH_WORKER_URL)
export function getPushWorkerUrl(): string {
  const raw = import.meta.env.VITE_PUSH_WORKER_URL;
  const candidate = typeof raw === 'string' && raw.trim() ? raw.trim() : DEFAULT_PUSH_WORKER_URL;
  const withProtocol = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
  return withProtocol.replace(/\/+$/, '').replace(/\/(send-push|health)$/i, '');
}

// رد الـ Worker: كم جهازًا وصله الإشعار من أصل كم
export interface WorkerPushResult {
  ok: boolean;
  sent: number;
  total: number;
  error?: string;
}

/** هل الخطأ يعني أن رمز الجهاز قديم ولم يعد صالحًا؟ (يحذفه الـ Worker تلقائيًا) */
export function isUnregisteredTokenError(error?: string): boolean {
  return Boolean(
    error && /UNREGISTERED|NOT_FOUND|registration-token-not-registered|unregistered/i.test(error),
  );
}

export function formatPushDeliveryMessage(push: WorkerPushResult): string {
  if (push.ok && push.sent > 0) {
    return `تم إرسال الإشعار بنجاح (وصل إشعار الهاتف إلى ${push.sent} جهاز).`;
  }
  if (push.error === 'WORKER_URL_MISSING') {
    return 'تم الحفظ داخل المنصة فقط؛ إشعار الهاتف غير متاح لعدم ضبط رابط Worker (VITE_PUSH_WORKER_URL).';
  }
  if (push.error === 'NOT_SIGNED_IN') {
    return 'تم الحفظ داخل المنصة فقط؛ تعذر التحقق من جلسة المصادقة لإرسال إشعار الهاتف.';
  }
  if (!push.ok) {
    if (push.error === 'NETWORK_ERROR') {
      return 'تم الحفظ داخل المنصة، لكن تعذر الاتصال بـ Worker (تحقق من إضافة رابط هذا الموقع في ALLOWED_ORIGINS بإعدادات Worker).';
    }
    if (push.error?.startsWith('HTTP_404')) {
      return `تم الحفظ داخل المنصة، لكن رابط Worker غير صحيح أو غير منشور (${push.error}).`;
    }
    return `تم الحفظ داخل المنصة، لكن تعذر إرسال إشعار الهاتف (${push.error || 'خطأ في Worker'}).`;
  }
  if (push.total === 0) {
    return 'تم الحفظ داخل المنصة، لكن المستلم لم يفعّل الإشعارات على هاتفه بعد (لا يوجد رمز جهاز محفوظ).';
  }
  if (isUnregisteredTokenError(push.error)) {
    return 'تم الحفظ داخل المنصة، لكن أجهزة المستلم مسجّلة بعناوين قديمة (حُذفت تلقائيًا)؛ يلزمه فتح الموقع وربط جهازه من جديد.';
  }
  return `تم الحفظ داخل المنصة، لكن فشل إيصال إشعار الهاتف (${push.error || 'رمز الجهاز غير صالح'}).`;
}

/**
 * يطلب من Cloudflare Worker إرسال إشعار للجوالات.
 * يرسل معه رمز دخول Firebase ليتأكد الـ Worker أن المرسل مشرف أو دعم فني.
 */
export async function triggerWorkerWebPush(payload: {
  title: string;
  body: string;
  recipientId: string;
  url?: string;
  tag?: string;
}): Promise<WorkerPushResult> {
  const workerUrl = getPushWorkerUrl();
  const user = auth.currentUser;
  if (!workerUrl) {
    return { ok: false, sent: 0, total: 0, error: 'WORKER_URL_MISSING' };
  }
  if (!user) {
    return { ok: false, sent: 0, total: 0, error: 'NOT_SIGNED_IN' };
  }

  const endpoint = `${workerUrl}/send-push`;
  try {
    const idToken = await user.getIdToken();
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        title: payload.title,
        body: payload.body,
        recipientId: payload.recipientId,
        url: payload.url && payload.url.startsWith('/') ? payload.url : '/',
        ...(payload.tag ? { tag: payload.tag } : {}),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      sent?: number;
      total?: number;
      error?: string;
      detail?: string;
    };

    if (!res.ok) {
      return {
        ok: false,
        sent: 0,
        total: 0,
        error:
          data.detail ||
          data.error ||
          (res.status === 404 ? `HTTP_404: ${endpoint}` : `HTTP_${res.status}`),
      };
    }

    return {
      ok: Boolean(data.ok),
      sent: Number(data.sent || 0),
      total: Number(data.total || 0),
      error: data.detail,
    };
  } catch {
    return { ok: false, sent: 0, total: 0, error: 'NETWORK_ERROR' };
  }
}

/** نتيجة فحص Cloudflare Worker (من نقطة /health?deep=1) */
export interface PushWorkerHealth {
  reachable: boolean;
  configured: boolean;
  missing: string[];
  oauthOk: boolean | null;
  oauthError?: string;
  originAllowed: boolean | null;
  error?: string;
}

/**
 * يفحص Worker الإشعارات: هل هو منشور ويمكن الوصول إليه من هذا الموقع؟
 * هل أسراره مضبوطة؟ وهل يقبل Google مفتاح Service Account؟
 */
export async function checkPushWorkerHealth(): Promise<PushWorkerHealth> {
  const empty: PushWorkerHealth = {
    reachable: false,
    configured: false,
    missing: [],
    oauthOk: null,
    originAllowed: null,
  };
  const workerUrl = getPushWorkerUrl();
  if (!workerUrl) return { ...empty, error: 'WORKER_URL_MISSING' };
  try {
    const res = await fetch(`${workerUrl}/health?deep=1`, { cache: 'no-store' });
    if (!res.ok) return { ...empty, error: `HTTP_${res.status}` };
    const data = (await res.json()) as {
      configured?: boolean;
      missing?: string[];
      oauth?: { ok?: boolean; error?: string };
      originAllowed?: boolean | null;
    };
    return {
      reachable: true,
      configured: data.configured === true,
      missing: Array.isArray(data.missing) ? data.missing : [],
      oauthOk: data.oauth ? data.oauth.ok === true : null,
      oauthError: data.oauth?.error,
      // نسخة Worker القديمة لا ترسل هذا الحقل؛ وصول الرد أصلًا يعني أن النطاق مسموح
      originAllowed: typeof data.originAllowed === 'boolean' ? data.originAllowed : true,
    };
  } catch {
    // فشل الاتصال: الـ Worker غير منشور على هذا الرابط، أو نطاق الموقع غير مضاف في ALLOWED_ORIGINS
    return { ...empty, error: 'NETWORK_ERROR' };
  }
}

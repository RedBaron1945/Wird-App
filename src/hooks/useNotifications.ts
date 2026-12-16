/**
 * هوك إدارة الإشعارات الاقتصادية من Firestore (أحدث 15 إشعارًا فقط مع تحميل الأقدم عند الطلب)
 * وحالة إشعارات الويب الفورية (WPN) للمستخدم الحالي.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryDocumentSnapshot,
  setDoc,
  startAfter,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AppNotification, WpnStatus } from '../types';
import { useWird } from '../context/WirdContext';
import {
  getPushWorkerUrl,
  getVapidPublicKey,
  getWpnStatus,
  isUnregisteredTokenError,
  listenForegroundPush,
  refreshFcmTokenSilently,
  showLocalPushNotification,
  subscribeToWebPush,
  triggerWorkerWebPush,
  withTimeout,
  WorkerPushResult,
  WpnTimeoutError,
} from '../services/webPush';

// مفاتيح التخزين المحلي: إلغاء المستخدم للإشعارات، ومزامنة رمز FCM مرة واحدة لكل جلسة
const WPN_OPT_OUT_KEY = 'wird_wpn_opt_out_v1';
// آخر رمز جهاز حفظناه في Firestore (لمعرفة هل حذفه الـ Worker لأنه أصبح غير صالح)
const WPN_LAST_SYNCED_KEY = 'wird_fcm_last_synced_token_v1';
// علامة لمرة واحدة لكل جهاز وحساب: تجديد رمز الجهاز فورًا عند أول فتح بعد هذا التحديث،
// حتى لا يبقى رمز قديم رفضته Google محفوظًا وينتظر فشل إرسال لاكتشافه
const WPN_FRESH_KEY = 'wird_fcm_fresh_v2';
const TEST_NOTIFICATION_SENT_KEY = 'wird_test_notification_sent_v1';
// عدد الإشعارات التي تُحمَّل في كل دفعة
const NOTIFICATIONS_PAGE_SIZE = 15;

// هل أوقف المستخدم إشعارات الجوال بنفسه؟
function readOptOut(): boolean {
  try {
    return localStorage.getItem(WPN_OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

// يحفظ اختيار المستخدم بإيقاف أو تفعيل إشعارات الجوال
function writeOptOut(optOut: boolean): void {
  try {
    if (optOut) {
      localStorage.setItem(WPN_OPT_OUT_KEY, '1');
    } else {
      localStorage.removeItem(WPN_OPT_OUT_KEY);
    }
  } catch {
    // تجاهل تعذر الكتابة في التخزين المحلي
  }
}

function readLastSyncedToken(uid: string): string {
  try {
    return localStorage.getItem(`${WPN_LAST_SYNCED_KEY}:${uid}`) || '';
  } catch {
    return '';
  }
}

function writeLastSyncedToken(uid: string, token: string): void {
  try {
    if (token) localStorage.setItem(`${WPN_LAST_SYNCED_KEY}:${uid}`, token);
    else localStorage.removeItem(`${WPN_LAST_SYNCED_KEY}:${uid}`);
  } catch {
    // تجاهل تعذر الكتابة في التخزين المحلي
  }
}

function readFreshDone(uid: string): boolean {
  try {
    return localStorage.getItem(`${WPN_FRESH_KEY}:${uid}`) === '1';
  } catch {
    return true;
  }
}

function writeFreshDone(uid: string): void {
  try {
    localStorage.setItem(`${WPN_FRESH_KEY}:${uid}`, '1');
  } catch {
    // تجاهل تعذر الكتابة في التخزين المحلي
  }
}

function readTestNotificationSent(uid: string): boolean {
  if (!uid) return false;
  try {
    return localStorage.getItem(`${TEST_NOTIFICATION_SENT_KEY}:${uid}`) === '1';
  } catch {
    return false;
  }
}

function writeTestNotificationSent(uid: string): void {
  if (!uid) return;
  try {
    localStorage.setItem(`${TEST_NOTIFICATION_SENT_KEY}:${uid}`, '1');
  } catch {
    // تجاهل تعذر الكتابة في التخزين المحلي
  }
}

// يحوّل مستند الإشعار من Firestore إلى كائن مرتب مع قيم افتراضية آمنة
function normalizeNotificationDoc(id: string, data: Record<string, unknown>): AppNotification {
  return {
    id,
    title: typeof data.title === 'string' ? data.title : 'إشعار من ورد',
    body: typeof data.body === 'string' ? data.body : '',
    recipientId: typeof data.recipientId === 'string' ? data.recipientId : 'all',
    senderId: typeof data.senderId === 'string' ? data.senderId : '',
    senderName: typeof data.senderName === 'string' ? data.senderName : 'إدارة ورد',
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
    readBy: Array.isArray(data.readBy)
      ? data.readBy.filter((item): item is string => typeof item === 'string')
      : [],
    url: typeof data.url === 'string' ? data.url : '/',
  };
}

/**
 * هل هذا الإشعار موجّه لهذا المستخدم؟ يكون كذلك إذا كان:
 * للجميع (all)، أو له شخصيًا، أو لدوره (role:...)، أو لحلقته (circle:...)، أو هو من أرسله.
 */
function isNotificationForUser(
  item: AppNotification,
  uid: string,
  role: string,
  userCircle: string,
): boolean {
  return (
    item.recipientId === 'all' ||
    item.recipientId === uid ||
    item.recipientId === `role:${role}` ||
    (Boolean(userCircle) && item.recipientId === `circle:${userCircle}`) ||
    item.senderId === uid
  );
}

// بيانات الإشعار الذي يرسله المشرف أو الدعم الفني
export interface SendNotificationInput {
  title: string;
  body: string;
  recipientId: string;
}

/**
 * هوك الإشعارات: يعرض جرس الإشعارات داخل الموقع، ويدير اشتراك إشعارات الجوال (Push)،
 * ويرسل إشعارات جديدة عبر Firestore و Cloudflare Worker.
 */
export function useNotifications() {
  const { currentUser } = useWird();
  const [recentNotifications, setRecentNotifications] = useState<AppNotification[]>([]);
  const [olderNotifications, setOlderNotifications] = useState<AppNotification[]>([]);
  const [hasMoreNotifications, setHasMoreNotifications] = useState<boolean>(false);
  const [loadingMoreNotifications, setLoadingMoreNotifications] = useState<boolean>(false);
  const [wpnStatus, setWpnStatus] = useState<WpnStatus>(() => getWpnStatus());
  const [optedOut, setOptedOut] = useState<boolean>(() => readOptOut());
  const [fcmTokenSaved, setFcmTokenSaved] = useState<boolean>(false);
  const [tokenSyncChecked, setTokenSyncChecked] = useState<boolean>(false);
  const [wpnBusy, setWpnBusy] = useState<boolean>(false);
  const [wpnFeedback, setWpnFeedback] = useState<string | null>(null);

  const knownIdsRef = useRef<Set<string>>(new Set());
  const initialLoadedRef = useRef<boolean>(false);
  const lastCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const currentDeviceTokenRef = useRef<string>('');
  const recentPushTagsRef = useRef<Set<string>>(new Set());

  const uid = currentUser?.profile.id || '';
  const role = currentUser?.role;
  const userCircle =
    currentUser && 'circle' in currentUser.profile ? (currentUser.profile.circle || '').trim() : '';
  const senderName = currentUser?.profile.name || 'إدارة ورد';
  const hasVapidKey = Boolean(getVapidPublicKey());
  const isWpnActive = wpnStatus === 'granted' && !optedOut;
  const [hasSentTestNotification, setHasSentTestNotification] = useState<boolean>(() =>
    readTestNotificationSent(uid),
  );

  useEffect(() => {
    setWpnStatus(getWpnStatus());
    setHasSentTestNotification(readTestNotificationSent(uid));
    setFcmTokenSaved(false);
    setTokenSyncChecked(false);
  }, [uid]);

  // مزامنة أحدث 15 إشعارًا فقط لتقليل استهلاك القراءات اليومي
  useEffect(() => {
    if (!uid || !role) {
      setRecentNotifications([]);
      setOlderNotifications([]);
      setHasMoreNotifications(false);
      knownIdsRef.current.clear();
      initialLoadedRef.current = false;
      lastCursorRef.current = null;
      return;
    }

    const latestQuery = query(
      collection(db, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(NOTIFICATIONS_PAGE_SIZE),
    );

    const unsub = onSnapshot(
      latestQuery,
      (snap) => {
        if (!lastCursorRef.current && snap.docs.length > 0) {
          lastCursorRef.current = snap.docs[snap.docs.length - 1];
        }
        if (olderNotifications.length === 0) {
          setHasMoreNotifications(snap.docs.length >= NOTIFICATIONS_PAGE_SIZE);
        }

        const relevant = snap.docs
          .map((d) => normalizeNotificationDoc(d.id, d.data() as Record<string, unknown>))
          .filter((item) => isNotificationForUser(item, uid, role, userCircle));

        if (initialLoadedRef.current && getWpnStatus() === 'granted' && !readOptOut()) {
          for (const item of relevant) {
            if (
              !knownIdsRef.current.has(item.id) &&
              item.senderId !== uid &&
              !item.readBy.includes(uid)
            ) {
              const tag = `notif-${item.id}`;
              if (!recentPushTagsRef.current.has(tag)) {
                recentPushTagsRef.current.add(tag);
                void showLocalPushNotification(item.title, item.body, item.url, tag);
              }
            }
          }
        }

        knownIdsRef.current = new Set(relevant.map((item) => item.id));
        initialLoadedRef.current = true;
        setRecentNotifications(relevant);
      },
      () => {
        // تتجاهل الصلاحيات الممنوعة بهدوء دون تعطيل الواجهة
      },
    );

    return () => unsub();
  }, [uid, role, userCircle]);

  const notifications = useMemo(() => {
    const map = new Map<string, AppNotification>();
    for (const item of recentNotifications) map.set(item.id, item);
    for (const item of olderNotifications) {
      if (!map.has(item.id)) map.set(item.id, item);
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [recentNotifications, olderNotifications]);

  // تحميل دفعة أقدم من الإشعارات عند الضغط على «عرض المزيد»
  const loadMoreNotifications = useCallback(async () => {
    if (!uid || !role || !lastCursorRef.current || loadingMoreNotifications) {
      return;
    }
    setLoadingMoreNotifications(true);
    try {
      const nextSnap = await getDocs(
        query(
          collection(db, 'notifications'),
          orderBy('createdAt', 'desc'),
          startAfter(lastCursorRef.current),
          limit(NOTIFICATIONS_PAGE_SIZE),
        ),
      );

      if (nextSnap.docs.length > 0) {
        lastCursorRef.current = nextSnap.docs[nextSnap.docs.length - 1];
      }
      setHasMoreNotifications(nextSnap.docs.length >= NOTIFICATIONS_PAGE_SIZE);

      const extra = nextSnap.docs
        .map((d) => normalizeNotificationDoc(d.id, d.data() as Record<string, unknown>))
        .filter((item) => isNotificationForUser(item, uid, role, userCircle));

      if (extra.length > 0) {
        setOlderNotifications((prev) => [...prev, ...extra]);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    } finally {
      setLoadingMoreNotifications(false);
    }
  }, [uid, role, userCircle, loadingMoreNotifications]);

  // ربط هذا الجهاز تلقائيًا عند كل فتح للتطبيق (دون انتظار ضغط زر): إن لم يكن رمز الجهاز محفوظًا
  // في push_tokens يُحفظ من جديد، وإن فشل استخراجه بصمت يُنشأ اشتراك جديد فورًا. وإن كان قد حُفظ
  // سابقًا ثم حذفه الـ Worker لأن Google رفضته (Device unregistered)، يُنشأ رمز جديد بدل الميت،
  // وتُحذف رموز هذا الجهاز القديمة من المستند.
  useEffect(() => {
    if (!uid || !role || !isWpnActive || !hasVapidKey) {
      setTokenSyncChecked(false);
      return;
    }
    let active = true;

    void (async () => {
      let token = await refreshFcmTokenSilently();
      if (!active) return;
      const lastSynced = readLastSyncedToken(uid);
      const staleTokens = new Set<string>();

      // ربط فوري دون ضغط أي زر:
      // - إن فشل استخراج الرمز بصمت (والإذن ممنوح) نعيد المحاولة باشتراك جديد مباشرة
      // - وعند أول فتح بعد التحديث يأخذ الجهاز رمزًا جديدًا مرة واحدة ويُحذف القديم
      const needsFresh = !readFreshDone(uid);
      if (!token || needsFresh) {
        const fresh = await subscribeToWebPush({ forceNew: true });
        if (!active) return;
        if (fresh.token) {
          if (token && token !== fresh.token) staleTokens.add(token);
          token = fresh.token;
          writeFreshDone(uid);
        }
      }
      if (!token) {
        setFcmTokenSaved(false);
        setTokenSyncChecked(true);
        return;
      }
      if (lastSynced && lastSynced !== token) staleTokens.add(lastSynced);

      try {
        const snap = await getDoc(doc(db, 'push_tokens', uid));
        const data = (snap.exists() ? snap.data() : {}) as { enabled?: boolean; tokens?: unknown };
        const savedTokens = Array.isArray(data.tokens) ? data.tokens : [];
        const savedStale = [...staleTokens].filter((t) => savedTokens.includes(t));
        if (savedTokens.includes(token) && data.enabled === true && savedStale.length === 0) {
          currentDeviceTokenRef.current = token;
          writeLastSyncedToken(uid, token);
          if (!active) return;
          setFcmTokenSaved(true);
          setTokenSyncChecked(true);
          return;
        }
        // الرمز حُفظ سابقًا ثم حذفه الـ Worker لأن Google رفضته: ننشئ رمزًا جديدًا بدل إعادة حفظ الميت
        if (!savedTokens.includes(token) && lastSynced === token) {
          const fresh = await subscribeToWebPush({ forceNew: true });
          if (fresh.token && fresh.token !== token) {
            token = fresh.token;
          }
        }
        if (!active) return;
        currentDeviceTokenRef.current = token;
        await withTimeout(
          setDoc(
            doc(db, 'push_tokens', uid),
            {
              userId: uid,
              role,
              token,
              tokens: arrayUnion(token),
              enabled: true,
              updatedAt: new Date().toISOString(),
              userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 180) : '',
            },
            { merge: true },
          ),
          15000,
          'save',
        );
        const toRemove = savedStale.filter((t) => t !== token);
        if (toRemove.length > 0) {
          // حذف رموز هذا الجهاز القديمة (لا يمكن arrayUnion و arrayRemove على الحقل نفسه في كتابة واحدة)
          await setDoc(
            doc(db, 'push_tokens', uid),
            { tokens: arrayRemove(...toRemove) },
            { merge: true },
          );
        }
        writeLastSyncedToken(uid, token);
        if (!active) return;
        setFcmTokenSaved(true);
        setTokenSyncChecked(true);
      } catch (error) {
        if (!active) return;
        setFcmTokenSaved(false);
        setTokenSyncChecked(true);
        handleFirestoreError(error, OperationType.WRITE, `push_tokens/${uid}`);
      }
    })();

    return () => {
      active = false;
    };
  }, [uid, role, isWpnActive, hasVapidKey]);

  // الاستماع لرسائل FCM عند فتح التطبيق في المقدمة مع منع التكرار
  useEffect(() => {
    if (!isWpnActive) return;
    let active = true;
    let unsub: (() => void) | null = null;

    void listenForegroundPush((title, body, tag) => {
      if (!active) return;
      if (tag && recentPushTagsRef.current.has(tag)) return;
      if (tag) recentPushTagsRef.current.add(tag);
      void showLocalPushNotification(title, body, '/', tag);
    }).then((fn) => {
      if (active) {
        unsub = fn;
      } else {
        fn();
      }
    });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [isWpnActive]);

  const unreadCount = useMemo(() => {
    if (!uid) return 0;
    return notifications.filter((n) => n.senderId !== uid && !n.readBy.includes(uid)).length;
  }, [notifications, uid]);

  // تفعيل الإشعارات؛ ومع forceNew يُنشأ رمز جديد للجهاز (عند «ربط هذا الجهاز» لإصلاح رمز قديم)
  const enableWpn = useCallback(
    async (forceNew: boolean = false) => {
      if (!uid || !role) return;
      setWpnBusy(true);
      setWpnFeedback(null);
      try {
        const result = await subscribeToWebPush({ forceNew: forceNew === true });
        setWpnStatus(result.status);
        setWpnFeedback(result.message);

        if (result.status === 'granted') {
          writeOptOut(false);
          setOptedOut(false);
          if (result.token) {
            currentDeviceTokenRef.current = result.token;
          }

          let savedToFirestore = false;
          try {
            // setDoc لا ينتهي إلا بعد تأكيد الخادم؛ مع اتصال ضعيف قد يطول بلا حد، فنكتفي بـ 15 ثانية
            // (Firestore يكمل الحفظ تلقائيًا عند عودة الاتصال)
            await withTimeout(
              setDoc(
                doc(db, 'push_tokens', uid),
                {
                  userId: uid,
                  role,
                  token: result.token || '',
                  ...(result.token ? { tokens: arrayUnion(result.token) } : {}),
                  enabled: true,
                  updatedAt: new Date().toISOString(),
                  userAgent:
                    typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 180) : '',
                },
                { merge: true },
              ),
              15000,
              'save',
            );
            savedToFirestore = Boolean(result.token);
            if (result.token) writeLastSyncedToken(uid, result.token);
          } catch (error) {
            if (error instanceof WpnTimeoutError) {
              if (result.token) writeLastSyncedToken(uid, result.token);
              setWpnFeedback(
                'تم تفعيل الإشعارات على هذا الجهاز، والاتصال بطيء الآن؛ سيكتمل الربط تلقائيًا عند تحسن الاتصال أو عند فتح الموقع مرة أخرى.',
              );
            } else {
              handleFirestoreError(error, OperationType.WRITE, `push_tokens/${uid}`);
            }
          }
          setFcmTokenSaved(savedToFirestore);
          setTokenSyncChecked(true);
        }
      } finally {
        setWpnBusy(false);
      }
    },
    [uid, role],
  );

  const disableWpn = useCallback(async () => {
    if (!uid || !role) return;
    setWpnBusy(true);
    setWpnFeedback(null);
    try {
      writeOptOut(true);
      setOptedOut(true);
      setFcmTokenSaved(false);
      const tokenToRemove = currentDeviceTokenRef.current;
      currentDeviceTokenRef.current = '';
      writeLastSyncedToken(uid, '');
      await withTimeout(
        setDoc(
          doc(db, 'push_tokens', uid),
          {
            userId: uid,
            role,
            token: '',
            ...(tokenToRemove ? { tokens: arrayRemove(tokenToRemove) } : {}),
            enabled: false,
            updatedAt: new Date().toISOString(),
          },
          { merge: true },
        ),
        15000,
        'save',
      ).catch((error) => {
        handleFirestoreError(error, OperationType.UPDATE, `push_tokens/${uid}`);
      });
      setWpnFeedback('تم إيقاف إشعارات المتصفح على هذا الجهاز.');
    } finally {
      setWpnBusy(false);
    }
  }, [uid, role]);

  const sendTestNotification = useCallback(async () => {
    if (hasSentTestNotification) return;
    const workerUrl = getPushWorkerUrl();
    if (workerUrl && uid && hasVapidKey) {
      const sendOnce = () =>
        triggerWorkerWebPush({
          title: 'إشعار تجريبي من ورد',
          body: 'ستصلك تنبيهات الورد على جهازك بنجاح.',
          recipientId: uid,
          url: '/',
          tag: `wird-test-${Date.now()}`,
        });
      setWpnBusy(true);
      let res: WorkerPushResult;
      try {
        res = await sendOnce();
      } finally {
        setWpnBusy(false);
      }
      // رمز الجهاز قديم (رفضته Google) أو غير محفوظ: نربط الجهاز برمز جديد ثم نعيد المحاولة مرة واحدة
      if (!(res.ok && res.sent > 0) && (res.total === 0 || isUnregisteredTokenError(res.error))) {
        await enableWpn(true);
        setWpnBusy(true);
        try {
          res = await sendOnce();
        } finally {
          setWpnBusy(false);
        }
      }
      if (res.ok && res.sent > 0) {
        writeTestNotificationSent(uid);
        setHasSentTestNotification(true);
        setWpnFeedback('تم إرسال الإشعار التجريبي إلى جهازك بنجاح.');
        return;
      }
      if (res.ok && res.total === 0) {
        setWpnFeedback(
          'لم يُحفظ رمز الإشعارات لهذا الجهاز بعد؛ أعد تحميل الصفحة أو تحقق من السماح بالإشعارات في المتصفح.',
        );
        return;
      }
      setWpnFeedback(`تعذر إرسال إشعار الهاتف (${res.error || 'فشل الإرسال'}).`);
      return;
    }

    const shown = await showLocalPushNotification(
      'إشعار تجريبي من تطبيق ورد',
      'تم تفعيل الإشعارات المحلية على هذا المتصفح.',
    );
    if (shown) {
      writeTestNotificationSent(uid);
      setHasSentTestNotification(true);
    }
    setWpnFeedback(
      shown
        ? !workerUrl
          ? 'ظهر تنبيه محلي على هذا المتصفح فقط؛ لتلقي الإشعارات من الدعم الفني أضف VITE_PUSH_WORKER_URL.'
          : 'ظهر تنبيه محلي على هذا المتصفح فقط؛ لربط الجهاز بالإشعارات البعيدة أضف VITE_FIREBASE_VAPID_KEY.'
        : 'تعذر عرض الإشعار؛ تأكد من السماح بالإشعارات في إعدادات المتصفح.',
    );
  }, [uid, hasVapidKey, hasSentTestNotification, enableWpn]);

  const markAsRead = useCallback(
    async (notificationId: string) => {
      if (!uid) return;
      setOlderNotifications((prev) =>
        prev.map((n) =>
          n.id === notificationId && !n.readBy.includes(uid)
            ? { ...n, readBy: [...n.readBy, uid] }
            : n,
        ),
      );
      try {
        await setDoc(
          doc(db, 'notifications', notificationId),
          { readBy: arrayUnion(uid) },
          { merge: true },
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
      }
    },
    [uid],
  );

  const markAllAsRead = useCallback(async () => {
    if (!uid) return;
    const unread = notifications.filter((n) => n.senderId !== uid && !n.readBy.includes(uid));
    if (unread.length === 0) return;

    setOlderNotifications((prev) =>
      prev.map((n) => (!n.readBy.includes(uid) ? { ...n, readBy: [...n.readBy, uid] } : n)),
    );

    const batch = writeBatch(db);
    for (const item of unread) {
      batch.set(doc(db, 'notifications', item.id), { readBy: arrayUnion(uid) }, { merge: true });
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  }, [uid, notifications]);

  const sendNotification = useCallback(
    async (input: SendNotificationInput): Promise<WorkerPushResult> => {
      if (!uid || (role !== 'supervisor' && role !== 'support')) {
        throw new Error('لا تملك صلاحية إرسال الإشعارات.');
      }
      const cleanTitle = input.title.trim().slice(0, 100);
      const cleanBody = input.body.trim().slice(0, 400);
      const cleanRecipient = input.recipientId.trim() || 'role:student';

      if (!cleanTitle || !cleanBody) {
        throw new Error('يرجى إدخال عنوان ونص الإشعار.');
      }

      try {
        const ref = await addDoc(collection(db, 'notifications'), {
          title: cleanTitle,
          body: cleanBody,
          recipientId: cleanRecipient,
          senderId: uid,
          senderName,
          createdAt: new Date().toISOString(),
          readBy: [uid],
          url: '/',
        });

        return await triggerWorkerWebPush({
          title: cleanTitle,
          body: cleanBody,
          recipientId: cleanRecipient,
          url: '/',
          tag: `notif-${ref.id}`,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'notifications');
        throw error;
      }
    },
    [uid, role, senderName],
  );

  return {
    notifications,
    unreadCount,
    hasMoreNotifications,
    loadingMoreNotifications,
    loadMoreNotifications,
    wpnStatus,
    isWpnActive,
    hasVapidKey,
    fcmTokenSaved,
    needsDeviceLink: isWpnActive && hasVapidKey && tokenSyncChecked && !fcmTokenSaved,
    wpnBusy,
    wpnFeedback,
    hasSentTestNotification,
    canSendNotifications: role === 'supervisor' || role === 'support',
    enableWpn,
    disableWpn,
    sendTestNotification,
    markAsRead,
    markAllAsRead,
    sendNotification,
  };
}

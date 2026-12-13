/**
 * هوك إدارة إعدادات المهلة الأسبوعية والإشعارات المخصصة والتلقائية في لوحة الدعم الفني
 * بقراءات اقتصادية (getDoc للإعدادات وتحميل دفعات من الإشعارات عند فتح التبويب فقط).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  QueryDocumentSnapshot,
  setDoc,
  startAfter,
  where,
} from 'firebase/firestore';
import { SUPPORT_UID } from '../data/linkedAccounts';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { triggerWorkerWebPush, WorkerPushResult } from '../services/webPush';
import {
  AppNotification,
  AutoNotificationSettings,
  StudentProfile,
  WeeklyDeadlineSettings,
} from '../types';
import {
  DEFAULT_AUTO_NOTIFICATIONS,
  DEFAULT_WEEKLY_DEADLINE,
  getNowPartsInTimeZone,
  isValidTimeHHMM,
  normalizeAutoNotificationSettings,
  normalizeWeeklyDeadlineSettings,
} from '../utils/wirdDeadline';
import { normalizeWirdEntryDoc } from '../utils/wirdNormalizers';
import { getEntryTotalPages } from '../utils/wirdStats';

// عدد الإشعارات المعروضة في كل دفعة بلوحة الدعم
const SUPPORT_NOTIFS_PAGE_SIZE = 20;

// يحوّل مستند الإشعار من Firestore إلى كائن مرتب مع قيم افتراضية
function normalizeNotificationDoc(id: string, data: Record<string, unknown>): AppNotification {
  return {
    id,
    title: typeof data.title === 'string' ? data.title : 'إشعار من ورد',
    body: typeof data.body === 'string' ? data.body : '',
    recipientId: typeof data.recipientId === 'string' ? data.recipientId : 'all',
    senderId: typeof data.senderId === 'string' ? data.senderId : '',
    senderName: typeof data.senderName === 'string' ? data.senderName : 'الدعم الفني',
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
    readBy: Array.isArray(data.readBy)
      ? data.readBy.filter((item): item is string => typeof item === 'string')
      : [],
    url: typeof data.url === 'string' ? data.url : '/',
  };
}

// هوك إعدادات الدعم الفني: المهلة الأسبوعية، الإشعارات التلقائية، وسجل الإشعارات المرسلة
export function useSupportSettingsAndNotifs(students: StudentProfile[], senderName: string) {
  const [deadlineSettings, setDeadlineSettings] =
    useState<WeeklyDeadlineSettings>(DEFAULT_WEEKLY_DEADLINE);
  const [autoNotificationSettings, setAutoNotificationSettings] =
    useState<AutoNotificationSettings>(DEFAULT_AUTO_NOTIFICATIONS);
  const [allNotifications, setAllNotifications] = useState<AppNotification[]>([]);
  const [notifsLoaded, setNotifsLoaded] = useState(false);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [hasMoreNotifs, setHasMoreNotifs] = useState(false);

  const lastNotifCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);

  // قراءة الإعدادين لمرة واحدة فقط عند الفتح (قراءتان إجمالًا بدل اشتراكات مفتوحة)
  useEffect(() => {
    let active = true;
    void Promise.all([
      getDoc(doc(db, 'settings', 'wird_deadline')),
      getDoc(doc(db, 'settings', 'notifications')),
    ])
      .then(([deadlineSnap, autoSnap]) => {
        if (!active) return;
        if (deadlineSnap.exists()) {
          setDeadlineSettings(
            normalizeWeeklyDeadlineSettings(deadlineSnap.data() as Record<string, unknown>),
          );
        }
        if (autoSnap.exists()) {
          setAutoNotificationSettings(
            normalizeAutoNotificationSettings(autoSnap.data() as Record<string, unknown>),
          );
        }
      })
      .catch(() => {
        // تنتظر نشر قواعد settings دون تعطيل الواجهة
      });

    return () => {
      active = false;
    };
  }, []);

  // تحميل أحدث 20 إشعارًا فقط عند فتح تبويب الإشعارات
  const loadInitialNotifications = useCallback(async () => {
    if (notifsLoaded || loadingNotifs) return;
    setLoadingNotifs(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'notifications'),
          orderBy('createdAt', 'desc'),
          limit(SUPPORT_NOTIFS_PAGE_SIZE),
        ),
      );
      lastNotifCursorRef.current = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
      setHasMoreNotifs(snap.docs.length >= SUPPORT_NOTIFS_PAGE_SIZE);
      setAllNotifications(
        snap.docs.map((d) => normalizeNotificationDoc(d.id, d.data() as Record<string, unknown>)),
      );
      setNotifsLoaded(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    } finally {
      setLoadingNotifs(false);
    }
  }, [notifsLoaded, loadingNotifs]);

  // تحميل دفعة أقدم من سجل الإشعارات
  const loadMoreNotifications = useCallback(async () => {
    if (!lastNotifCursorRef.current || loadingNotifs) return;
    setLoadingNotifs(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'notifications'),
          orderBy('createdAt', 'desc'),
          startAfter(lastNotifCursorRef.current),
          limit(SUPPORT_NOTIFS_PAGE_SIZE),
        ),
      );
      if (snap.docs.length > 0) {
        lastNotifCursorRef.current = snap.docs[snap.docs.length - 1];
      }
      setHasMoreNotifs(snap.docs.length >= SUPPORT_NOTIFS_PAGE_SIZE);
      const extra = snap.docs.map((d) =>
        normalizeNotificationDoc(d.id, d.data() as Record<string, unknown>),
      );
      setAllNotifications((prev) => {
        const byId = new Map(prev.map((n) => [n.id, n]));
        for (const item of extra) byId.set(item.id, item);
        return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    } finally {
      setLoadingNotifs(false);
    }
  }, [loadingNotifs]);

  // حفظ موعد إغلاق التسجيل الأسبوعي في settings/wird_deadline
  const saveWeeklyDeadline = useCallback(async (input: WeeklyDeadlineSettings) => {
    if (
      !Number.isInteger(input.cutoffDayOfWeek) ||
      input.cutoffDayOfWeek < 0 ||
      input.cutoffDayOfWeek > 6
    ) {
      throw new Error('يوم الإغلاق الأسبوعي غير صالح.');
    }
    if (!isValidTimeHHMM(input.cutoffTime)) {
      throw new Error('صيغة الوقت غير صالحة.');
    }

    const payload: WeeklyDeadlineSettings = {
      enabled: Boolean(input.enabled),
      cutoffDayOfWeek: input.cutoffDayOfWeek,
      cutoffTime: input.cutoffTime,
      timeZone: input.timeZone.trim() || 'Asia/Riyadh',
      updatedAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'settings', 'wird_deadline'), payload, {
        merge: true,
      });
      setDeadlineSettings(payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/wird_deadline');
      throw error;
    }
  }, []);

  // حفظ إعدادات التذكيرات التلقائية في settings/notifications (يقرؤها Cloudflare Worker ليرسلها في موعدها)
  const saveAutoNotifications = useCallback(async (input: AutoNotificationSettings) => {
    const normalized = normalizeAutoNotificationSettings(
      input as unknown as Record<string, unknown>,
    );
    const payload: AutoNotificationSettings = {
      ...normalized,
      updatedAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'settings', 'notifications'), payload, {
        merge: true,
      });
      setAutoNotificationSettings(payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/notifications');
      throw error;
    }
  }, []);

  const sendCustomNotification = useCallback(
    async (input: {
      title: string;
      body: string;
      recipientId: string;
    }): Promise<WorkerPushResult> => {
      const cleanTitle = input.title.trim().slice(0, 100);
      const cleanBody = input.body.trim().slice(0, 400);
      const cleanRecipient = input.recipientId.trim() || 'role:student';

      if (!cleanTitle || !cleanBody) {
        throw new Error('يرجى كتابة عنوان ونص الإشعار.');
      }

      const createdAt = new Date().toISOString();
      const docData = {
        title: cleanTitle,
        body: cleanBody,
        recipientId: cleanRecipient,
        senderId: SUPPORT_UID,
        senderName: senderName || 'الدعم الفني',
        createdAt,
        readBy: [SUPPORT_UID],
        url: '/',
      };

      try {
        const ref = await addDoc(collection(db, 'notifications'), docData);
        setAllNotifications((prev) => [{ id: ref.id, ...docData }, ...prev]);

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
    [senderName],
  );

  const deleteNotificationPermanently = useCallback(async (notificationId: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', notificationId));
      setAllNotifications((prev) => prev.filter((n) => n.id !== notificationId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `notifications/${notificationId}`);
      throw error;
    }
  }, []);

  const sendMissingWirdReminderNow = useCallback(
    async (config: AutoNotificationSettings['dailyMissingReminder']) => {
      const { dateISO: todayISO } = getNowPartsInTimeZone(new Date(), deadlineSettings.timeZone);

      // قراءة سجلات اليوم فقط بدل تحميل كامل سجل الورد
      const todaySnap = await getDocs(
        query(collection(db, 'wird_entries'), where('date', '==', todayISO)),
      );
      const loggedToday = new Set(
        todaySnap.docs
          .map((d) => normalizeWirdEntryDoc(d.id, d.data() as Record<string, unknown>))
          .filter((e) => getEntryTotalPages(e) > 0)
          .map((e) => e.studentId),
      );

      const missingStudents = students.filter((stu) => !stu.disabled && !loggedToday.has(stu.id));
      if (missingStudents.length === 0) {
        return { count: 0, pushSent: 0, pushError: undefined as string | undefined };
      }

      const cleanTitle = config.title.trim().slice(0, 100) || 'تذكير بالورد القرآني';
      const createdItems: AppNotification[] = [];
      let pushSent = 0;
      let lastPushError: string | undefined;

      for (const stu of missingStudents) {
        const personalizedBody = config.bodyTemplate
          .replaceAll('{name}', stu.name || 'طالبنا الكريم')
          .trim()
          .slice(0, 400);

        const docData = {
          title: cleanTitle,
          body: personalizedBody,
          recipientId: stu.id,
          senderId: SUPPORT_UID,
          senderName: 'تذكير ورد التلقائي',
          createdAt: new Date().toISOString(),
          readBy: [] as string[],
          url: '/',
        };
        const ref = await addDoc(collection(db, 'notifications'), docData);
        createdItems.push({ id: ref.id, ...docData });

        const pushRes = await triggerWorkerWebPush({
          title: cleanTitle,
          body: personalizedBody,
          recipientId: stu.id,
          url: '/',
          tag: `notif-${ref.id}`,
        });
        pushSent += pushRes.sent;
        if (!pushRes.ok && pushRes.error && !lastPushError) {
          lastPushError = pushRes.error;
        }
      }

      setAllNotifications((prev) => [...createdItems, ...prev]);
      return {
        count: missingStudents.length,
        pushSent,
        pushError: lastPushError,
      };
    },
    [students, deadlineSettings.timeZone],
  );

  return {
    deadlineSettings,
    autoNotificationSettings,
    allNotifications,
    loadingNotifs,
    hasMoreNotifs,
    loadInitialNotifications,
    loadMoreNotifications,
    saveWeeklyDeadline,
    saveAutoNotifications,
    sendCustomNotification,
    deleteNotificationPermanently,
    sendMissingWirdReminderNow,
  };
}

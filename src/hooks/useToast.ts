/**
 * هوك صغير لرسالة التأكيد المؤقتة (Toast): تظهر الرسالة ثم تختفي تلقائيًا بعد 4.5 ثانية.
 * يستخدمه المكوّن ToastBanner في لوحتي الطالب والمشرف.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

const TOAST_DURATION_MS = 4500;

export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const showToast = useCallback((text: string) => {
    window.clearTimeout(timerRef.current); // إلغاء مؤقت الرسالة السابقة إن وُجدت
    setMessage(text);
    timerRef.current = window.setTimeout(() => setMessage(null), TOAST_DURATION_MS);
  }, []);

  const hideToast = useCallback(() => setMessage(null), []);

  // تنظيف المؤقت عند إغلاق الشاشة
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return { toastMessage: message, showToast, hideToast };
}

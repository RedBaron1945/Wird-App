/**
 * شريط الإشعار المؤقت لعرض رسائل تأكيد الحفظ أو التحديث أو الحذف.
 * الرسالة وإخفاؤها التلقائي يديرهما الهوك useToast.
 */
import { CheckCircle2 } from 'lucide-react';

interface ToastBannerProps {
  message: string | null;
  onClose: () => void;
}

export function ToastBanner({ message, onClose }: ToastBannerProps) {
  // لا توجد رسالة ← لا نعرض شيئًا
  if (!message) return null;

  return (
    <div
      role="status"
      className="p-3.5 sm:p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5">
        <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="text-xs text-emerald-800 hover:underline shrink-0 cursor-pointer"
      >
        إغلاق
      </button>
    </div>
  );
}

/**
 * نافذة تأكيد موحّدة لإجراءات لوحة الدعم الفني (الحذف النهائي بتأكيد كتابي، التعطيل/التفعيل، والإرسال الجماعي).
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Power, Send, Trash2, X } from 'lucide-react';

interface SupportConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  note?: string;
  confirmLabel: string;
  variant?: 'danger' | 'warning' | 'primary';
  requireTypedText?: string;
  checkboxLabel?: string;
  checkboxDefaultChecked?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (checkboxChecked: boolean) => void;
}

// نافذة تأكيد عامة قبل العمليات الخطيرة (مثل الحذف)
export function SupportConfirmModal({
  isOpen,
  title,
  description,
  note,
  confirmLabel,
  variant = 'danger',
  requireTypedText,
  checkboxLabel,
  checkboxDefaultChecked = true,
  busy = false,
  onCancel,
  onConfirm,
}: SupportConfirmModalProps) {
  const [checked, setChecked] = useState(checkboxDefaultChecked);
  const [typedText, setTypedText] = useState('');

  useEffect(() => {
    if (isOpen) {
      setChecked(checkboxDefaultChecked);
      setTypedText('');
    }
  }, [isOpen, checkboxDefaultChecked]);

  // إعادة خانة الاختيار لقيمتها الافتراضية عند كل فتح
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, busy, onCancel]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isTypedMatch = !requireTypedText || typedText.trim() === requireTypedText.trim();

  const iconBoxClass =
    variant === 'danger'
      ? 'bg-red-50 border-red-200 text-red-700'
      : variant === 'warning'
        ? 'bg-amber-50 border-amber-200 text-amber-800'
        : 'bg-[#FFF3EC] border-[#E65300]/25 text-[#E65300]';

  const confirmBtnClass =
    variant === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-[#E65300] hover:bg-[#CC4900]';

  const ConfirmIcon = variant === 'danger' ? Trash2 : variant === 'warning' ? Power : Send;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1117]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-confirm-title"
      onClick={() => !busy && onCancel()}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl border border-neutral-200 overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconBoxClass}`}
            >
              <AlertTriangle size={18} />
            </div>
            <h2
              id="support-confirm-title"
              className="font-display text-base font-bold text-[#0D1117] truncate"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="إغلاق"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117] transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-neutral-700 leading-relaxed">{description}</p>

          {checkboxLabel && (
            <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-neutral-50 border border-neutral-200 cursor-pointer">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#E65300] cursor-pointer"
              />
              <span className="text-xs text-neutral-700 leading-relaxed">{checkboxLabel}</span>
            </label>
          )}

          {requireTypedText && (
            <div className="space-y-1.5">
              <label
                htmlFor="support-confirm-typed"
                className="block text-xs font-semibold text-neutral-700"
              >
                للتأكيد النهائي، اكتب كلمة{' '}
                <span className="text-red-700 font-bold">«{requireTypedText}»</span> أدناه:
              </label>
              <input
                id="support-confirm-typed"
                type="text"
                autoComplete="off"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder={requireTypedText}
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-neutral-200 bg-white focus:border-red-500 outline-none text-sm font-semibold text-[#0D1117]"
              />
            </div>
          )}

          {note && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
              {note}
            </p>
          )}
        </div>

        <div className="px-5 py-4 border-t border-neutral-200 bg-neutral-50/70 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[42px] px-4 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 transition-colors cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => onConfirm(checked)}
            disabled={busy || !isTypedMatch}
            className={`min-h-[42px] px-4 rounded-xl disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${confirmBtnClass}`}
          >
            <ConfirmIcon size={15} />
            <span>{busy ? 'جاري التنفيذ...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

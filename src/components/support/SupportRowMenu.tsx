/**
 * قائمة إجراءات منسدلة (⋮) قابلة لإعادة الاستخدام في صفوف لوحة الدعم الفني.
 * تُعرض عبر Portal لضمان عدم قصّها داخل الجداول أو البطاقات ذات التمرير الأفقي.
 */
import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';

export interface SupportRowMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  tone?: 'default' | 'warning' | 'danger';
  disabled?: boolean;
  onClick: () => void;
}

interface SupportRowMenuProps {
  ariaLabel?: string;
  items: SupportRowMenuItem[];
  headerContent?: ReactNode;
  buttonClassName?: string;
}

export function SupportRowMenu({
  ariaLabel = 'المزيد من الإجراءات',
  items,
  headerContent,
  buttonClassName,
}: SupportRowMenuProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const updatePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = 208;
    const menuHeight = menuRef.current?.offsetHeight || 150;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    // في RTL نضع القائمة محاذية لحافة الزر اليسرى ما لم تخرج عن الشاشة
    let left = rect.left;
    if (left + menuWidth > viewportW - 12) {
      left = Math.max(12, viewportW - menuWidth - 12);
    }
    if (left < 12) left = 12;

    let top = rect.bottom + 6;
    if (top + menuHeight > viewportH - 12 && rect.top - menuHeight - 6 > 12) {
      top = rect.top - menuHeight - 6;
    }

    setPos({ top, left });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open]);

  if (items.length === 0 && !headerContent) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={
          buttonClassName ||
          'min-w-[36px] min-h-[36px] rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 hover:text-[#0D1117] flex items-center justify-center transition-colors cursor-pointer shrink-0'
        }
      >
        <MoreVertical size={16} />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ top: pos.top, left: pos.left }}
            className="fixed z-50 w-52 bg-white rounded-2xl border border-neutral-200 shadow-lg py-1.5 text-right"
            onClick={(e) => e.stopPropagation()}
          >
            {headerContent && (
              <div className="px-3 py-2 border-b border-neutral-100">{headerContent}</div>
            )}
            {items.map((item) => {
              const toneClass =
                item.tone === 'danger'
                  ? 'text-red-700 hover:bg-red-50'
                  : item.tone === 'warning'
                    ? 'text-amber-800 hover:bg-amber-50'
                    : 'text-[#0D1117] hover:bg-neutral-50';
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    setOpen(false);
                    item.onClick();
                  }}
                  className={`w-full px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer ${toneClass}`}
                >
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}

/**
 * الشريط العلوي المشترك بين لوحتي الطالب والمشرف (الشعار الشفاف، التنقل، الجرس، وقائمة المزيد للخروج).
 */
import { useEffect, useRef, useState } from 'react';
import { LogOut, MoreVertical } from 'lucide-react';
import { WIRD_LOGO_URL } from '../../types';
import { NotificationBell } from './NotificationBell';
import { PWAInstallButton } from './PWAInstallButton';

// عنصر تبويب في رأس اللوحة
export interface DashboardNavItem {
  id: string;
  label: string;
  active?: boolean;
  accent?: boolean;
  onClick: () => void;
}

interface DashboardHeaderProps {
  navAriaLabel: string;
  navItems: DashboardNavItem[];
  onLogout: () => void;
  logoClassName?: string;
  notificationRecipients?: {
    id: string;
    name: string;
    circle?: string;
    disabled?: boolean;
  }[];
}

// رأس اللوحة المشترك: الشعار، التبويبات، الإشعارات، وقائمة المستخدم
export function DashboardHeader({
  navAriaLabel,
  navItems,
  onLogout,
  logoClassName = 'h-7 w-auto object-contain select-none bg-transparent',
  notificationRecipients,
}: DashboardHeaderProps) {
  const [logoError, setLogoError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // إغلاق قائمة المستخدم عند الضغط خارجها
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-neutral-200/90">
      <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 shrink-0">
          {!logoError ? (
            <img
              src={WIRD_LOGO_URL}
              alt="شعار ورد"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className={logoClassName}
            />
          ) : null}
          <span className="font-display text-lg font-bold text-[#0D1117] whitespace-nowrap shrink-0">
            ورد
          </span>
        </div>

        <nav
          aria-label={navAriaLabel}
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                item.accent
                  ? 'text-[#E65300] hover:text-[#CC4900] font-semibold border-transparent'
                  : item.active
                    ? 'text-[#0D1117] border-[#E65300] font-semibold'
                    : 'text-neutral-500 border-transparent hover:text-[#0D1117]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton />
          <NotificationBell recipients={notificationRecipients} />

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="المزيد من الخيارات"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-700 hover:text-[#0D1117] flex items-center justify-center transition-colors cursor-pointer"
            >
              <MoreVertical size={17} />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-1.5 w-44 rounded-2xl bg-white border border-neutral-200 shadow-lg p-1.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full min-h-[40px] px-3 rounded-xl text-right text-xs font-semibold text-red-700 hover:bg-red-50 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut size={15} />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

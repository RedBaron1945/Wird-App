/**
 * الشريط العلوي المشترك بين لوحتي الطالب والمشرف (الشعار الشفاف، التنقل، الجرس، وقائمة المزيد).
 * ينكمش على الهاتف عند التمرير إلى صف واحد مضغوط يضم: أفاتار المشرف + اسمه + أيقونة نسخ الملخص + الجرس + ⋮.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy, LogOut, MoreVertical } from 'lucide-react';
import { WIRD_LOGO_URL } from '../../types';
import { NotificationBell } from './NotificationBell';
import { PWAInstallButton } from './PWAInstallButton';

export type HeaderCopyStatus = 'idle' | 'copied' | 'failed';

// عنصر تبويب في رأس اللوحة
export interface DashboardNavItem {
  id: string;
  label: string;
  active?: boolean;
  accent?: boolean;
  badgeCount?: number;
  badgeSeverity?: 'warning' | 'danger';
  onClick: () => void;
}

export interface DashboardMenuAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
}

export interface CollapsedCopyAction {
  status: HeaderCopyStatus;
  label: string;
  onClick: () => void;
}

interface DashboardHeaderProps {
  navAriaLabel: string;
  navItems: DashboardNavItem[];
  onLogout: () => void;
  extraMenuItems?: DashboardMenuAction[];
  compactScrollTitle?: string;
  collapsedCopyAction?: CollapsedCopyAction;
  isScrolled?: boolean;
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
  extraMenuItems,
  compactScrollTitle,
  collapsedCopyAction,
  isScrolled = false,
  logoClassName = 'h-6 sm:h-7 w-auto object-contain select-none bg-transparent',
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

  const showCollapsedMobileTitle = Boolean(compactScrollTitle && isScrolled);
  const showCollapsedCopyButton = Boolean(collapsedCopyAction && isScrolled);

  return (
    <header className="sticky top-0 z-30 h-12 sm:h-14 bg-white/95 backdrop-blur-md border-b border-neutral-200/90">
      <div className="max-w-5xl mx-auto h-full px-3.5 sm:px-6 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {/* الشعار وكلمة ورد — يظهر دائماً على سطح المكتب، وعلى الهاتف قبل التمرير */}
          <div
            className={`items-center gap-2 shrink-0 ${
              showCollapsedMobileTitle ? 'hidden md:flex' : 'flex'
            }`}
          >
            {!logoError ? (
              <img
                src={WIRD_LOGO_URL}
                alt="شعار ورد"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className={logoClassName}
              />
            ) : null}
            <span className="font-display text-base sm:text-lg font-bold text-[#0D1117] whitespace-nowrap shrink-0">
              ورد
            </span>
          </div>

          {/* اسم المشرف عند التمرير وانكماش الهيدر على الهاتف */}
          {showCollapsedMobileTitle && (
            <div className="md:hidden min-w-0 flex items-center transition-opacity duration-200">
              <span className="font-display text-sm font-bold text-[#0D1117] truncate">
                <bdi>{compactScrollTitle}</bdi>
              </span>
            </div>
          )}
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
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 inline-flex items-center gap-1.5 ${
                item.accent
                  ? 'text-[#E65300] hover:text-[#CC4900] font-semibold border-transparent'
                  : item.active
                    ? 'text-[#E65300] border-[#E65300] font-semibold'
                    : 'text-neutral-500 border-transparent hover:text-[#0D1117]'
              }`}
            >
              <span>{item.label}</span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span
                  className={`min-w-[18px] h-[18px] px-1.5 rounded-md text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none ${
                    item.badgeSeverity === 'danger'
                      ? 'bg-red-600 text-white'
                      : 'bg-amber-600 text-white'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton />

          {/* أيقونة نسخ ملخص الأسبوع الثابتة بجانب الجرس عند التمرير */}
          {showCollapsedCopyButton && collapsedCopyAction && (
            <button
              type="button"
              onClick={collapsedCopyAction.onClick}
              aria-label={collapsedCopyAction.label}
              title={
                collapsedCopyAction.status === 'copied'
                  ? 'تم النسخ'
                  : collapsedCopyAction.status === 'failed'
                    ? 'تعذّر النسخ — اضغط لفتح الملخص'
                    : collapsedCopyAction.label
              }
              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                collapsedCopyAction.status === 'copied'
                  ? 'bg-emerald-600 text-white'
                  : collapsedCopyAction.status === 'failed'
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-[#E65300] hover:bg-[#CC4900] text-white'
              }`}
            >
              {collapsedCopyAction.status === 'copied' ? (
                <Check size={17} strokeWidth={2.5} />
              ) : collapsedCopyAction.status === 'failed' ? (
                <AlertCircle size={17} />
              ) : (
                <Copy size={16} />
              )}
            </button>
          )}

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
                className="absolute left-0 top-full mt-1.5 w-52 rounded-2xl bg-white border border-neutral-200 shadow-lg p-1.5 z-50"
              >
                {extraMenuItems && extraMenuItems.length > 0 && (
                  <>
                    {extraMenuItems.map((action) => (
                      <button
                        key={action.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          action.onClick();
                        }}
                        className="w-full min-h-[40px] px-3 rounded-xl text-right text-xs font-semibold text-[#0D1117] hover:bg-[#F7F8FA] flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        {action.icon}
                        <span>{action.label}</span>
                      </button>
                    ))}
                    <div className="my-1 border-t border-neutral-100" />
                  </>
                )}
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

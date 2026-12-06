/**
 * الشريط العلوي المشترك بين لوحتي الطالب والمشرف: الشعار، روابط التبويبات (للحاسوب فقط)،
 * زر تثبيت التطبيق، وزر الخروج. على الهاتف تظهر التبويبات في شريط سفلي منفصل (MobileNav).
 */
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { WIRD_LOGO_URL } from '../../types';
import { PWAInstallButton } from './PWAInstallButton';

interface DashboardNavItem {
  id: string;
  label: string;
  active?: boolean; // التبويب المفتوح حاليًا (يظهر تحته خط)
  accent?: boolean; // زر إجراء مميز باللون البرتقالي (مثل «تسجيل الورد»)
  onClick: () => void;
}

interface DashboardHeaderProps {
  navAriaLabel: string;
  navItems: DashboardNavItem[];
  onLogout: () => void;
}

export function DashboardHeader({ navAriaLabel, navItems, onLogout }: DashboardHeaderProps) {
  const [logoError, setLogoError] = useState(false); // إن فشل تحميل الشعار نخفيه ونُبقي الاسم

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-neutral-200/90">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
        <div className="flex items-center gap-2.5 shrink-0">
          {/* الشعار واسم التطبيق */}
          {!logoError ? (
            <img
              src={WIRD_LOGO_URL}
              alt="شعار ورد"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-8 w-auto object-contain mix-blend-multiply select-none"
            />
          ) : null}
          <span className="font-display text-lg font-bold text-[#0D1117] whitespace-nowrap shrink-0">
            ورد
          </span>
        </div>

        {/* روابط التبويبات (مخفية على الهاتف: hidden md:flex) */}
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

        {/* زر التثبيت وزر الخروج */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-3 sm:px-3.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-medium text-neutral-700 hover:text-[#0D1117] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <LogOut size={15} />
            <span>خروج</span>
          </button>
        </div>
      </div>
    </header>
  );
}

/**
 * شريط التنقل السفلي الثابت لشاشة الهاتف في واجهة الدعم الفني.
 */
import { Activity, Bell, BookOpenCheck, Layers, Users } from 'lucide-react';

// تبويبات لوحة الدعم الفني
export type SupportTab = 'accounts' | 'circles' | 'wird' | 'notifications' | 'activity';

interface SupportMobileNavProps {
  activeTab: SupportTab;
  onSelectTab: (tab: SupportTab) => void;
}

// شريط التنقل السفلي للدعم الفني على الجوال
export function SupportMobileNav({ activeTab, onSelectTab }: SupportMobileNavProps) {
  const tabs = [
    { id: 'accounts' as const, label: 'الحسابات', icon: Users },
    { id: 'circles' as const, label: 'الحلقات', icon: Layers },
    { id: 'wird' as const, label: 'الورد', icon: BookOpenCheck },
    { id: 'notifications' as const, label: 'الإشعارات', icon: Bell },
    { id: 'activity' as const, label: 'النشاط', icon: Activity },
  ];

  return (
    <nav
      aria-label="التنقل السفلي للدعم الفني"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-neutral-200 pb-safe"
    >
      <div className="grid grid-cols-5 h-16 items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isActive ? 'text-[#E65300] font-semibold' : 'text-neutral-500'
              }`}
            >
              <Icon size={19} />
              <span className="text-[10px] whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

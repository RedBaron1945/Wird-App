/**
 * شريط التنقل السفلي الثابت لشاشة الهاتف في واجهة المشرف.
 */
import { Search, Target, Trophy, UserX } from 'lucide-react';

// تبويبات لوحة المشرف: الترتيب، المتأخرون، الاستعلام، الأهداف
export type SupervisorTab = 'ranking' | 'missing' | 'inquiry' | 'targets';

interface SupervisorMobileNavProps {
  activeTab: SupervisorTab;
  missingCount: number;
  onSelectTab: (tab: SupervisorTab) => void;
}

// شريط التنقل السفلي للمشرف على الجوال
export function SupervisorMobileNav({
  activeTab,
  missingCount,
  onSelectTab,
}: SupervisorMobileNavProps) {
  const tabs = [
    { id: 'ranking' as const, label: 'الترتيب', icon: Trophy },
    {
      id: 'missing' as const,
      label: 'لم يسجلوا',
      icon: UserX,
      count: missingCount,
    },
    { id: 'inquiry' as const, label: 'الاستعلام', icon: Search },
    { id: 'targets' as const, label: 'الأهداف', icon: Target },
  ];

  return (
    <nav
      aria-label="التنقل السفلي للمشرف"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-neutral-200 pb-safe"
    >
      <div className="grid grid-cols-4 h-16 items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer relative ${
                isActive ? 'text-[#E65300] font-semibold' : 'text-neutral-500'
              }`}
            >
              <Icon size={20} />
              <span className="text-[10px] whitespace-nowrap">
                {tab.label}
                {tab.count !== undefined && tab.count > 0 ? ` (${tab.count})` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

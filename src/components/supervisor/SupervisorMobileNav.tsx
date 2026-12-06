/**
 * شريط التنقل السفلي الثابت على الهاتف في واجهة المشرف
 * (على الحاسوب تظهر نفس التبويبات في الشريط العلوي DashboardHeader).
 */
import { Search, Target, Trophy, UserX } from 'lucide-react';
import { SupervisorTab } from './supervisorShared';

interface SupervisorMobileNavProps {
  activeTab: SupervisorTab;
  missingCount: number;
  onSelectTab: (tab: SupervisorTab) => void;
}

export function SupervisorMobileNav({
  activeTab,
  missingCount,
  onSelectTab,
}: SupervisorMobileNavProps) {
  // التبويبات الأربع؛ تبويب «لم يسجلوا» يعرض بجانبه عدد الطلاب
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
          // نضع الأيقونة في متغير يبدأ بحرف كبير لنستخدمه كمكوّن <Icon />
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

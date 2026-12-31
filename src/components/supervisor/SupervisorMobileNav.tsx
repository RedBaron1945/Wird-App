/**
 * شريط التنقل السفلي الثابت لشاشة الهاتف في واجهة المشرف (الترتيب، لم يسجلوا، الطالب، الأهداف).
 * لا يعرض شارة على «لم يسجلوا» إلا عند الحاجة لإجراء، بلون عنبري أو أحمر بحسب الخطورة.
 */
import { Target, Trophy, User, UserX } from 'lucide-react';

// تبويبات لوحة المشرف: الترتيب، المتأخرون، الاستعلام، الأهداف
export type SupervisorTab = 'ranking' | 'missing' | 'inquiry' | 'targets';
export type MissingBadgeSeverity = 'none' | 'warning' | 'danger';

interface SupervisorMobileNavProps {
  activeTab: SupervisorTab;
  missingBadgeCount: number;
  missingBadgeSeverity: MissingBadgeSeverity;
  onSelectTab: (tab: SupervisorTab) => void;
}

// شريط التنقل السفلي للمشرف على الجوال
export function SupervisorMobileNav({
  activeTab,
  missingBadgeCount,
  missingBadgeSeverity,
  onSelectTab,
}: SupervisorMobileNavProps) {
  const showMissingBadge = missingBadgeSeverity !== 'none' && missingBadgeCount > 0;

  const tabs = [
    { id: 'ranking' as const, label: 'الترتيب', icon: Trophy },
    {
      id: 'missing' as const,
      label: 'لم يسجلوا',
      icon: UserX,
      badgeCount: showMissingBadge ? missingBadgeCount : 0,
      badgeSeverity: missingBadgeSeverity,
    },
    { id: 'inquiry' as const, label: 'الطالب', icon: User },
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
              <span className="relative">
                <Icon size={20} />
                {tab.badgeCount !== undefined && tab.badgeCount > 0 && (
                  <span
                    aria-hidden="true"
                    className={`absolute -top-1.5 -left-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-white text-[10px] font-bold tabular-nums flex items-center justify-center leading-none ${
                      tab.badgeSeverity === 'danger' ? 'bg-red-600' : 'bg-amber-600'
                    }`}
                  >
                    {tab.badgeCount}
                  </span>
                )}
              </span>
              <span className="text-[11px] whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

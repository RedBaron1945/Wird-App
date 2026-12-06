/**
 * شريط التنقل السفلي الثابت على الهاتف في واجهة الطالب
 * (على الحاسوب تظهر نفس الروابط في الشريط العلوي DashboardHeader).
 */
import { CalendarDays, Home, Plus } from 'lucide-react';

export type StudentTab = 'home' | 'history';

interface StudentMobileNavProps {
  activeTab: StudentTab;
  onSelectTab: (tab: StudentTab) => void;
  onOpenRecordModal: () => void;
}

export function StudentMobileNav({
  activeTab,
  onSelectTab,
  onOpenRecordModal,
}: StudentMobileNavProps) {
  return (
    <nav
      aria-label="التنقل السفلي"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-neutral-200 pb-safe"
    >
      <div className="grid grid-cols-3 h-16 items-center">
        {/* زر «الرئيسية» */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
            activeTab === 'home' ? 'text-[#E65300] font-semibold' : 'text-neutral-500'
          }`}
        >
          <Home size={20} />
          <span className="text-[11px]">الرئيسية</span>
        </button>

        {/* زر «تسجيل الورد» البارز في المنتصف */}
        <button
          type="button"
          onClick={onOpenRecordModal}
          className="min-h-[48px] flex flex-col items-center justify-center gap-1 text-[#0D1117] cursor-pointer"
        >
          <span className="w-9 h-9 rounded-xl bg-[#E65300] text-white flex items-center justify-center">
            <Plus size={20} />
          </span>
          <span className="text-[11px] font-semibold text-[#E65300]">تسجيل الورد</span>
        </button>

        {/* زر «سجل أيامي» */}
        <button
          type="button"
          onClick={() => onSelectTab('history')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
            activeTab === 'history' ? 'text-[#E65300] font-semibold' : 'text-neutral-500'
          }`}
        >
          <CalendarDays size={20} />
          <span className="text-[11px]">سجل أيامي</span>
        </button>
      </div>
    </nav>
  );
}

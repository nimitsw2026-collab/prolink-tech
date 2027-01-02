import { ClipboardList, Home, Search, User } from 'lucide-react';

export type MobileNavTab = 'home' | 'search' | 'jobs' | 'profile';

interface MobileBottomNavProps {
  activeTab: MobileNavTab | null;
  onSelectHome: () => void;
  onSelectSearch: () => void;
  onSelectJobs: () => void;
  onSelectProfile: () => void;
}

const NAV_ITEMS: Array<{
  id: MobileNavTab;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'หน้าหลัก', icon: Home },
  { id: 'search', label: 'ค้นหาช่าง', icon: Search },
  { id: 'jobs', label: 'รายการงาน', icon: ClipboardList },
  { id: 'profile', label: 'โปรไฟล์', icon: User },
];

export function MobileBottomNav({
  activeTab,
  onSelectHome,
  onSelectSearch,
  onSelectJobs,
  onSelectProfile,
}: MobileBottomNavProps) {
  const handleSelect = (id: MobileNavTab) => {
    switch (id) {
      case 'home':
        onSelectHome();
        break;
      case 'search':
        onSelectSearch();
        break;
      case 'jobs':
        onSelectJobs();
        break;
      case 'profile':
        onSelectProfile();
        break;
    }
  };

  return (
    <nav
      aria-label="เมนูนำทางหลักบนมือถือ"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md md:hidden"
    >
      <div className="flex items-center justify-around rounded-full border border-gray-100 bg-white/95 p-1.5 shadow-lg shadow-slate-900/10 backdrop-blur-md">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-2 transition-colors ${
                isActive
                  ? 'bg-gray-100 font-medium text-gray-900'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
              <span className="whitespace-nowrap text-[11px] leading-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

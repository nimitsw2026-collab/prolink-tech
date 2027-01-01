import { useEffect, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { LogIn, LogOut, ShieldCheck, User, UserCog, Wrench } from 'lucide-react';
import { UserRole } from '../types';

interface NavbarProps {
  activeRole: UserRole;
  user: FirebaseUser | null;
  isAdmin: boolean;
  profileAvatarUrl?: string;
  onChangeRole: (role: UserRole) => void;
  onOpenProfile: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  pendingCount: number;
}

export function Navbar({
  activeRole,
  user,
  isAdmin,
  profileAvatarUrl,
  onChangeRole,
  onOpenProfile,
  onOpenAuth,
  onSignOut,
  pendingCount,
}: NavbarProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const effectiveAvatar = profileAvatarUrl || user?.photoURL || '';

  useEffect(() => {
    setAvatarFailed(false);
  }, [effectiveAvatar]);

  const displayInitial = (user?.displayName || user?.email || 'U').trim().charAt(0).toUpperCase();
  const displayLabel = user?.displayName || user?.email || '';

  return (
    <header className="sticky top-0 z-40 border-b border-blue-800/80 bg-blue-900 text-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:flex-nowrap sm:gap-4 sm:px-6 lg:gap-8 lg:px-8">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={() => onChangeRole('customer')}
          className="font-display text-lg font-extrabold tracking-tight text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 sm:text-xl"
        >
          PROLINK-TECH
        </button>

        {/* Role Switcher (Admin button strictly hidden unless isAdmin is true) */}
        <nav
          aria-label="สลับบทบาทการใช้งาน"
          className="flex items-center rounded-lg bg-blue-950/70 p-1"
        >
          <button
            type="button"
            onClick={() => onChangeRole('customer')}
            aria-current={activeRole === 'customer' ? 'page' : undefined}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-3.5 sm:text-sm ${
              activeRole === 'customer'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'text-blue-100 hover:bg-blue-800/80 hover:text-white'
            }`}
          >
            <User className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" strokeWidth={2} />
            <span>ลูกค้า</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeRole('technician')}
            aria-current={activeRole === 'technician' ? 'page' : undefined}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-3.5 sm:text-sm ${
              activeRole === 'technician'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'text-blue-100 hover:bg-blue-800/80 hover:text-white'
            }`}
          >
            <Wrench className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" strokeWidth={2} />
            <span>ช่าง</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onChangeRole('admin')}
              aria-current={activeRole === 'admin' ? 'page' : undefined}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-3.5 sm:text-sm ${
                activeRole === 'admin'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-blue-100 hover:bg-blue-800/80 hover:text-white'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" strokeWidth={2} />
              <span>แอดมิน</span>
              {pendingCount > 0 && (
                <span
                  className={`ml-0.5 tabular-nums text-[11px] font-semibold ${
                    activeRole === 'admin' ? 'text-white' : 'text-sky-300'
                  }`}
                >
                  ({pendingCount})
                </span>
              )}
            </button>
          )}
        </nav>

        {/* Auth Zone */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenProfile}
                  title="จัดการโปรไฟล์ของฉัน"
                  className="flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-blue-800/80"
                >
                  {effectiveAvatar && !avatarFailed ? (
                    <img
                      src={effectiveAvatar}
                      alt={displayLabel}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="h-8 w-8 shrink-0 rounded-full border border-sky-300/60 object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-500 text-xs font-bold text-white"
                      aria-hidden="true"
                    >
                      {displayInitial}
                    </div>
                  )}
                  <span className="hidden max-w-[150px] truncate text-xs font-medium text-blue-100 lg:inline">
                    {user.email}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenProfile}
                  title="จัดการโปรไฟล์ของฉัน"
                  aria-label="จัดการโปรไฟล์ของฉัน"
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    activeRole === 'technician'
                      ? 'border-sky-300 bg-sky-500 text-white'
                      : 'border-blue-400/50 bg-blue-800/70 text-blue-100 hover:bg-blue-700 hover:text-white'
                  }`}
                >
                  <UserCog className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-400/50 bg-blue-800/70 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 sm:px-3.5 sm:py-2"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">ออกจากระบบ</span>
                <span className="sm:hidden">ออก</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 transition-colors hover:bg-sky-50 whitespace-nowrap shrink-0 sm:px-4 sm:py-2 sm:text-sm"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">เข้าสู่ระบบ / สมัครสมาชิก</span>
              <span className="sm:hidden">เข้าสู่ระบบ</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const DISMISS_KEY = 'prolink_pwa_banner_dismissed';

interface PWAInstallBannerProps {
  suppress?: boolean;
}

export function PWAInstallBanner({ suppress = false }: PWAInstallBannerProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  };

  if (suppress || isInstalled || dismissed) {
    return null;
  }

  // Chromium / Android / Desktop installable flow
  if (isInstallable) {
    return (
      <div
        role="region"
        aria-label="ติดตั้งแอป PROLINK-TECH"
        className="fixed bottom-24 left-4 right-4 z-40 flex items-center gap-3 rounded-2xl border border-gray-200/90 bg-white/95 p-3 shadow-lg shadow-slate-900/10 backdrop-blur-sm sm:left-auto sm:right-5 sm:w-full sm:max-w-sm md:bottom-4"
      >
        <img
          src="/icon-192x192.png"
          alt="ไอคอน PROLINK-TECH"
          className="h-11 w-11 shrink-0 rounded-xl border border-gray-100 object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-blue-900">ติดตั้งแอป PROLINK-TECH</p>
          <p className="truncate text-xs text-gray-500">เปิดใช้งานเร็วขึ้นจากหน้าจอโฮม</p>
        </div>
        <button
          type="button"
          onClick={install}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          ติดตั้ง
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="ปิดแถบแนะนำการติดตั้ง"
          className="shrink-0 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  // iOS Safari / Tablet guided flow (WebKit does not support beforeinstallprompt)
  if (isIOS) {
    return (
      <div
        role="region"
        aria-label="วิธีติดตั้งแอป PROLINK-TECH บน iOS"
        className="fixed bottom-24 left-4 right-4 z-40 flex items-start gap-3 rounded-2xl border border-gray-200/90 bg-white/95 p-3.5 shadow-lg shadow-slate-900/10 backdrop-blur-sm md:bottom-4 lg:hidden"
      >
        <img
          src="/icon-192x192.png"
          alt="ไอคอน PROLINK-TECH"
          className="h-10 w-10 shrink-0 rounded-xl border border-gray-100 object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-blue-900">ติดตั้งแอป PROLINK-TECH</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs leading-relaxed text-gray-600">
            <span>กดปุ่มแชร์</span>
            <Share className="inline h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
            <span>แล้วเลือก &ldquo;เพิ่มไปยังหน้าจอโฮม&rdquo;</span>
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="ปิดคำแนะนำการติดตั้ง"
          className="shrink-0 rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return null;
}

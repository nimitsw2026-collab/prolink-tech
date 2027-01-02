import { useEffect, useState } from 'react';
import { Cookie } from 'lucide-react';
import {
  CookieConsentValue,
  getSavedCookieConsent,
  saveCookieConsent,
} from '../utils/analytics';

interface CookieConsentBannerProps {
  onChoice?: (choice: CookieConsentValue) => void;
}

export function CookieConsentBanner({ onChoice }: CookieConsentBannerProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const saved = getSavedCookieConsent();
    if (!saved) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const handleChoose = (choice: CookieConsentValue) => {
    saveCookieConsent(choice);
    setVisible(false);
    onChoice?.(choice);
  };

  return (
    <div
      role="dialog"
      aria-label="การแจ้งเตือนการใช้คุกกี้"
      className="fixed bottom-24 left-4 right-4 z-40 mx-auto max-w-md rounded-2xl border border-gray-200 bg-white/95 p-4 shadow-lg backdrop-blur-md md:bottom-5 md:left-5 md:right-auto md:mx-0 md:max-w-sm"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-[#1E3A8A]">
          <Cookie className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-900">การใช้งานคุกกี้และสถิติ (PDPA)</p>
          <p className="mt-1 text-[11px] leading-relaxed text-gray-600">
            เว็บไซต์นี้ใช้คุกกี้เพื่อวิเคราะห์ภาพรวมการใช้งานแบบไม่ระบุตัวตน (ไม่เก็บเบอร์โทรหรืออีเมลในสถิติ)
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleChoose('accepted')}
              className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
            >
              ยอมรับทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => handleChoose('essential')}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              จำเป็นเท่านั้น
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

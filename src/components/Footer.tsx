import { CATEGORIES } from '../data/seed';
import { TradeCategory, UserRole } from '../types';

interface FooterProps {
  isAdmin: boolean;
  onSelectCategory: (category: TradeCategory) => void;
  onChangeRole: (role: UserRole) => void;
}

export function Footer({ isAdmin, onSelectCategory, onChangeRole }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-blue-950 bg-blue-900 text-blue-100">
      <div className="mx-auto max-w-7xl px-4 pb-28 pt-10 sm:px-6 md:pb-10 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <p className="font-display text-lg font-extrabold tracking-tight text-white">
              PROLINK-TECH
            </p>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-blue-200">
              แพลตฟอร์มกลางเชื่อมโยงลูกค้าองค์กรและบ้านพักอาศัยกับช่างผู้เชี่ยวชาญและทีมช่างมืออาชีพทั่วประเทศ
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white">
              หมวดหมู่ช่าง {CATEGORIES.length} สายงานหลัก
            </h3>
            <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 text-sm text-blue-200 sm:grid-cols-2">
              {CATEGORIES.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeRole('customer');
                      onSelectCategory(cat.id);
                      window.scrollTo({ top: 420, behavior: 'smooth' });
                    }}
                    className="text-left transition-colors hover:text-sky-300"
                  >
                    {cat.shortLabel}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white">เมนูลัดสำหรับผู้ใช้งาน</h3>
            <ul className="mt-3 space-y-2 text-sm text-blue-200">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onChangeRole('customer');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="transition-colors hover:text-sky-300"
                >
                  ค้นหาช่างและทีมช่าง
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onChangeRole('technician');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="transition-colors hover:text-sky-300"
                >
                  จัดการโปรไฟล์ช่างและสมัครงาน
                </button>
              </li>
              {isAdmin && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeRole('admin');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="transition-colors hover:text-sky-300"
                  >
                    ระบบบริหารจัดการแอดมิน
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-blue-800/80 pt-6 text-center text-sm text-blue-200 sm:text-left">
          <p>© 2027 PROLINK-TECH Platform. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  MessageSquare,
  Search,
} from 'lucide-react';
import { ChatRoom, ChatRoomType } from '../types';
import {
  CHAT_ROOM_TYPE_META,
  canUseBrowserNotifications,
  formatChatTime,
} from '../utils/chat';

type InboxFilter = 'all' | ChatRoomType;

interface AdminChatTabProps {
  rooms: ChatRoom[];
  onOpenRoom: (room: ChatRoom) => void;
  onNotify?: (text: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function AdminChatTab({ rooms, onOpenRoom, onNotify }: AdminChatTabProps) {
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [keyword, setKeyword] = useState('');
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>(() =>
    canUseBrowserNotifications() ? Notification.permission : 'denied'
  );

  const counts = useMemo(() => {
    const unread: Record<InboxFilter, number> = {
      all: 0,
      job_pair: 0,
      support_customer: 0,
      support_tech: 0,
    };
    const totals: Record<InboxFilter, number> = {
      all: rooms.length,
      job_pair: 0,
      support_customer: 0,
      support_tech: 0,
    };
    rooms.forEach((r) => {
      totals[r.type] += 1;
      const u = r.unreadByAdmin || 0;
      unread[r.type] += u;
      unread.all += u;
    });
    return { unread, totals };
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return rooms
      .filter((r) => (filter === 'all' ? true : r.type === filter))
      .filter((r) => {
        if (!q) return true;
        return [r.title, r.customerName, r.technicianName, r.jobTitle, r.lastMessageText]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q));
      })
      .sort((a, b) => {
        // Put disputed rooms or unread rooms first, then newest activity
        const aDispute = a.hasDispute ? 1 : 0;
        const bDispute = b.hasDispute ? 1 : 0;
        if (aDispute !== bDispute) return bDispute - aDispute;
        return (b.lastMessageAt || b.updatedAt || '').localeCompare(
          a.lastMessageAt || a.updatedAt || ''
        );
      });
  }, [rooms, filter, keyword]);

  const handleRequestNotifications = async () => {
    if (!canUseBrowserNotifications()) {
      onNotify?.('เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน', 'info');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      if (perm === 'granted') {
        onNotify?.('เปิดการแจ้งเตือนข้อความใหม่ในเบราว์เซอร์แล้ว');
      } else {
        onNotify?.('ไม่ได้รับอนุญาตให้แจ้งเตือน กรุณาเปิดในตั้งค่าเบราว์เซอร์', 'info');
      }
    } catch {
      onNotify?.('ไม่สามารถเปิดการแจ้งเตือนในหน้าต่างนี้ได้', 'info');
    }
  };

  return (
    <div className="mt-6 space-y-5 pb-24 md:pb-0">
      {/* Header card */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <MessageSquare className="h-5 w-5 text-blue-900" />
              กล่องข้อความรวม 3 ช่องทาง
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              จัดการการสนทนาระหว่าง ลูกค้า ↔ ช่าง (ข้อพิพาท), ลูกค้า ↔ แอดมิน และ แอดมิน ↔ ช่าง
            </p>
          </div>
          {canUseBrowserNotifications() && (
            <button
              type="button"
              onClick={handleRequestNotifications}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                notifPerm === 'granted'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              {notifPerm === 'granted' ? (
                <Bell className="h-3.5 w-3.5" />
              ) : (
                <BellOff className="h-3.5 w-3.5" />
              )}
              {notifPerm === 'granted'
                ? 'เปิดแจ้งเตือนเบราว์เซอร์แล้ว'
                : 'เปิดแจ้งเตือนข้อความใหม่'}
            </button>
          )}
        </div>

        {/* Filters & Search */}
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-gray-100 p-1">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'job_pair', label: 'ลูกค้า ↔ ช่าง (ข้อพิพาท)' },
                { id: 'support_customer', label: 'ลูกค้า' },
                { id: 'support_tech', label: 'ช่าง' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filter === tab.id
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-gray-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[11px] text-gray-400 tabular-nums">
                  ({counts.totals[tab.id]})
                </span>
                {counts.unread[tab.id] > 0 && (
                  <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                    {counts.unread[tab.id]}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="ค้นหาชื่อห้อง / ข้อความ..."
              className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-xs focus:border-sky-600 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Rooms List */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {filteredRooms.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-gray-500">
            ยังไม่มีห้องแชตในหมวดที่เลือก
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredRooms.map((room) => {
              const meta = CHAT_ROOM_TYPE_META[room.type];
              const unread = room.unreadByAdmin || 0;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => onOpenRoom(room)}
                  className={`flex w-full items-start justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-sky-50/50 ${
                    unread > 0 ? 'bg-blue-50/40' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {room.hasDispute && (
                        <span className="inline-flex items-center gap-0.5 rounded border border-red-300 bg-red-50 px-1.5 py-0.5 text-[10px] font-bold leading-none text-red-800">
                          <AlertTriangle className="h-3 w-3" />
                          ข้อพิพาท
                        </span>
                      )}
                      <span className="truncate text-sm font-bold text-slate-900">
                        {room.title}
                      </span>
                    </div>
                    <p className="truncate text-xs text-gray-600">
                      {room.lastMessageText || 'เปิดห้องสนทนาแล้ว (ยังไม่มีข้อความ)'}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="text-[11px] text-gray-400 tabular-nums">
                      {formatChatTime(room.lastMessageAt || room.updatedAt)}
                    </span>
                    {unread > 0 && (
                      <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                        {unread} ใหม่
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

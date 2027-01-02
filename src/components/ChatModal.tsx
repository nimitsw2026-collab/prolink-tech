import { useEffect, useRef, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Paperclip,
  Send,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { db } from '../firebase';
import {
  ChatMessage,
  ChatRoom,
  ChatSenderRole,
  MilestoneFileRef,
} from '../types';
import {
  ADMIN_QUICK_REPLIES,
  CHAT_ROOM_TYPE_META,
  formatChatTime,
  uploadChatAttachment,
} from '../utils/chat';
import { isSafeStorageUrl } from '../utils/milestones';

interface ChatModalProps {
  room: ChatRoom;
  viewerRole: ChatSenderRole;
  currentUserUid: string;
  currentUserName: string;
  initialDraft?: string;
  onClose: () => void;
  onSendMessage: (
    room: ChatRoom,
    text: string,
    attachment?: MilestoneFileRef
  ) => Promise<boolean>;
  onMarkRead: (room: ChatRoom, viewerRole: ChatSenderRole) => Promise<void>;
  onNotify?: (text: string, tone?: 'success' | 'info' | 'warning') => void;
}

const PAGE_STEP = 40;

export function ChatModal({
  room,
  viewerRole,
  currentUserUid,
  currentUserName,
  initialDraft = '',
  onClose,
  onSendMessage,
  onMarkRead,
  onNotify,
}: ChatModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageLimit, setMessageLimit] = useState(PAGE_STEP);
  const [loading, setLoading] = useState(true);
  const [listenError, setListenError] = useState('');
  const [draft, setDraft] = useState(initialDraft);
  const [pendingAttachment, setPendingAttachment] = useState<MilestoneFileRef | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const didInitialScrollRef = useRef(false);

  const meta = CHAT_ROOM_TYPE_META[room.type];
  const quickReplies =
    viewerRole === 'admin'
      ? [...(ADMIN_QUICK_REPLIES[room.type] || []), ...ADMIN_QUICK_REPLIES.all]
      : [];

  useEffect(() => {
    setDraft(initialDraft);
  }, [initialDraft, room.id]);

  // Listen to latest N messages (reversed into chronological order)
  useEffect(() => {
    setLoading(true);
    setListenError('');
    const q = query(
      collection(db, 'chat_rooms', room.id, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(messageLimit)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs
          .map((docSnap) => ({
            ...(docSnap.data() as Omit<ChatMessage, 'id'>),
            id: docSnap.id,
          }))
          .reverse();
        setMessages(rows);
        setLoading(false);
        void onMarkRead(room, viewerRole);
        if (!didInitialScrollRef.current) {
          didInitialScrollRef.current = true;
          window.setTimeout(() => {
            bottomRef.current?.scrollIntoView({ behavior: 'auto' });
          }, 50);
        }
      },
      (err) => {
        setLoading(false);
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        if (code === 'permission-denied') {
          setListenError(
            'ยังไม่มีสิทธิ์อ่านห้องแชต (permission-denied) กรุณาเพิ่มและ Publish Firestore Rules สำหรับ "chat_rooms"'
          );
        } else {
          setListenError('ไม่สามารถโหลดข้อความแชตได้ชั่วคราว');
        }
      }
    );
    return () => unsub();
  }, [room.id, messageLimit]);

  const handleAttachFile = async (file: File | undefined) => {
    if (!file) return;
    setIsUploading(true);
    try {
      const uploaded = await uploadChatAttachment(file, room.id, currentUserUid);
      setPendingAttachment(uploaded);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดไฟล์แนบได้';
      onNotify?.(msg, 'warning');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    const attachment = overrideText ? undefined : pendingAttachment || undefined;
    if (!text && !attachment) return;
    if (isSending || isUploading) return;
    setIsSending(true);
    try {
      const ok = await onSendMessage(room, text, attachment);
      if (ok) {
        if (!overrideText) {
          setDraft('');
          setPendingAttachment(null);
        }
        setShowQuickReplies(false);
        window.setTimeout(() => {
          bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      }
    } finally {
      setIsSending(false);
    }
  };

  const canLoadOlder = messages.length >= messageLimit;

  return (
    <>
      <div
        className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-modal-title"
      >
        <div className="flex h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-gray-200 bg-white shadow-2xl sm:h-[82vh] sm:rounded-2xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-gray-200 bg-blue-900 px-5 py-3.5 text-white">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="chat-modal-title" className="truncate text-sm font-bold sm:text-base">
                  {room.title}
                </h2>
                <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>
                  {meta.label}
                </span>
                {room.hasDispute && (
                  <span className="inline-flex items-center gap-0.5 rounded border border-red-300 bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-800">
                    <AlertTriangle className="h-3 w-3" />
                    ข้อพิพาท
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-blue-100">
                กำลังสนทนาในนาม: {currentUserName} (
                {viewerRole === 'admin'
                  ? 'แอดมิน'
                  : viewerRole === 'customer'
                  ? 'ลูกค้า'
                  : 'ช่าง'}
                )
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดห้องแชต"
              className="rounded-lg p-1.5 text-blue-100 hover:bg-white/15 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Evidence notice */}
          {room.type === 'job_pair' && (
            <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] text-amber-950">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span>ประวัติการสนทนาถูกบันทึกไว้เป็นหลักฐานกรณีมีข้อพิพาท (แอดมินเข้าตรวจได้)</span>
            </div>
          )}

          {/* Messages List */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-gray-50 px-4 py-4">
            {canLoadOlder && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setMessageLimit((prev) => prev + PAGE_STEP)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1 text-[11px] font-semibold text-gray-700 hover:bg-gray-100"
                >
                  โหลดข้อความเก่าเพิ่มเติม
                </button>
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-gray-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                กำลังโหลดบทสนทนา...
              </div>
            ) : listenError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                {listenError}
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-gray-500">
                <Info className="mb-2 h-6 w-6 text-gray-400" />
                <p className="font-semibold text-slate-700">ยังไม่มีข้อความในห้องนี้</p>
                <p className="mt-0.5">พิมพ์ข้อความหรือแนบรูปภาพเพื่อเริ่มสนทนาได้เลยครับ</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderUid === currentUserUid && msg.senderRole === viewerRole;
                const isAdminMsg = msg.senderRole === 'admin';
                const attSafe = isSafeStorageUrl(msg.attachment?.url);
                const isPdf = msg.attachment?.contentType === 'application/pdf';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-gray-500">
                      <span className="font-semibold">
                        {msg.senderName}
                        {isAdminMsg ? ' · แอดมิน' : msg.senderRole === 'technician' ? ' · ช่าง' : ' · ลูกค้า'}
                      </span>
                      <span className="tabular-nums">{formatChatTime(msg.createdAt)}</span>
                    </div>
                    <div
                      className={`max-w-[82%] space-y-2 rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs sm:text-sm ${
                        isMine
                          ? 'rounded-tr-sm bg-blue-900 text-white'
                          : isAdminMsg
                          ? 'rounded-tl-sm border border-amber-300 bg-amber-50 text-slate-900'
                          : 'rounded-tl-sm border border-gray-200 bg-white text-slate-900'
                      }`}
                    >
                      {msg.attachment && attSafe && (
                        isPdf ? (
                          <a
                            href={msg.attachment.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                              isMine
                                ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                                : 'border-gray-200 bg-gray-50 text-blue-900 hover:bg-blue-50'
                            }`}
                          >
                            <FileText className="h-4 w-4 shrink-0" />
                            <span className="max-w-[160px] truncate">{msg.attachment.name}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setLightboxUrl(msg.attachment!.url)}
                            className="block overflow-hidden rounded-lg border border-black/10"
                          >
                            <img
                              src={msg.attachment.url}
                              alt={msg.attachment.name}
                              className="max-h-56 w-auto rounded-lg object-contain"
                            />
                          </button>
                        )
                      )}
                      {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Admin Quick Replies */}
          {viewerRole === 'admin' && showQuickReplies && quickReplies.length > 0 && (
            <div className="border-t border-gray-200 bg-amber-50/60 px-4 py-2.5">
              <p className="mb-1.5 text-[11px] font-bold text-amber-900">
                ข้อความตอบกลับด่วนสำหรับแอดมิน (กดเพื่อแทรกหรือส่งทันที)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {quickReplies.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDraft(preset.text)}
                    className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-950 hover:bg-amber-100"
                    title={preset.text}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Pending attachment preview */}
          {pendingAttachment && (
            <div className="flex items-center justify-between gap-2 border-t border-gray-200 bg-sky-50 px-4 py-2 text-xs text-sky-900">
              <span className="truncate font-semibold">แนบไฟล์: {pendingAttachment.name}</span>
              <button
                type="button"
                onClick={() => setPendingAttachment(null)}
                className="rounded p-0.5 text-sky-700 hover:bg-sky-100"
                aria-label="ลบไฟล์แนบ"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Composer */}
          <div className="border-t border-gray-200 bg-white px-3 py-3 sm:px-4">
            <div className="flex items-end gap-2">
              <label
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-gray-300 bg-gray-50 text-gray-700 hover:border-sky-500 hover:bg-sky-50 hover:text-blue-900"
                title="แนบรูปภาพหรือ PDF"
              >
                {isUploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Paperclip className="h-4 w-4" />
                )}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  disabled={isUploading}
                  onChange={(e) => {
                    void handleAttachFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>

              {viewerRole === 'admin' && quickReplies.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowQuickReplies((v) => !v)}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    showQuickReplies
                      ? 'border-amber-400 bg-amber-100 text-amber-900'
                      : 'border-gray-300 bg-gray-50 text-amber-700 hover:bg-amber-50'
                  }`}
                  title="ข้อความตอบกลับด่วน"
                >
                  <Zap className="h-4 w-4" />
                </button>
              )}

              <textarea
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="พิมพ์ข้อความ..."
                className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-gray-300 px-3.5 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none sm:text-sm"
              />

              <button
                type="button"
                disabled={isSending || isUploading || (!draft.trim() && !pendingAttachment)}
                onClick={() => void handleSend()}
                className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-40"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">ส่ง</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/30"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={lightboxUrl}
            alt="ขยายรูปภาพในแชต"
            className="max-h-[85vh] w-auto rounded-lg object-contain"
          />
        </div>
      )}
    </>
  );
}

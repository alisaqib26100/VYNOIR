import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import { ChatThreadSummary } from '../types';

interface AdminMessagesPanelProps {
  threads: ChatThreadSummary[];
  loading: boolean;
  canDelete?: boolean;
  onRefresh: () => Promise<void> | void;
  onMarkThreadRead: (customerId: string) => Promise<void> | void;
  onReplyMessage: (customerId: string, text: string) => Promise<boolean>;
  onDeleteThread: (customerId: string) => Promise<void> | void;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-PK', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function AdminMessagesPanel({
  threads,
  loading,
  canDelete = true,
  onRefresh,
  onMarkThreadRead,
  onReplyMessage,
  onDeleteThread,
}: AdminMessagesPanelProps) {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    threads[0]?.customerId || null
  );
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const selectedThread = threads.find((t) => t.customerId === selectedCustomerId) || null;

  useEffect(() => {
    if (selectedCustomerId && !threads.some((t) => t.customerId === selectedCustomerId)) {
      setSelectedCustomerId(threads[0]?.customerId || null);
    } else if (!selectedCustomerId && threads.length > 0 && window.innerWidth >= 1024) {
      setSelectedCustomerId(threads[0].customerId);
    }
  }, [threads, selectedCustomerId]);

  useEffect(() => {
    if (selectedThread && selectedThread.unreadByAdmin > 0) {
      void onMarkThreadRead(selectedThread.customerId);
    }
  }, [selectedThread, onMarkThreadRead]);

  useEffect(() => {
    if (selectedThread) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedThread?.messages.length, selectedThread?.customerId]);

  const handleSelectThread = (thread: ChatThreadSummary) => {
    setSelectedCustomerId(thread.customerId);
    setConfirmDeleteId(null);
    if (thread.unreadByAdmin > 0) {
      void onMarkThreadRead(thread.customerId);
    }
  };

  const handleReplySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !replyText.trim() || sending) return;
    setSending(true);
    try {
      const ok = await onReplyMessage(selectedThread.customerId, replyText.trim());
      if (ok) {
        setReplyText('');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-[#24211B] bg-[#0F0F13] p-4 sm:p-5">
        <div>
          <h3 className="font-serif text-2xl font-medium text-[#F5F1E8]">
            Private Customer Messages
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#9D968B]">
            <Lock className="h-3.5 w-3.5 text-[#C9A45C]" />
            <span>
              Strictly isolated 1-on-1 conversations. Each customer only sees their own thread with
              you.
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onRefresh()}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 border border-[#2C2820] bg-[#09090B] px-4 py-2 text-xs font-medium text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Refreshing...' : 'Refresh Inbox'}</span>
        </button>
      </div>

      {threads.length === 0 ? (
        <div className="border border-[#1E1C17] bg-[#0D0D10] px-6 py-16 text-center">
          <MessageSquare className="mx-auto h-8 w-8 text-[#C9A45C]/70" />
          <h4 className="mt-4 font-serif text-xl text-[#F5F1E8]">No customer messages yet</h4>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#9D968B]">
            When signed-in customers send a message from the bottom navigation bar&apos;s Messages
            tab, their private conversations will appear here for you to reply.
          </p>
        </div>
      ) : (
        <div className="grid min-h-[520px] grid-cols-1 border border-[#1E1C17] bg-[#0C0C0F] lg:grid-cols-12">
          {/* Left Column: Customer Thread List */}
          <div
            className={`border-b border-[#1E1C17] lg:col-span-4 lg:border-r lg:border-b-0 ${
              selectedThread ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="border-b border-[#1A1814] bg-[#0F0F13] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9D968B]">
              Conversations ({threads.length})
            </div>
            <div className="max-h-[520px] divide-y divide-[#1A1814] overflow-y-auto">
              {threads.map((thread) => {
                const isSelected = selectedThread?.customerId === thread.customerId;
                const lastMsg = thread.messages[thread.messages.length - 1];
                return (
                  <button
                    key={thread.customerId}
                    type="button"
                    onClick={() => handleSelectThread(thread)}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#17140E]' : 'hover:bg-[#111115]'
                    }`}
                  >
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-[#2A251D] bg-[#121216] text-[#C9A45C]">
                      {thread.customerPhotoUrl ? (
                        <img
                          src={thread.customerPhotoUrl}
                          alt={thread.customerName}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-[#F5F1E8]">
                          {thread.customerName}
                        </span>
                        {thread.unreadByAdmin > 0 && (
                          <span className="shrink-0 bg-[#C9A45C] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#060607] tabular-nums">
                            {thread.unreadByAdmin}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-[#7D776D]">{thread.customerEmail}</p>
                      {lastMsg && (
                        <p className="mt-1 line-clamp-1 text-xs text-[#9D968B]">
                          {lastMsg.sender === 'admin' ? 'You: ' : ''}
                          {lastMsg.text}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Active Conversation & Reply Box */}
          <div
            className={`flex flex-col lg:col-span-8 ${
              selectedThread ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {!selectedThread ? (
              <div className="flex flex-1 flex-col items-center justify-center p-10 text-center text-xs text-[#9D968B]">
                Select a customer conversation on the left to view messages and reply.
              </div>
            ) : (
              <>
                {/* Thread Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1A1814] bg-[#0F0F13] px-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerId(null)}
                      aria-label="Back to conversations"
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#26231D] text-[#CFC8BC] lg:hidden cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div className="min-w-0">
                      <h4 className="truncate font-serif text-lg font-medium text-[#F5F1E8]">
                        {selectedThread.customerName}
                      </h4>
                      <p className="truncate text-xs text-[#9D968B]">
                        {selectedThread.customerEmail} · {selectedThread.messages.length} messages
                      </p>
                    </div>
                  </div>

                  {canDelete &&
                    (confirmDeleteId === selectedThread.customerId ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteThread(selectedThread.customerId);
                            setConfirmDeleteId(null);
                          }}
                          className="border border-rose-500/60 bg-rose-950/50 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-900/60 cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="border border-[#2A261F] px-3 py-1.5 text-xs text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selectedThread.customerId)}
                        className="inline-flex items-center gap-1.5 border border-[#26231D] px-3 py-1.5 text-xs text-[#9D968B] transition-colors hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete Chat</span>
                      </button>
                    ))}
                </div>

                {/* Messages History */}
                <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5 max-h-[380px]">
                  {selectedThread.messages.map((msg) => {
                    const isAdmin = msg.sender === 'admin';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] border px-4 py-3 ${
                            isAdmin
                              ? 'border-[#C9A45C]/40 bg-[#19150E] text-[#F5F1E8]'
                              : 'border-[#26231D] bg-[#121216] text-[#F5F1E8]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-4 text-[10px] uppercase tracking-[0.14em]">
                            <span
                              className={
                                isAdmin
                                  ? 'font-semibold text-[#E2C587]'
                                  : 'font-semibold text-[#CFC8BC]'
                              }
                            >
                              {isAdmin ? 'VYNOIR Admin (You)' : selectedThread.customerName}
                            </span>
                            <span className="text-[#7D776D] tabular-nums">
                              {formatTime(msg.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#EDE7DB]">
                            {msg.text}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={endRef} />
                </div>

                {/* Admin Reply Form */}
                <form
                  onSubmit={handleReplySubmit}
                  className="flex items-center gap-2.5 border-t border-[#1A1814] bg-[#0F0F13] p-4"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    maxLength={1000}
                    placeholder={`Reply privately to ${selectedThread.customerName}...`}
                    className="min-h-[44px] flex-1 border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#C9A45C] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{sending ? 'Sending...' : 'Reply'}</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

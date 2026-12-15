import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Lock, MessageSquare, RefreshCw, Send, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { VYNOIR_LOGO_PATH } from '../data/defaults';
import { ChatMessage, CustomerProfile } from '../types';

interface CustomerChatModalProps {
  isOpen: boolean;
  customerProfile: CustomerProfile | null;
  customerToken: string | null;
  onClose: () => void;
  onRequestSignIn: () => void;
  onClearUnread: () => void;
  onSessionExpired: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

function formatMessageTime(iso: string): string {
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

export function CustomerChatModal({
  isOpen,
  customerProfile,
  customerToken,
  onClose,
  onRequestSignIn,
  onClearUnread,
  onSessionExpired,
  onNotify,
}: CustomerChatModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const fetchMessages = useCallback(
    async (silent = false) => {
      if (!customerToken) return;
      if (!silent) setLoading(true);
      try {
        const res = await fetch('/api/customer/messages', {
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
          cache: 'no-store',
        });

        if (res.status === 401) {
          onSessionExpired();
          return;
        }

        const data = (await res.json().catch(() => ({}))) as {
          messages?: ChatMessage[];
          error?: string;
        };

        if (!res.ok) {
          if (!silent) {
            setErrorText(data.error || 'Could not load messages.');
          }
          return;
        }

        setErrorText(null);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        onClearUnread();
      } catch {
        if (!silent) {
          setErrorText('Unable to reach VYNOIR chat server. Please check your connection.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [customerToken, onClearUnread, onSessionExpired]
  );

  // Load & gently poll while open and signed in
  useEffect(() => {
    if (!isOpen || !customerToken) return;
    void fetchMessages(false);
    const interval = window.setInterval(() => {
      void fetchMessages(true);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [isOpen, customerToken, fetchMessages]);

  // Clear local messages when customer logs out
  useEffect(() => {
    if (!customerToken) {
      setMessages([]);
      setDraft('');
      setErrorText(null);
    }
  }, [customerToken]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Auto-scroll when messages arrive
  useEffect(() => {
    if (isOpen && messages.length > 0) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages.length]);

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    const cleanText = draft.trim();
    if (!cleanText || !customerToken || sending) return;

    setSending(true);
    setErrorText(null);
    try {
      const res = await fetch('/api/customer/messages', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${customerToken}`,
        },
        body: JSON.stringify({ text: cleanText }),
      });

      if (res.status === 401) {
        onSessionExpired();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        messages?: ChatMessage[];
        error?: string;
      };

      if (!res.ok) {
        setErrorText(data.error || 'Could not send message.');
        onNotify('error', 'Message failed', data.error || 'Please try again.');
        return;
      }

      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
      }
      setDraft('');
      onClearUnread();
    } catch {
      setErrorText('Network error. Message could not be delivered.');
      onNotify('error', 'Connection error', 'Please try sending your message again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Private Chat with VYNOIR Admin"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-[86vh] w-full max-w-lg flex-col overflow-hidden border border-[#26231D] bg-[#09090B] shadow-2xl sm:h-[640px]"
          >
            {/* Header */}
            <header className="flex items-center justify-between gap-3 border-b border-[#1E1C17] bg-[#0D0D10] px-5 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={VYNOIR_LOGO_PATH}
                  alt="VYNOIR Concierge"
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 shrink-0 object-contain mix-blend-screen"
                />
                <div className="min-w-0">
                  <h2 className="truncate font-serif text-lg font-medium text-[#F5F1E8]">
                    VYNOIR Concierge
                  </h2>
                  <p className="flex items-center gap-1.5 text-[11px] text-[#9D968B]">
                    <Lock className="h-3 w-3 shrink-0 text-[#C9A45C]" />
                    <span className="truncate">Private 1-on-1 chat with Admin only</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {customerToken && (
                  <button
                    type="button"
                    onClick={() => void fetchMessages(false)}
                    disabled={loading}
                    aria-label="Refresh messages"
                    className="inline-flex h-9 w-9 items-center justify-center border border-[#26231D] text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close chat"
                  className="inline-flex h-9 w-9 items-center justify-center border border-[#26231D] text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#F5F1E8] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Body */}
            {!customerProfile || !customerToken ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
                <div className="flex h-14 w-14 items-center justify-center border border-[#2A251D] bg-[#111115] text-[#C9A45C]">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <h3 className="mt-5 font-serif text-2xl font-medium text-[#F5F1E8]">
                  Private Customer Support
                </h3>
                <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#9D968B]">
                  Sign in with your Google Account or Email to message VYNOIR Admin directly. Your
                  conversation is strictly private between you and Admin — other customers can never
                  view your chat.
                </p>
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="mt-7 inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#C9A45C] px-7 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#060607] transition-colors hover:bg-[#E2C587] cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>Sign In / Sign Up to Message</span>
                </button>
              </div>
            ) : (
              <>
                {/* Privacy Notice Strip */}
                <div className="border-b border-[#191713] bg-[#0C0C0F] px-5 py-2 text-[11px] text-[#8F887D]">
                  Signed in as <span className="text-[#E2C587]">{customerProfile.name}</span> · Only
                  you and VYNOIR Admin can view these messages.
                </div>

                {/* Messages Stream */}
                <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-5">
                  {loading && messages.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-xs text-[#9D968B]">
                      Loading your private conversation...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                      <MessageSquare className="h-7 w-7 text-[#C9A45C]/70" />
                      <p className="mt-4 font-serif text-xl text-[#F5F1E8]">
                        Start a private conversation
                      </p>
                      <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#9D968B]">
                        Ask about perfume recommendations, custom orders, UBL bank transfer, or
                        delivery status. VYNOIR Admin will reply directly here.
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isCustomer = msg.sender === 'customer';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[84%] border px-4 py-3 ${
                              isCustomer
                                ? 'border-[#C9A45C]/40 bg-[#19150E] text-[#F5F1E8]'
                                : 'border-[#26231D] bg-[#121216] text-[#F5F1E8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-4 text-[10px] uppercase tracking-[0.14em]">
                              <span
                                className={
                                  isCustomer
                                    ? 'font-semibold text-[#E2C587]'
                                    : 'font-semibold text-[#C9A45C]'
                                }
                              >
                                {isCustomer ? 'You' : 'VYNOIR Admin'}
                              </span>
                              <span className="text-[#7D776D] tabular-nums">
                                {formatMessageTime(msg.createdAt)}
                              </span>
                            </div>
                            <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#EDE7DB]">
                              {msg.text}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={endRef} />
                </div>

                {errorText && (
                  <div className="border-t border-rose-500/30 bg-rose-950/30 px-5 py-2 text-xs text-rose-300">
                    {errorText}
                  </div>
                )}

                {/* Compose Form */}
                <form
                  onSubmit={handleSendMessage}
                  className="flex items-center gap-2.5 border-t border-[#1E1C17] bg-[#0D0D10] px-4 py-3.5"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={1000}
                    placeholder="Write a private message to VYNOIR Admin..."
                    aria-label="Write a private message"
                    className="min-h-[44px] flex-1 border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label="Send message"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#C9A45C] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
                  </button>
                </form>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

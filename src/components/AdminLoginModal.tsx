import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, ShieldCheck, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { VYNOIR_LOGO_PATH } from '../data/defaults';
import { AdminSession } from '../types';

interface AdminLoginModalProps {
  isOpen: boolean;
  initialMode?: 'main' | 'sub';
  onClose: () => void;
  onLoginSuccess: (token: string, session: AdminSession) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function AdminLoginModal({
  isOpen,
  initialMode = 'main',
  onClose,
  onLoginSuccess,
  onNotify,
}: AdminLoginModalProps) {
  const [loginMode, setLoginMode] = useState<'main' | 'sub'>(initialMode);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  // Main Admin Key state
  const [adminKey, setAdminKey] = useState('');
  const [confirmAdminKey, setConfirmAdminKey] = useState('');
  const [showAdminKey, setShowAdminKey] = useState(false);

  // Sub-Admin Username + Password state
  const [subUsername, setSubUsername] = useState('');
  const [subPassword, setSubPassword] = useState('');
  const [showSubPassword, setShowSubPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setAdminKey('');
      setConfirmAdminKey('');
      setSubUsername('');
      setSubPassword('');
      setShowAdminKey(false);
      setShowSubPassword(false);
      setErrorMessage('');
      setLoading(false);
      return;
    }

    setLoginMode(initialMode);
    let active = true;
    setCheckingStatus(true);

    fetch('/api/admin/status', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return null;
        return (await res.json()) as { needsSetup?: boolean };
      })
      .then((data) => {
        if (!active) return;
        if (data) {
          setNeedsSetup(Boolean(data.needsSetup));
        } else {
          setErrorMessage(
            'Admin API endpoint (/api/admin/status) did not respond. Redeploy with api/index.ts & vercel.json enabled.'
          );
        }
      })
      .catch(() => {
        if (active) {
          setErrorMessage('Could not reach Admin API server. Please check your connection.');
        }
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, initialMode, onClose]);

  const handleMainAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const trimmedKey = adminKey.trim();
    if (!trimmedKey) {
      setErrorMessage('Please enter your Main Admin Key.');
      return;
    }

    if (needsSetup) {
      if (trimmedKey.length < 4) {
        setErrorMessage('Admin Key must be at least 4 characters long.');
        return;
      }
      if (trimmedKey !== confirmAdminKey.trim()) {
        setErrorMessage('Admin Keys do not match. Please type the same key in both fields.');
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login/main';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminKey: trimmedKey }),
      });

      const contentType = response.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const payload = isJson
        ? ((await response.json().catch(() => ({}))) as {
            token?: string;
            session?: AdminSession;
            error?: string;
            needsSetup?: boolean;
          })
        : {};

      if (!response.ok || !payload.token || !payload.session) {
        if (payload.needsSetup) {
          setNeedsSetup(true);
        }
        const msg =
          payload.error ||
          (!isJson || response.status === 404 || response.status === 405
            ? `Admin API route not available on this host (HTTP ${response.status}). Ensure api/index.ts and vercel.json are deployed.`
            : 'Incorrect Admin Key. Please try again.');
        setErrorMessage(msg);
        onNotify('error', 'Admin login failed', msg);
        return;
      }

      setNeedsSetup(false);
      onLoginSuccess(payload.token, payload.session);
      onNotify(
        'success',
        needsSetup ? 'Main Admin Key configured' : 'Signed in as Main Admin',
        'All price, product, account, and ad updates now sync across every device.'
      );
    } catch {
      setErrorMessage('Could not reach server. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanUsername = subUsername.trim();
    if (!cleanUsername || !subPassword) {
      setErrorMessage('Please enter both your Sub-Admin Username and Password.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/admin/login/sub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanUsername,
          password: subPassword,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const payload = isJson
        ? ((await response.json().catch(() => ({}))) as {
            token?: string;
            session?: AdminSession;
            error?: string;
          })
        : {};

      if (!response.ok || !payload.token || !payload.session) {
        const msg =
          payload.error ||
          (!isJson || response.status === 404 || response.status === 405
            ? `Admin API route not available on this host (HTTP ${response.status}). Ensure api/index.ts and vercel.json are deployed.`
            : 'Invalid Sub-Admin username or password.');
        setErrorMessage(msg);
        onNotify('error', 'Sub-Admin login failed', msg);
        return;
      }

      onLoginSuccess(payload.token, payload.session);
      onNotify(
        'success',
        `Signed in as ${payload.session.label || payload.session.username}`,
        'You can add, edit, and delete catalog perfumes from any device.'
      );
    } catch {
      setErrorMessage('Could not reach server. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-login-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[92vh] w-full max-w-md overflow-y-auto border border-[#26231D] bg-[#0B0B0E] p-6 shadow-2xl sm:p-8"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin login"
              className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center border border-[#24211B] text-[#9D968B] transition-colors hover:border-[#C9A45C] hover:text-[#F5F1E8] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3">
              <img
                src={VYNOIR_LOGO_PATH}
                alt="VYNOIR Crest"
                referrerPolicy="no-referrer"
                className="h-10 w-10 object-contain mix-blend-screen"
              />
              <div>
                <h2
                  id="admin-login-title"
                  className="font-serif text-2xl font-medium text-[#F5F1E8]"
                >
                  Admin Access
                </h2>
                <p className="text-xs text-[#9D968B]">
                  No Google account required · Works on any device
                </p>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="mt-6 grid grid-cols-2 border border-[#24211B] bg-[#070709] p-1">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('main');
                  setErrorMessage('');
                }}
                className={`inline-flex min-h-[38px] items-center justify-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
                  loginMode === 'main'
                    ? 'bg-[#C9A45C] text-[#060607]'
                    : 'text-[#9D968B] hover:text-[#F5F1E8]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Main Admin</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('sub');
                  setErrorMessage('');
                }}
                className={`inline-flex min-h-[38px] items-center justify-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
                  loginMode === 'sub'
                    ? 'bg-[#C9A45C] text-[#060607]'
                    : 'text-[#9D968B] hover:text-[#F5F1E8]'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span>Sub-Admin</span>
              </button>
            </div>

            {loginMode === 'main' ? (
              <form onSubmit={handleMainAdminSubmit} className="mt-5 space-y-4">
                {checkingStatus ? (
                  <div className="flex items-center justify-center gap-2 border border-[#1E1C17] bg-[#101014] py-6 text-xs text-[#9D968B]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#C9A45C]" />
                    <span>Checking admin security status...</span>
                  </div>
                ) : (
                  <>
                    {needsSetup ? (
                      <div className="border border-[#C9A45C]/40 bg-[#12100B] p-3.5 text-xs leading-relaxed text-[#E5DEC9]">
                        <p className="font-semibold text-[#E2C587]">
                          First-Time Main Admin Key Setup
                        </p>
                        <p className="mt-1 text-[#B8AE9E]">
                          Choose your Main Admin Key once (for example, your preferred key). It
                          will be securely hashed on the server and work from any device without
                          Google login.
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-start gap-3 border border-[#1E1C17] bg-[#101014] p-3.5 text-xs leading-relaxed text-[#CFC8BC]">
                        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />
                        <p>
                          Enter your Main Admin Key to manage perfume prices, Sub-Admins, WhatsApp,
                          UBL bank details, and Google AdSense / Adsterra scripts from any device.
                        </p>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="main-admin-key-input"
                        className="block text-xs font-medium text-[#CFC8BC]"
                      >
                        {needsSetup ? 'Create Main Admin Key *' : 'Main Admin Key *'}
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          id="main-admin-key-input"
                          type={showAdminKey ? 'text' : 'password'}
                          required
                          autoFocus
                          autoComplete="current-password"
                          value={adminKey}
                          onChange={(e) => setAdminKey(e.target.value)}
                          placeholder={needsSetup ? 'Set your Admin Key' : 'Enter Main Admin Key'}
                          className="min-h-[46px] w-full border border-[#26231D] bg-[#08080A] py-2.5 pr-11 pl-3.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminKey((prev) => !prev)}
                          aria-label={showAdminKey ? 'Hide key' : 'Show key'}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1.5 text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
                        >
                          {showAdminKey ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {needsSetup && (
                      <div>
                        <label
                          htmlFor="confirm-main-admin-key"
                          className="block text-xs font-medium text-[#CFC8BC]"
                        >
                          Confirm Main Admin Key *
                        </label>
                        <input
                          id="confirm-main-admin-key"
                          type={showAdminKey ? 'text' : 'password'}
                          required
                          autoComplete="new-password"
                          value={confirmAdminKey}
                          onChange={(e) => setConfirmAdminKey(e.target.value)}
                          placeholder="Re-enter your Admin Key"
                          className="mt-1.5 min-h-[46px] w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>
                    )}

                    {errorMessage && (
                      <div
                        role="alert"
                        className="border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-300"
                      >
                        {errorMessage}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 bg-[#C9A45C] px-5 py-3 text-sm font-semibold tracking-wide text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>{needsSetup ? 'Saving Key...' : 'Unlocking Dashboard...'}</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-4 w-4" />
                          <span>
                            {needsSetup
                              ? 'Save Admin Key & Open Dashboard'
                              : 'Unlock Main Admin Dashboard'}
                          </span>
                        </>
                      )}
                    </button>
                  </>
                )}
              </form>
            ) : (
              <form onSubmit={handleSubAdminSubmit} className="mt-5 space-y-4">
                <div className="flex items-start gap-3 border border-[#1E1C17] bg-[#101014] p-3.5 text-xs leading-relaxed text-[#CFC8BC]">
                  <User className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />
                  <p>
                    Log in from <strong className="text-[#F5F1E8]">any phone or laptop</strong>{' '}
                    using the Username &amp; Password created by the Main Admin — no Google
                    account needed.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="sub-admin-username"
                    className="block text-xs font-medium text-[#CFC8BC]"
                  >
                    Sub-Admin Username *
                  </label>
                  <input
                    id="sub-admin-username"
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    value={subUsername}
                    onChange={(e) => setSubUsername(e.target.value)}
                    placeholder="e.g. lahore_manager"
                    className="mt-1.5 min-h-[46px] w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sub-admin-password"
                    className="block text-xs font-medium text-[#CFC8BC]"
                  >
                    Password *
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="sub-admin-password"
                      type={showSubPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={subPassword}
                      onChange={(e) => setSubPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="min-h-[46px] w-full border border-[#26231D] bg-[#08080A] py-2.5 pr-11 pl-3.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSubPassword((prev) => !prev)}
                      aria-label={showSubPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1.5 text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
                    >
                      {showSubPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-300"
                  >
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 bg-[#C9A45C] px-5 py-3 text-sm font-semibold tracking-wide text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <User className="h-4 w-4" />
                      <span>Login as Sub-Admin</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

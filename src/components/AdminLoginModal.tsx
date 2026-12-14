import { FormEvent, useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { VYNOIR_LOGO_PATH } from '../data/defaults';
import { AdminSession } from '../types';

interface AdminLoginModalProps {
  initialMode?: 'main' | 'sub';
  onClose: () => void;
  onLoginSuccess: (token: string, session: AdminSession) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function AdminLoginModal({
  initialMode = 'main',
  onClose,
  onLoginSuccess,
  onNotify,
}: AdminLoginModalProps) {
  const [loginMode, setLoginMode] = useState<'main' | 'sub'>(initialMode);

  // Main Admin Key State
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [adminKeyConfigured, setAdminKeyConfigured] = useState(true);
  const [canClaimKey, setCanClaimKey] = useState(false);
  const [adminKey, setAdminKey] = useState('');
  const [confirmAdminKey, setConfirmAdminKey] = useState('');
  const [showAdminKey, setShowAdminKey] = useState(false);

  // Sub-Admin Username + Password State
  const [subUsername, setSubUsername] = useState('');
  const [subPassword, setSubPassword] = useState('');
  const [showSubPassword, setShowSubPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    setLoginMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch('/api/admin/status', {
          cache: 'no-store',
          credentials: 'include',
        });
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as {
          adminKeyConfigured?: boolean;
          canClaimKey?: boolean;
        };
        if (active && typeof data.adminKeyConfigured === 'boolean') {
          setAdminKeyConfigured(data.adminKeyConfigured);
          setCanClaimKey(Boolean(data.canClaimKey));
        }
      } catch {
        // Default to standard Admin Key login input
      } finally {
        if (active) setCheckingStatus(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleMainAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanKey = adminKey.trim();
    if (cleanKey.length < 4) {
      setErrorMessage('Admin Key kam az kam 4 characters ka hona chahiye.');
      return;
    }

    if (!adminKeyConfigured && cleanKey !== confirmAdminKey.trim()) {
      setErrorMessage('Dono Admin Keys match nahi kar rahin. Dobara check karein.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = adminKeyConfigured ? '/api/admin/login' : '/api/admin/claim-key';
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ adminKey: cleanKey }),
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

      if (payload.needsSetup) {
        setAdminKeyConfigured(false);
        setErrorMessage(payload.error || 'Pehle apni Main Admin Key set karein.');
        return;
      }

      if (!response.ok || !payload.token || !payload.session) {
        const msg =
          payload.error ||
          (!isJson || response.status === 404 || response.status === 405
            ? `Admin API route not available (HTTP ${response.status}).`
            : 'Admin Key ghalat hai. Dobara check karein.');
        setErrorMessage(msg);
        return;
      }

      onLoginSuccess(payload.token, payload.session);
      onNotify(
        'success',
        adminKeyConfigured ? 'Main Admin Unlocked' : 'Main Admin Key Saved',
        'Admin Dashboard open ho gaya hai.'
      );
    } catch {
      setErrorMessage('Server se connection nahi ho saka. Dobara try karein.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanUsername = subUsername.trim().toLowerCase();
    if (!cleanUsername || !subPassword) {
      setErrorMessage('Please enter both your Sub-Admin Username and Password.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/admin/login/sub', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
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
            ? `Admin API route not available (HTTP ${response.status}).`
            : 'Invalid Sub-Admin username or password.');
        setErrorMessage(msg);
        return;
      }

      onLoginSuccess(payload.token, payload.session);
      onNotify(
        'success',
        `Signed in as ${payload.session.label || payload.session.username}`,
        'Access granted according to permissions assigned by Main Admin.'
      );
    } catch {
      setErrorMessage('Server se connection nahi ho saka. Dobara try karein.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
      />

      <div className="relative z-10 max-h-[92vh] w-full max-w-md overflow-y-auto border border-[#26231D] bg-[#0B0B0E] p-6 shadow-2xl sm:p-8">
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
              {loginMode === 'main'
                ? 'Main Admin · Admin Key Login'
                : 'Sub-Admin · Username & Password'}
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
          checkingStatus ? (
            <div className="mt-8 flex items-center justify-center gap-2.5 py-8 text-xs text-[#9D968B]">
              <Loader2 className="h-4 w-4 animate-spin text-[#C9A45C]" />
              <span>Loading Admin Gate...</span>
            </div>
          ) : !adminKeyConfigured && !canClaimKey ? (
            <div className="mt-5 space-y-4">
              <div className="flex items-start gap-3 border border-[#C9A45C]/45 bg-[#14110B] p-4 text-xs leading-relaxed text-[#E2C587]">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />
                <div className="space-y-2">
                  <p className="font-semibold text-[#F5F1E8]">
                    Permanent Admin Lock Required (Vercel Hosting)
                  </p>
                  <p className="text-[#CFC8BC]">
                    Security ke liye open setup band rakha gaya hai taake koi aur aapki Admin Key
                    reset na kar sake. Ek baar Vercel Dashboard me ye 2 cheezein add karein:
                  </p>
                  <ol className="list-decimal space-y-1 pl-4 text-[#CFC8BC]">
                    <li>
                      Vercel → Settings → Environment Variables me{' '}
                      <code className="text-[#E2C587]">ADMIN_KEY</code> set karein (e.g. apni permanent key) aur Redeploy karein.
                    </li>
                    <li>
                      Vercel → Storage me free <strong className="text-[#F5F1E8]">Upstash Redis</strong>{' '}
                      connect karein taake photos aur Sub-Admins hamesha save rahein.
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleMainAdminSubmit} className="mt-5 space-y-4">
              <div className="flex items-start gap-3 border border-[#1E1C17] bg-[#101014] p-3.5 text-xs leading-relaxed text-[#CFC8BC]">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />
                <p>
                  {adminKeyConfigured ? (
                    <>
                      Apni <strong className="text-[#F5F1E8]">Main Admin Key</strong> enter
                      karein aur seedha Admin Dashboard open karein.
                    </>
                  ) : (
                    <>
                      <strong className="text-[#F5F1E8]">One-Time Setup:</strong> Apni Main Admin
                      Key ek dafa set karein. Uske baad har device pe wahi Admin Key chalegi.
                    </>
                  )}
                </p>
              </div>

              <div>
                <label
                  htmlFor="main-admin-key"
                  className="block text-xs font-medium text-[#CFC8BC]"
                >
                  {adminKeyConfigured ? 'Main Admin Key *' : 'Set Main Admin Key *'}
                </label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6D685F]" />
                  <input
                    id="main-admin-key"
                    type={showAdminKey ? 'text' : 'password'}
                    required
                    autoFocus
                    autoComplete="current-password"
                    value={adminKey}
                    onChange={(e) => setAdminKey(e.target.value)}
                    placeholder={
                      adminKeyConfigured ? 'Enter Main Admin Key' : 'Choose your Admin Key'
                    }
                    className="min-h-[46px] w-full border border-[#26231D] bg-[#08080A] py-2.5 pr-11 pl-10 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminKey((prev) => !prev)}
                    aria-label={showAdminKey ? 'Hide Admin Key' : 'Show Admin Key'}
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

              {!adminKeyConfigured && (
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
                  className="border border-rose-500/45 bg-rose-500/12 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-rose-200"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 bg-[#C9A45C] px-5 py-3 text-sm font-semibold tracking-wide text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{adminKeyConfigured ? 'Unlocking...' : 'Saving Admin Key...'}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {adminKeyConfigured
                        ? 'Unlock Admin Dashboard'
                        : 'Save Admin Key & Open Dashboard'}
                    </span>
                  </>
                )}
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handleSubAdminSubmit} className="mt-5 space-y-4">
            <div className="flex items-start gap-3 border border-[#1E1C17] bg-[#101014] p-3.5 text-xs leading-relaxed text-[#CFC8BC]">
              <User className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />
              <p>
                Sign in with the Sub-Admin <strong className="text-[#F5F1E8]">Username</strong>{' '}
                and <strong className="text-[#F5F1E8]">Password</strong> created by the Main Admin.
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
                placeholder="e.g. saim"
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
              disabled={submitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 bg-[#C9A45C] px-5 py-3 text-sm font-semibold tracking-wide text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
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
      </div>
    </div>
  );
}

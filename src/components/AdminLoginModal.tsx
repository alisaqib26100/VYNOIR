import { FormEvent, useEffect, useState } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { VYNOIR_LOGO_PATH } from '../data/defaults';
import { auth, ensureSuperAdminUidBound, googleProvider } from '../firebase';
import { AdminSession } from '../types';

interface AdminLoginModalProps {
  isOpen: boolean;
  initialMode?: 'main' | 'sub';
  onClose: () => void;
  onLoginSuccess: (token: string, session: AdminSession) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in window was closed before finishing. Please try again.';
    case 'auth/popup-blocked':
      return 'Browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Auth yet. Add your live domain in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Console yet. Use "Sign in with Google" above, or enable Email/Password under Firebase Console → Authentication → Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid Firebase email or password. Please check your credentials and try again.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a minute and try again.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Firebase authentication failed. Please try again.';
  }
}

export function AdminLoginModal({
  isOpen,
  initialMode = 'main',
  onClose,
  onLoginSuccess,
  onNotify,
}: AdminLoginModalProps) {
  const [loginMode, setLoginMode] = useState<'main' | 'sub'>(initialMode);

  // Super Admin Firebase Email & Password State
  const [firebaseEmail, setFirebaseEmail] = useState('');
  const [firebasePassword, setFirebasePassword] = useState('');
  const [showFirebasePassword, setShowFirebasePassword] = useState(false);

  // Sub-Admin Username + Password State (ZERO Firebase Auth)
  const [subUsername, setSubUsername] = useState('');
  const [subPassword, setSubPassword] = useState('');
  const [showSubPassword, setShowSubPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setFirebaseEmail('');
      setFirebasePassword('');
      setShowFirebasePassword(false);
      setSubUsername('');
      setSubPassword('');
      setShowSubPassword(false);
      setErrorMessage('');
      setLoading(false);
      setLoadingGoogle(false);
      return;
    }

    setLoginMode(initialMode);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, initialMode, onClose]);

  const completeFirebaseSuperAdminLogin = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Firebase authentication did not return an active user.');
    }

    const idToken = await currentUser.getIdToken(true);
    const response = await fetch('/api/admin/login/firebase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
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
      await signOut(auth).catch(() => undefined);
      const msg =
        payload.error ||
        (!isJson || response.status === 404 || response.status === 405
          ? `Admin API route unavailable (HTTP ${response.status}).`
          : 'Access denied: Only the verified Super Admin Firebase UID can unlock this panel.');
      setErrorMessage(msg);
      onNotify('error', 'Super Admin access denied', msg);
      return;
    }

    // Bind exact Firebase UID immutably in Firestore `/superAdmin/config`
    try {
      await ensureSuperAdminUidBound(currentUser.uid, currentUser.email || '');
    } catch (firestoreErr) {
      const text = firestoreErr instanceof Error ? firestoreErr.message : '';
      if (text.includes('does not match')) {
        await signOut(auth).catch(() => undefined);
        const msg = 'Firebase UID mismatch with registered Super Admin. Access blocked.';
        setErrorMessage(msg);
        onNotify('error', 'Super Admin UID mismatch', msg);
        return;
      }
      // Non-mismatch transient Firestore error does not invalidate verified backend session
    }

    onLoginSuccess(payload.token, payload.session);
    onNotify(
      'success',
      'Super Admin Verified via Firebase',
      `Authenticated UID: ${payload.session.firebaseUid?.slice(0, 10) || currentUser.uid.slice(0, 10)}…`
    );
  };

  const handleGoogleSuperAdminLogin = async () => {
    setErrorMessage('');
    setLoadingGoogle(true);
    try {
      await signInWithPopup(auth, googleProvider);
      await completeFirebaseSuperAdminLogin();
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setErrorMessage(msg);
      onNotify('error', 'Firebase Google login failed', msg);
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleEmailSuperAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = firebaseEmail.trim();
    if (!cleanEmail || !firebasePassword) {
      setErrorMessage('Please enter your Firebase Admin Email and Password.');
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, firebasePassword);
      await completeFirebaseSuperAdminLogin();
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setErrorMessage(msg);
      onNotify('error', 'Firebase login failed', msg);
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
            ? `Admin API route not available on this host (HTTP ${response.status}).`
            : 'Invalid Sub-Admin username or password.');
        setErrorMessage(msg);
        onNotify('error', 'Sub-Admin login failed', msg);
        return;
      }

      onLoginSuccess(payload.token, payload.session);
      onNotify(
        'success',
        `Signed in as ${payload.session.label || payload.session.username}`,
        'Access granted according to permissions assigned by Super Admin.'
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
                  Admin Security Gate
                </h2>
                <p className="text-xs text-[#9D968B]">
                  {loginMode === 'main'
                    ? 'Super Admin · Firebase UID Verified Only'
                    : 'Sub-Admin · Username & Password (No Firebase Needed)'}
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
                <span>Super Admin</span>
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
              <div className="mt-5 space-y-4">
                <div className="flex items-start gap-3 border border-[#1E1C17] bg-[#101014] p-3.5 text-xs leading-relaxed text-[#CFC8BC]">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />
                  <p>
                    Main Admin access is strictly locked to the owner&apos;s{' '}
                    <strong className="text-[#F5F1E8]">Firebase UID</strong>. Sign in with your
                    verified Google or Firebase Email account to unlock the dashboard.
                  </p>
                </div>

                {/* Primary: Google Firebase Sign-In */}
                <button
                  type="button"
                  disabled={loadingGoogle || loading}
                  onClick={() => void handleGoogleSuperAdminLogin()}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-3 bg-[#C9A45C] px-5 py-3 text-sm font-semibold tracking-wide text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
                >
                  {loadingGoogle ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Verifying Firebase UID...</span>
                    </>
                  ) : (
                    <>
                      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="currentColor"
                          d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.73 4.34-5.27 4.34-3.17 0-5.76-2.62-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.1 14.69 3.2 12.17 3.2 7.1 3.2 3 7.3 3 12.5s4.1 9.3 9.17 9.3c5.29 0 8.8-3.72 8.8-8.96 0-.6-.06-1.06-.14-1.74z"
                        />
                      </svg>
                      <span>Sign in with Google (Firebase)</span>
                    </>
                  )}
                </button>

                {/* Divider */}
                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-[#1F1D18]" />
                  <span className="px-3 text-[11px] uppercase tracking-widest text-[#7D776D]">
                    Or Firebase Email
                  </span>
                  <div className="flex-1 border-t border-[#1F1D18]" />
                </div>

                {/* Secondary: Firebase Email & Password Sign-In */}
                <form onSubmit={handleEmailSuperAdminSubmit} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="super-admin-email"
                      className="block text-xs font-medium text-[#CFC8BC]"
                    >
                      Super Admin Firebase Email
                    </label>
                    <div className="relative mt-1.5">
                      <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6D685F]" />
                      <input
                        id="super-admin-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={firebaseEmail}
                        onChange={(e) => setFirebaseEmail(e.target.value)}
                        placeholder="owner@email.com"
                        className="min-h-[44px] w-full border border-[#26231D] bg-[#08080A] py-2.5 pr-3.5 pl-10 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="super-admin-password"
                      className="block text-xs font-medium text-[#CFC8BC]"
                    >
                      Firebase Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="super-admin-password"
                        type={showFirebasePassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={firebasePassword}
                        onChange={(e) => setFirebasePassword(e.target.value)}
                        placeholder="Enter Firebase password"
                        className="min-h-[44px] w-full border border-[#26231D] bg-[#08080A] py-2.5 pr-11 pl-3.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowFirebasePassword((prev) => !prev)}
                        aria-label={showFirebasePassword ? 'Hide password' : 'Show password'}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1.5 text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
                      >
                        {showFirebasePassword ? (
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
                    disabled={loading || loadingGoogle}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#C9A45C]/65 bg-[#C9A45C]/12 px-5 py-2.5 text-xs font-semibold tracking-wider text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Verifying Firebase Account...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        <span>Sign in with Firebase Email</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            ) : (
              <form onSubmit={handleSubAdminSubmit} className="mt-5 space-y-4">
                <div className="flex items-start gap-3 border border-[#1E1C17] bg-[#101014] p-3.5 text-xs leading-relaxed text-[#CFC8BC]">
                  <User className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />
                  <p>
                    <strong className="text-[#F5F1E8]">No Firebase or Google account required.</strong>{' '}
                    Sign in from any device with the Username &amp; Password created by Super Admin.
                    Passwords are verified securely via salted cryptographic hashes.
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

import { useEffect, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Cloud, Loader2, ShieldCheck, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { VYNOIR_LOGO_PATH } from '../data/defaults';
import {
  auth,
  db,
  emailToSubAdminId,
  googleProvider,
  isMainAdminEmail,
  MAIN_ADMIN_EMAIL,
} from '../firebase';
import { AdminSession } from '../types';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (session: AdminSession) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function AdminLoginModal({
  isOpen,
  onClose,
  onLoginSuccess,
  onNotify,
}: AdminLoginModalProps) {
  const [loginMode, setLoginMode] = useState<'main' | 'sub'>('main');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setErrorMessage('');
      setLoading(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleGoogleAdminSignIn = async () => {
    setErrorMessage('');
    setLoading(true);

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const email = user.email?.trim().toLowerCase() || '';

      if (!email || !user.emailVerified) {
        await signOut(auth);
        setErrorMessage('Your Google account email must be verified to access Admin Dashboard.');
        onNotify('error', 'Verification required', 'Please use a verified Google account.');
        setLoading(false);
        return;
      }

      if (isMainAdminEmail(email)) {
        const session: AdminSession = {
          role: 'main',
          username: user.displayName || 'Main Admin',
          email,
          uid: user.uid,
          loggedInAt: new Date().toISOString(),
        };
        onLoginSuccess(session);
        onNotify(
          'success',
          'Signed in as Main Admin',
          'Cloud sync is active — all price & ad updates show to every visitor.'
        );
        setLoading(false);
        return;
      }

      // Check Firestore /subAdmins/{emailKey}
      const subDocId = emailToSubAdminId(email);
      const subSnap = await getDoc(doc(db, 'subAdmins', subDocId));

      if (subSnap.exists()) {
        const data = subSnap.data() as { label?: string; email?: string };
        const session: AdminSession = {
          role: 'sub',
          username: data.label || user.displayName || email,
          email,
          uid: user.uid,
          loggedInAt: new Date().toISOString(),
        };
        onLoginSuccess(session);
        onNotify(
          'success',
          `Signed in as Sub-Admin (${session.username})`,
          'You can add, edit, and delete catalog products.'
        );
        setLoading(false);
        return;
      }

      // Unauthorized account
      await signOut(auth);
      setErrorMessage(
        loginMode === 'main'
          ? `Only the store owner (${MAIN_ADMIN_EMAIL}) has Main Admin access.`
          : `The email "${email}" is not registered as a Sub-Admin yet. Ask Main Admin to add it first.`
      );
      onNotify('error', 'Unauthorized account', 'This Google account does not have admin rights.');
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Sign-in popup was closed. Please try again.'
          : err instanceof Error
            ? err.message
            : 'Unable to complete Google sign-in.';
      setErrorMessage(message);
      onNotify('error', 'Sign-in failed', message);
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
            className="relative z-10 w-full max-w-md border border-[#26231D] bg-[#0B0B0E] p-6 shadow-2xl sm:p-8"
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
                  Cloud Admin Access
                </h2>
                <p className="text-xs text-[#9D968B]">VYNOIR Global Storefront Management</p>
              </div>
            </div>

            {/* Segmented Mode Info */}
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

            <div className="mt-5 space-y-4">
              <div className="flex items-start gap-3 border border-[#1E1C17] bg-[#101014] p-4 text-xs leading-relaxed text-[#CFC8BC]">
                <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />
                <div>
                  {loginMode === 'main' ? (
                    <p>
                      Sign in with the owner Google account (
                      <span className="text-[#E2C587]">{MAIN_ADMIN_EMAIL}</span>) to sync product
                      prices, WhatsApp, UBL account, and AdSense codes globally for every visitor.
                    </p>
                  ) : (
                    <p>
                      Sign in with your authorized Sub-Admin Google email (added by the Main
                      Admin) to add, edit, or delete catalog perfumes.
                    </p>
                  )}
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleAdminSignIn}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 bg-[#C9A45C] px-5 py-3 text-sm font-semibold tracking-wide text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Verifying with Cloud...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {loginMode === 'main'
                        ? 'Sign in with Google (Main Admin)'
                        : 'Sign in with Google (Sub-Admin)'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

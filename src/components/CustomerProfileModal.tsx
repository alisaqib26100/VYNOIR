import { FormEvent, useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Save,
  User,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { formatPKR, VYNOIR_LOGO_PATH } from '../data/defaults';
import { auth, googleProvider } from '../firebase';
import { CustomerOrderRecord, CustomerProfile } from '../types';
import { InstallAppCard } from './InstallAppCard';

interface CustomerProfileModalProps {
  isOpen: boolean;
  customerProfile: CustomerProfile | null;
  customerToken: string | null;
  orders: CustomerOrderRecord[];
  unreadMessages: number;
  promptReason?: string | null;
  onClose: () => void;
  onAuthSuccess: (token: string, profile: CustomerProfile) => void;
  onProfileUpdated: (profile: CustomerProfile) => void;
  onLogout: () => Promise<void> | void;
  onOpenChat: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12Z"
      />
      <path
        fill="#34A853"
        d="M3.5 7.4l3.2 2.3C7.6 7.6 9.6 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 8.2 2.4 4.9 4.5 3.5 7.4Z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.6c2.5 0 4.6-.8 6.2-2.2l-2.9-2.4c-.8.6-1.9 1-3.3 1-2.5 0-4.6-1.7-5.4-4l-3.2 2.5C4.9 19.5 8.2 21.6 12 21.6Z"
      />
      <path
        fill="#4285F4"
        d="M21.1 14.3c0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.4-1.1 2.4-2.1 3.1l2.9 2.4c1.7-1.6 2.9-3.9 2.9-8.1Z"
      />
    </svg>
  );
}

function formatOrderDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function CustomerProfileModal({
  isOpen,
  customerProfile,
  customerToken,
  orders,
  unreadMessages,
  promptReason,
  onClose,
  onAuthSuccess,
  onProfileUpdated,
  onLogout,
  onOpenChat,
  onNotify,
}: CustomerProfileModalProps) {
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Signed-in Profile Edit State
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (customerProfile) {
      setEditName(customerProfile.name || '');
      setEditPhone(customerProfile.phone || '');
      setEditAddress(customerProfile.address || '');
    }
  }, [customerProfile]);

  useEffect(() => {
    if (!isOpen) {
      setErrorText(null);
      setPasswordInput('');
      setShowPassword(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleGoogleSignIn = async () => {
    setErrorText(null);
    setGoogleLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken(true);

      const res = await fetch('/api/customer/auth/google', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ idToken }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        profile?: CustomerProfile;
        error?: string;
      };

      if (!res.ok || !data.token || !data.profile) {
        setErrorText(data.error || 'Google sign-in could not be verified.');
        return;
      }

      onAuthSuccess(data.token, data.profile);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorText('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setErrorText('Browser blocked the Google sign-in popup. Please allow popups or use Email.');
      } else if (code === 'auth/unauthorized-domain') {
        setErrorText(
          'Google Sign-In needs this domain authorized in Firebase Console (Authentication → Settings → Authorized domains). You can sign up with Email & Password immediately below.'
        );
      } else {
        setErrorText('Could not complete Google Sign-In. Please try again or use Email.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorText(null);

    const email = emailInput.trim().toLowerCase();
    const password = passwordInput;
    const name = nameInput.trim();
    const phone = phoneInput.trim();

    if (authTab === 'signup' && name.length < 2) {
      setErrorText('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorText('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorText('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = authTab === 'signup' ? '/api/customer/register' : '/api/customer/login';
      const body =
        authTab === 'signup'
          ? { name, email, phone, password }
          : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(body),
      });

      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        profile?: CustomerProfile;
        error?: string;
      };

      if (!res.ok || !data.token || !data.profile) {
        setErrorText(data.error || 'Authentication failed. Please check your details.');
        return;
      }

      setPasswordInput('');
      onAuthSuccess(data.token, data.profile);
    } catch {
      setErrorText('Network error. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerToken) return;
    if (editName.trim().length < 2) {
      onNotify('error', 'Name required', 'Please enter at least 2 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch('/api/customer/profile', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${customerToken}`,
        },
        body: JSON.stringify({
          name: editName.trim(),
          phone: editPhone.trim(),
          address: editAddress.trim(),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        profile?: CustomerProfile;
        error?: string;
      };

      if (!res.ok || !data.profile) {
        onNotify('error', 'Could not save profile', data.error || 'Please try again.');
        return;
      }

      onProfileUpdated(data.profile);
      setProfileSaved(true);
      onNotify('success', 'Profile saved', 'Your delivery details will auto-fill at checkout.');
      window.setTimeout(() => setProfileSaved(false), 2000);
    } catch {
      onNotify('error', 'Network error', 'Could not update your profile right now.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOutClick = async () => {
    await firebaseSignOut(auth).catch(() => undefined);
    await onLogout();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="VYNOIR Customer Profile"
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
            className="relative z-10 flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden border border-[#26231D] bg-[#09090B] shadow-2xl"
          >
            {/* Header */}
            <header className="flex items-center justify-between gap-3 border-b border-[#1E1C17] bg-[#0D0D10] px-5 py-4">
              <div className="flex items-center gap-3">
                <img
                  src={VYNOIR_LOGO_PATH}
                  alt="VYNOIR"
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 object-contain mix-blend-screen"
                />
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#F5F1E8]">
                    {customerProfile ? 'My VYNOIR Account' : 'VYNOIR Member Access'}
                  </h2>
                  <p className="text-[11px] text-[#9D968B]">
                    {customerProfile
                      ? customerProfile.provider === 'google'
                        ? 'Connected via Google Account'
                        : 'Email & Password Account'
                      : 'Sign in with Google or Email for private chat & order tracking'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile"
                className="inline-flex h-9 w-9 items-center justify-center border border-[#26231D] text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#F5F1E8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {!customerProfile || !customerToken ? (
                <div className="space-y-5">
                  {promptReason && (
                    <div className="border border-[#C9A45C]/40 bg-[#C9A45C]/10 px-4 py-3 text-xs leading-relaxed text-[#E2C587]">
                      {promptReason}
                    </div>
                  )}

                  {/* Sign In / Sign Up Switcher */}
                  <div className="grid grid-cols-2 border border-[#24211B] bg-[#070709] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('signin');
                        setErrorText(null);
                      }}
                      className={`min-h-[40px] text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                        authTab === 'signin'
                          ? 'bg-[#C9A45C] text-[#060607]'
                          : 'text-[#9D968B] hover:text-[#F5F1E8]'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('signup');
                        setErrorText(null);
                      }}
                      className={`min-h-[40px] text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                        authTab === 'signup'
                          ? 'bg-[#C9A45C] text-[#060607]'
                          : 'text-[#9D968B] hover:text-[#F5F1E8]'
                      }`}
                    >
                      Sign Up
                    </button>
                  </div>

                  {/* Google Account Button */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading || submitting}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-3 border border-[#302C24] bg-[#F5F1E8] px-4 py-2.5 text-sm font-semibold text-[#111114] transition-colors hover:bg-white disabled:opacity-60 cursor-pointer"
                  >
                    <GoogleMark />
                    <span>
                      {googleLoading
                        ? 'Connecting Google Account...'
                        : authTab === 'signup'
                          ? 'Sign Up with Google'
                          : 'Continue with Google'}
                    </span>
                  </button>

                  {/* Divider */}
                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-[#1E1C17]" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7D776D]">
                      Or with Email
                    </span>
                    <div className="h-px flex-1 bg-[#1E1C17]" />
                  </div>

                  {errorText && (
                    <div className="border border-rose-500/40 bg-rose-950/35 px-4 py-3 text-xs leading-relaxed text-rose-200">
                      {errorText}
                    </div>
                  )}

                  {/* Email & Password Form */}
                  <form onSubmit={handleEmailAuthSubmit} className="space-y-3.5">
                    {authTab === 'signup' && (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-[#CFC8BC]">
                            Full Name *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value)}
                            placeholder="Your full name"
                            className="mt-1.5 min-h-[44px] w-full border border-[#26231D] bg-[#0D0D10] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#CFC8BC]">
                            Mobile / WhatsApp (Optional)
                          </label>
                          <input
                            type="tel"
                            maxLength={30}
                            value={phoneInput}
                            onChange={(e) => setPhoneInput(e.target.value)}
                            placeholder="0300-1234567"
                            className="mt-1.5 min-h-[44px] w-full border border-[#26231D] bg-[#0D0D10] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-[#CFC8BC]">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        maxLength={120}
                        autoComplete="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1.5 min-h-[44px] w-full border border-[#26231D] bg-[#0D0D10] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#CFC8BC]">
                        Password *
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          maxLength={100}
                          autoComplete={authTab === 'signup' ? 'new-password' : 'current-password'}
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder={
                            authTab === 'signup'
                              ? 'Create a password (min 6 characters)'
                              : 'Enter your password'
                          }
                          className="min-h-[44px] w-full border border-[#26231D] bg-[#0D0D10] py-2.5 pr-11 pl-3.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute top-1/2 right-3 -translate-y-1/2 p-1 text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || googleLoading}
                      className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 bg-[#C9A45C] px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
                    >
                      <Mail className="h-4 w-4" />
                      <span>
                        {submitting
                          ? authTab === 'signup'
                            ? 'Creating Account...'
                            : 'Signing In...'
                          : authTab === 'signup'
                            ? 'Create Account with Email'
                            : 'Sign In with Email'}
                      </span>
                    </button>
                  </form>

                  {/* Install App on Device */}
                  <div className="border-t border-[#1E1C17] pt-5">
                    <InstallAppCard onNotify={onNotify} />
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Profile Identity Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border border-[#24211B] bg-[#0E0E12] p-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-[#C9A45C]/50 bg-[#151412] text-[#E2C587]">
                        {customerProfile.photoUrl ? (
                          <img
                            src={customerProfile.photoUrl}
                            alt={customerProfile.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <User className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-serif text-xl font-medium text-[#F5F1E8]">
                          {customerProfile.name}
                        </h3>
                        <p className="truncate text-xs text-[#9D968B]">{customerProfile.email}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleSignOutClick()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#2C2820] px-3.5 py-2 text-xs font-medium text-[#CFC8BC] transition-colors hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  {/* Quick Private Chat Shortcut */}
                  <button
                    type="button"
                    onClick={onOpenChat}
                    className="flex min-h-[48px] w-full items-center justify-between border border-[#C9A45C]/45 bg-[#15120C] px-4 py-3 text-left transition-colors hover:border-[#C9A45C] cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <MessageSquare className="h-4 w-4 text-[#C9A45C]" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#E2C587]">
                          Private Chat with Admin
                        </p>
                        <p className="text-[11px] text-[#9D968B]">
                          Direct 1-on-1 messages — private to your account
                        </p>
                      </div>
                    </div>
                    {unreadMessages > 0 && (
                      <span className="bg-[#C9A45C] px-2 py-0.5 font-mono text-[11px] font-bold text-[#060607] tabular-nums">
                        {unreadMessages} new
                      </span>
                    )}
                  </button>

                  {/* Install App on Device */}
                  <InstallAppCard onNotify={onNotify} />

                  {/* Saved Delivery Details */}
                  <form
                    onSubmit={handleSaveProfile}
                    className="space-y-3.5 border border-[#1E1C17] bg-[#0D0D10] p-4 sm:p-5"
                  >
                    <div>
                      <h4 className="font-serif text-lg font-medium text-[#F5F1E8]">
                        Saved Delivery Details
                      </h4>
                      <p className="mt-0.5 text-xs text-[#9D968B]">
                        Auto-fills your name, phone, and address when confirming orders in Cart.
                      </p>
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-[#CFC8BC]">
                        <User className="h-3.5 w-3.5 text-[#C9A45C]" />
                        <span>Full Name</span>
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="mt-1.5 min-h-[42px] w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2 text-sm text-[#F5F1E8] focus:border-[#C9A45C] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-[#CFC8BC]">
                        <Phone className="h-3.5 w-3.5 text-[#C9A45C]" />
                        <span>Mobile / WhatsApp Number</span>
                      </label>
                      <input
                        type="tel"
                        maxLength={30}
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="0300-1234567"
                        className="mt-1.5 min-h-[42px] w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-[#CFC8BC]">
                        <MapPin className="h-3.5 w-3.5 text-[#C9A45C]" />
                        <span>City &amp; Delivery Address</span>
                      </label>
                      <input
                        type="text"
                        maxLength={300}
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        placeholder="House / Street / City"
                        className="mt-1.5 min-h-[42px] w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#C9A45C] bg-[#C9A45C]/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] disabled:opacity-60 cursor-pointer"
                    >
                      {profileSaved ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Details Saved</span>
                        </>
                      ) : (
                        <>
                          <Save className="h-3.5 w-3.5" />
                          <span>{savingProfile ? 'Saving...' : 'Save Delivery Details'}</span>
                        </>
                      )}
                    </button>
                  </form>

                  {/* Confirmed Order History */}
                  <div className="border border-[#1E1C17] bg-[#0D0D10] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="flex items-center gap-2 font-serif text-lg font-medium text-[#F5F1E8]">
                        <Package className="h-4 w-4 text-[#C9A45C]" />
                        <span>My Confirmed Orders</span>
                      </h4>
                      <span className="font-mono text-xs text-[#9D968B] tabular-nums">
                        {orders.length}
                      </span>
                    </div>

                    {orders.length === 0 ? (
                      <p className="mt-3 text-xs leading-relaxed text-[#8F887D]">
                        No orders confirmed under this account yet. Add your favorite VYNOIR
                        perfumes to Cart and tap Confirm Order to track them here.
                      </p>
                    ) : (
                      <ul className="mt-4 divide-y divide-[#1A1814]">
                        {orders.map((order) => (
                          <li key={order.id} className="py-3 first:pt-0 last:pb-0">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono font-semibold text-[#E2C587]">
                                {order.orderRef}
                              </span>
                              <span className="text-[#8F887D] tabular-nums">
                                {formatOrderDate(order.createdAt)}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[#CFC8BC]">
                              {order.itemsSummary}
                            </p>
                            <div className="mt-1.5 flex items-center justify-between text-xs">
                              <span className="text-[#8F887D]">
                                {order.paymentMethod === 'bank'
                                  ? 'Bank Transfer'
                                  : 'Cash on Delivery'}
                              </span>
                              <span className="font-semibold text-[#F5F1E8] tabular-nums">
                                {formatPKR(order.totalPKR)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

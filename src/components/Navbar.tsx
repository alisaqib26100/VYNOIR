import { useEffect, useState } from 'react';
import {
  FileText,
  Home,
  Info,
  Lock,
  Menu,
  MessageSquare,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  User,
  X,
  Phone,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { VYNOIR_LOGO_PATH } from '../data/defaults';
import { CustomerProfile } from '../types';
import { LegalDocType } from './LegalModal';

interface NavbarProps {
  cartCount: number;
  unreadMessages: number;
  customerProfile: CustomerProfile | null;
  onSelectHome: () => void;
  onOpenCart: () => void;
  onOpenMessages: () => void;
  onOpenProfile: () => void;
  onOpenAdmin: () => void;
  onOpenLegal: (doc: Exclude<LegalDocType, null>) => void;
}

const NAV_LINKS = [
  { label: 'Collection', href: '#collection', icon: Sparkles },
  { label: 'Reviews', href: '#reviews', icon: Star },
  { label: 'Craftsmanship', href: '#craftsmanship', icon: ShieldCheck },
  { label: 'Contact', href: '#contact', icon: Phone },
];

export function Navbar({
  cartCount,
  unreadMessages,
  customerProfile,
  onSelectHome,
  onOpenCart,
  onOpenMessages,
  onOpenProfile,
  onOpenAdmin,
  onOpenLegal,
}: NavbarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen]);

  const scrollToSection = (href: string) => {
    setDrawerOpen(false);
    const id = href.replace(/^#/, '');
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#1D1B17] bg-[#060607]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Zone 1 (Top-Left): Three-Line Drawer Menu Button + Brand Lockup */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="inline-flex h-10 w-10 items-center justify-center border border-[#24221D] bg-[#0B0B0E] text-[#F5F1E8] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                onSelectHome();
              }}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-1 focus-visible:outline-offset-4"
              aria-label="VYNOIR Perfume Home"
            >
              <img
                src={VYNOIR_LOGO_PATH}
                alt="VYNOIR Logo"
                referrerPolicy="no-referrer"
                className="h-9 w-9 object-contain mix-blend-screen"
              />
              <span className="font-serif text-xl font-semibold tracking-[0.22em] text-[#F5F1E8]">
                VYNOIR
              </span>
            </a>
          </div>

          {/* Zone 2: Clean Desktop Single-Line Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-8 text-sm text-[#CFC8BC]"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#E2C587] after:absolute after:bottom-0 after:left-0 after:h-px after:w-0 after:bg-[#C9A45C] after:transition-all after:duration-200 hover:after:w-full"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Shopping Bag Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex min-h-[40px] items-center gap-2.5 border border-[#C9A45C]/60 bg-[#C9A45C] px-4 py-2 text-xs font-semibold tracking-wider text-[#060607] transition-colors duration-150 hover:bg-[#E2C587] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Bag</span>
              <span className="tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Left Slide-Out Three-Line Navigation Drawer (All Pages + Legal Policies) */}
      <AnimatePresence>
        {drawerOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-start"
            role="dialog"
            aria-modal="true"
            aria-label="VYNOIR Menu"
          >
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />

            {/* Left Drawer Panel */}
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex h-full w-full max-w-[320px] flex-col border-r border-[#24211B] bg-[#09090B] shadow-2xl"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-[#1D1B17] bg-[#0D0D10] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <img
                    src={VYNOIR_LOGO_PATH}
                    alt="VYNOIR"
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 object-contain mix-blend-screen"
                  />
                  <div>
                    <span className="block font-serif text-lg font-semibold tracking-[0.22em] text-[#F5F1E8]">
                      VYNOIR
                    </span>
                    <span className="block text-[10px] uppercase tracking-[0.18em] text-[#9D968B]">
                      Eau de Parfum
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-9 w-9 items-center justify-center border border-[#24211B] text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#F5F1E8] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Drawer Scrollable Links */}
              <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
                {/* Section 1: Storefront Pages */}
                <div>
                  <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C9A45C]">
                    Storefront
                  </p>
                  <nav aria-label="Storefront Pages" className="mt-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onSelectHome();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 px-2.5 text-left text-sm text-[#E8E2D6] transition-colors hover:bg-[#121216] hover:text-[#E2C587] cursor-pointer"
                    >
                      <Home className="h-4 w-4 text-[#C9A45C]" />
                      <span>Home</span>
                    </button>
                    {NAV_LINKS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.href}
                          type="button"
                          onClick={() => scrollToSection(item.href)}
                          className="flex min-h-[44px] w-full items-center gap-3 px-2.5 text-left text-sm text-[#E8E2D6] transition-colors hover:bg-[#121216] hover:text-[#E2C587] cursor-pointer"
                        >
                          <Icon className="h-4 w-4 text-[#C9A45C]" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </nav>
                </div>

                {/* Section 2: Member Account & Direct Actions */}
                <div className="border-t border-[#1A1814] pt-5">
                  <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C9A45C]">
                    Your Account
                  </p>
                  <div className="mt-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onOpenProfile();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 px-2.5 text-left text-sm text-[#E8E2D6] transition-colors hover:bg-[#121216] hover:text-[#E2C587] cursor-pointer"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <User className="h-4 w-4 shrink-0 text-[#C9A45C]" />
                        <span className="truncate">
                          {customerProfile ? customerProfile.name : 'Sign In / Sign Up'}
                        </span>
                      </span>
                      {customerProfile && (
                        <span className="shrink-0 text-[10px] uppercase tracking-wider text-[#9D968B]">
                          Profile
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onOpenMessages();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 px-2.5 text-left text-sm text-[#E8E2D6] transition-colors hover:bg-[#121216] hover:text-[#E2C587] cursor-pointer"
                    >
                      <span className="flex items-center gap-3">
                        <MessageSquare className="h-4 w-4 text-[#C9A45C]" />
                        <span>Private Messages</span>
                      </span>
                      {unreadMessages > 0 && (
                        <span className="bg-[#C9A45C] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#060607] tabular-nums">
                          {unreadMessages}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onOpenCart();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 px-2.5 text-left text-sm text-[#E8E2D6] transition-colors hover:bg-[#121216] hover:text-[#E2C587] cursor-pointer"
                    >
                      <span className="flex items-center gap-3">
                        <ShoppingBag className="h-4 w-4 text-[#C9A45C]" />
                        <span>Shopping Cart</span>
                      </span>
                      <span className="font-mono text-xs text-[#9D968B] tabular-nums">
                        {cartCount}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Section 3: Policies & Legal Pages */}
                <div className="border-t border-[#1A1814] pt-5">
                  <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C9A45C]">
                    Pages &amp; Policies
                  </p>
                  <div className="mt-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onOpenLegal('about');
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 px-2.5 text-left text-sm text-[#CFC8BC] transition-colors hover:bg-[#121216] hover:text-[#E2C587] cursor-pointer"
                    >
                      <Info className="h-4 w-4 text-[#C9A45C]" />
                      <span>About VYNOIR</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onOpenLegal('shipping');
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 px-2.5 text-left text-sm text-[#CFC8BC] transition-colors hover:bg-[#121216] hover:text-[#E2C587] cursor-pointer"
                    >
                      <Truck className="h-4 w-4 text-[#C9A45C]" />
                      <span>Shipping &amp; Returns Policy</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onOpenLegal('privacy');
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 px-2.5 text-left text-sm text-[#CFC8BC] transition-colors hover:bg-[#121216] hover:text-[#E2C587] cursor-pointer"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#C9A45C]" />
                      <span>Privacy Policy</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onOpenLegal('terms');
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 px-2.5 text-left text-sm text-[#CFC8BC] transition-colors hover:bg-[#121216] hover:text-[#E2C587] cursor-pointer"
                    >
                      <FileText className="h-4 w-4 text-[#C9A45C]" />
                      <span>Terms &amp; Conditions</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="flex items-center justify-between border-t border-[#1D1B17] bg-[#0B0B0E] px-5 py-3 text-[11px] text-[#7D776D]">
                <span>© {new Date().getFullYear()} VYNOIR Perfume</span>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenAdmin();
                  }}
                  className="inline-flex min-h-[32px] items-center gap-1.5 px-2 text-[11px] text-[#9D968B] transition-colors hover:text-[#C9A45C] cursor-pointer"
                >
                  <Lock className="h-3 w-3" />
                  <span>Admin</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

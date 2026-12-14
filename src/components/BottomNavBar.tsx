import React from 'react';
import { Home, MessageSquare, ShoppingBag, User } from 'lucide-react';
import { CustomerProfile } from '../types';

export type BottomNavTab = 'home' | 'messages' | 'cart' | 'profile';

interface BottomNavBarProps {
  activeTab: BottomNavTab;
  cartCount: number;
  unreadMessages: number;
  customerProfile: CustomerProfile | null;
  onSelectHome: () => void;
  onSelectMessages: () => void;
  onSelectCart: () => void;
  onSelectProfile: () => void;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  cartCount,
  unreadMessages,
  customerProfile,
  onSelectHome,
  onSelectMessages,
  onSelectCart,
  onSelectProfile,
}) => {
  const navItems: Array<{
    id: BottomNavTab;
    label: string;
    onClick: () => void;
    badge?: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'home',
      label: 'Home',
      onClick: onSelectHome,
      icon: <Home className="h-[19px] w-[19px]" strokeWidth={1.6} />,
    },
    {
      id: 'messages',
      label: 'Messages',
      onClick: onSelectMessages,
      badge: unreadMessages > 0 ? unreadMessages : undefined,
      icon: <MessageSquare className="h-[19px] w-[19px]" strokeWidth={1.6} />,
    },
    {
      id: 'cart',
      label: 'Cart',
      onClick: onSelectCart,
      badge: cartCount > 0 ? cartCount : undefined,
      icon: <ShoppingBag className="h-[19px] w-[19px]" strokeWidth={1.6} />,
    },
    {
      id: 'profile',
      label: customerProfile ? customerProfile.name.split(' ')[0].slice(0, 10) : 'Profile',
      onClick: onSelectProfile,
      icon: customerProfile?.photoUrl ? (
        <img
          src={customerProfile.photoUrl}
          alt={customerProfile.name}
          referrerPolicy="no-referrer"
          className="h-[20px] w-[20px] border border-[#C9A45C]/60 object-cover"
        />
      ) : (
        <User className="h-[19px] w-[19px]" strokeWidth={1.6} />
      ),
    },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#1E1C17] bg-[#08080A]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid h-16 max-w-3xl grid-cols-4">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={isActive ? 'page' : undefined}
              className={`group relative flex min-h-[48px] flex-col items-center justify-center gap-1 px-2 transition-colors cursor-pointer ${
                isActive ? 'text-[#C9A45C]' : 'text-[#9A9284] hover:text-[#F2ECE1]'
              }`}
            >
              {/* Crisp top active accent hairline */}
              <span
                aria-hidden="true"
                className={`absolute top-0 left-1/2 h-[2px] w-10 -translate-x-1/2 transition-opacity ${
                  isActive ? 'bg-[#C9A45C] opacity-100' : 'opacity-0'
                }`}
              />

              <span className="relative flex items-center justify-center">
                {item.icon}
                {item.badge !== undefined && (
                  <span
                    aria-label={`${item.badge} ${item.id === 'cart' ? 'items' : 'unread'}`}
                    className="absolute -top-1.5 -right-2.5 flex min-w-[16px] items-center justify-center bg-[#C9A45C] px-1 py-[1px] font-mono text-[9px] font-bold leading-none text-[#060607] tabular-nums"
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>

              <span className="max-w-full truncate text-[9px] font-semibold uppercase tracking-[0.2em]">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

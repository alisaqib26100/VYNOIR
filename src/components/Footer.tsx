import { Instagram, Landmark, Lock, Mail, MapPin, Phone } from 'lucide-react';
import {
  formatInstagramDisplay,
  formatPakistanPhone,
  toInstagramUrl,
  toWhatsAppDigits,
  VYNOIR_LOGO_PATH,
} from '../data/defaults';
import { AdminSession, StoreSettings } from '../types';
import { LegalDocType } from './LegalModal';
import { WhatsAppIcon } from './WhatsAppIcon';

interface FooterProps {
  settings: StoreSettings;
  adminSession: AdminSession | null;
  onOpenAdmin: () => void;
  onOpenLegal: (doc: Exclude<LegalDocType, null>) => void;
}

export function Footer({ settings, adminSession, onOpenAdmin, onOpenLegal }: FooterProps) {
  const cleanPhone = toWhatsAppDigits(settings.whatsappNumber);
  const displayPhone = formatPakistanPhone(settings.whatsappNumber);
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    'Assalam-o-Alaikum VYNOIR! I have a question about your fragrances.'
  )}`;
  const instagramUrl = toInstagramUrl(settings.instagramHandle);
  const instagramLabel = formatInstagramDisplay(settings.instagramHandle);

  return (
    <footer id="contact" className="border-t border-[#1D1B17] bg-[#050506] text-[#CFC8BC]">
      <div className="mx-auto max-w-7xl px-4 pt-16 pb-32 sm:px-6 sm:pb-28 lg:px-8">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
          {/* Brand Summary */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <img
                src={VYNOIR_LOGO_PATH}
                alt="VYNOIR Logo"
                referrerPolicy="no-referrer"
                className="h-10 w-10 object-contain mix-blend-screen"
              />
              <span className="font-serif text-2xl font-semibold tracking-[0.22em] text-[#F5F1E8]">
                VYNOIR
              </span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#9D968B]">
              Best Perfume in Pakistan. Long-lasting luxury Eau de Parfum crafted with fine oud,
              amber, oriental spices, and clean musk — delivered nationwide with Cash on Delivery.
            </p>
          </div>

          {/* Contact Column */}
          <div className="md:col-span-4">
            <h3 className="font-serif text-lg font-medium text-[#F5F1E8]">Concierge & Contact</h3>
            <ul className="mt-4 space-y-3 text-sm text-[#9D968B]">
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[#C9A45C] shrink-0" />
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tabular-nums transition-colors hover:text-[#E2C587]"
                >
                  {displayPhone} (WhatsApp)
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Landmark className="mt-0.5 h-4 w-4 text-[#C9A45C] shrink-0" />
                <div className="space-y-0.5">
                  <p className="tabular-nums">
                    {settings.bankName}:{' '}
                    <span className="text-[#F5F1E8]">{settings.bankAccountNumber}</span>
                  </p>
                  {settings.walletNumber && settings.walletNumber.trim() && (
                    <p className="tabular-nums">
                      {settings.walletName?.trim() || 'Mobile Wallet'}:{' '}
                      <span className="text-[#F5F1E8]">{settings.walletNumber}</span>
                    </p>
                  )}
                </div>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[#C9A45C] shrink-0" />
                <a
                  href={`mailto:${settings.email}`}
                  className="transition-colors hover:text-[#E2C587]"
                >
                  {settings.email}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-[#C9A45C] shrink-0" />
                <span>{settings.city}</span>
              </li>
            </ul>
          </div>

          {/* Social & Direct Channels */}
          <div className="md:col-span-3">
            <h3 className="font-serif text-lg font-medium text-[#F5F1E8]">Connect With Us</h3>
            <div className="mt-4 flex flex-col gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2.5 border border-[#24211B] px-4 py-2 text-sm text-[#F5F1E8] transition-colors hover:border-[#25D366]/70 hover:text-[#E2C587]"
              >
                <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                <span>WhatsApp · {displayPhone}</span>
              </a>
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2.5 border border-[#24211B] px-4 py-2 text-sm text-[#F5F1E8] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587]"
              >
                <Instagram className="h-4 w-4 text-[#C9A45C]" />
                <span>{instagramLabel}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright + Policy Links + Subtle Admin Button */}
        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-[#181612] pt-6 sm:flex-row">
          <p className="text-xs text-[#7D776D]">
            © {new Date().getFullYear()} VYNOIR Perfume Pakistan. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="min-h-[36px] text-xs text-[#7D776D] transition-colors hover:text-[#C9A45C] cursor-pointer"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true" className="text-[#2D2A24]">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="min-h-[36px] text-xs text-[#7D776D] transition-colors hover:text-[#C9A45C] cursor-pointer"
            >
              Terms
            </button>
            <span aria-hidden="true" className="text-[#2D2A24]">
              ·
            </span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex min-h-[36px] items-center gap-1.5 px-2 py-1 text-xs text-[#7D776D] transition-colors hover:text-[#C9A45C] cursor-pointer"
            >
              <Lock className="h-3 w-3" />
              <span>{adminSession ? `Admin (${adminSession.username})` : 'Admin'}</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

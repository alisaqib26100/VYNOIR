import { formatPakistanPhone, toWhatsAppDigits } from '../data/defaults';
import { StoreSettings } from '../types';
import { trackAnalyticsEvent } from '../utils/analytics';

interface WhatsAppIconProps {
  className?: string;
}

export function WhatsAppIcon({ className = 'h-5 w-5' }: WhatsAppIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.031 2C6.508 2 2.023 6.485 2.023 12.008c0 1.764.461 3.486 1.337 5.004L2 22l5.125-1.344a9.974 9.974 0 0 0 4.906 1.287h.004c5.522 0 10.008-4.486 10.008-10.008A9.946 9.946 0 0 0 19.11 4.93 9.943 9.943 0 0 0 12.031 2Zm0 18.251h-.004a8.295 8.295 0 0 1-4.234-1.158l-.304-.18-3.041.797.812-2.965-.198-.315a8.268 8.268 0 0 1-1.273-4.422c0-4.576 3.723-8.298 8.3-8.298 2.216 0 4.299.864 5.865 2.431a8.245 8.245 0 0 1 2.431 5.871c-.002 4.577-3.725 8.239-8.354 8.239Zm4.552-6.215c-.249-.125-1.477-.729-1.706-.812-.229-.083-.395-.125-.562.125-.166.249-.645.812-.791.978-.146.166-.291.187-.541.062-.249-.125-1.054-.389-2.008-1.239-.742-.662-1.244-1.48-1.39-1.729-.146-.249-.016-.384.109-.509.112-.112.249-.291.374-.437.125-.146.166-.249.25-.416.083-.166.042-.312-.021-.437-.062-.125-.562-1.353-.77-1.852-.203-.487-.409-.421-.562-.429-.145-.007-.312-.009-.479-.009a.918.918 0 0 0-.666.312c-.229.249-.874.853-.874 2.081s.895 2.414 1.02 2.58c.125.166 1.762 2.69 4.269 3.773.596.257 1.062.411 1.425.526.599.19 1.144.163 1.575.099.48-.072 1.477-.604 1.685-1.187.208-.583.208-1.082.146-1.187-.063-.104-.229-.166-.478-.291Z" />
    </svg>
  );
}

interface FloatingWhatsAppButtonProps {
  settings: StoreSettings;
}

export function FloatingWhatsAppButton({ settings }: FloatingWhatsAppButtonProps) {
  const cleanPhone = toWhatsAppDigits(settings.whatsappNumber);
  const displayPhone = formatPakistanPhone(settings.whatsappNumber);
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    'Assalam-o-Alaikum VYNOIR Perfume! I would like to place an order or ask about your fragrances.'
  )}`;

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackAnalyticsEvent('whatsapp_click', { label: 'Floating WhatsApp Button' })}
      aria-label={`Chat on WhatsApp at ${displayPhone}`}
      title={`WhatsApp: ${displayPhone}`}
      className="group fixed right-3 bottom-[4.5rem] z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#25D366]/60 bg-[#128C43]/95 text-white shadow-[0_8px_24px_rgba(0,0,0,0.6)] transition-transform duration-200 hover:scale-105 hover:bg-[#19A351] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A45C] sm:right-5 sm:bottom-20 sm:h-12 sm:w-12"
    >
      <WhatsAppIcon className="h-5 w-5 sm:h-6 sm:w-6" />
      <span className="pointer-events-none absolute right-14 hidden whitespace-nowrap border border-[#26231D] bg-[#0B0B0E]/95 px-3 py-1.5 text-xs font-medium text-[#F5F1E8] opacity-0 shadow-xl transition-opacity duration-150 group-hover:opacity-100 sm:block">
        WhatsApp · {displayPhone}
      </span>
    </a>
  );
}

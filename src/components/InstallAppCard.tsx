import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Download, Share, Smartphone } from 'lucide-react';
import { VYNOIR_LOGO_PATH } from '../data/defaults';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallAppCardProps {
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function InstallAppCard({ onNotify }: InstallAppCardProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [installing, setInstalling] = useState(false);

  const handleInstallClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      try {
        const result = await install();
        if (result === 'accepted') {
          onNotify(
            'success',
            'VYNOIR App Installed',
            'Launch VYNOIR anytime directly from your home screen.'
          );
        } else if (result === 'dismissed') {
          onNotify('info', 'Installation cancelled', 'You can install the app anytime from Profile.');
        } else {
          setShowGuide(true);
        }
      } catch {
        setShowGuide(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    setShowGuide((prev) => !prev);
  };

  if (isInstalled) {
    return (
      <div className="flex items-center justify-between gap-3 border border-[#C9A45C]/35 bg-[#12100B] px-4 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#2C2820] bg-[#08080A]">
            <img
              src={VYNOIR_LOGO_PATH}
              alt="VYNOIR App"
              className="h-6 w-6 object-contain mix-blend-screen"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#E2C587]">
              App Installed on Device
            </p>
            <p className="text-[11px] text-[#9D968B]">
              Running VYNOIR in full-screen app mode
            </p>
          </div>
        </div>
        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#C9A45C]" />
      </div>
    );
  }

  return (
    <div className="border border-[#24211B] bg-[#0D0D10]">
      <div className="flex flex-col gap-3.5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#C9A45C]/40 bg-[#060607]">
            <img
              src={VYNOIR_LOGO_PATH}
              alt="VYNOIR App Icon"
              className="h-7 w-7 object-contain mix-blend-screen"
            />
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#F5F1E8]">
              <Smartphone className="h-3.5 w-3.5 text-[#C9A45C]" />
              <span>Install in Device</span>
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-[#9D968B]">
              Download VYNOIR app to your phone or desktop for fast 1-tap access.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleInstallClick()}
          disabled={installing}
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 border border-[#C9A45C] bg-[#C9A45C] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>
            {installing
              ? 'Installing...'
              : isInstallable
                ? 'Install App'
                : showGuide
                  ? 'Hide Steps'
                  : 'Install App'}
          </span>
          {!isInstallable &&
            (showGuide ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            ))}
        </button>
      </div>

      {showGuide && !isInstallable && (
        <div className="border-t border-[#1E1C17] bg-[#08080A] px-4 py-3.5 text-xs leading-relaxed text-[#CFC8BC]">
          {isIOS ? (
            <div className="space-y-1.5">
              <p className="font-semibold text-[#E2C587]">How to install on iPhone / iPad:</p>
              <p className="flex items-center gap-1.5">
                1. Tap the <Share className="inline h-3.5 w-3.5 text-[#C9A45C]" />{' '}
                <strong className="text-[#F5F1E8]">Share</strong> button in Safari.
              </p>
              <p>
                2. Scroll down and tap{' '}
                <strong className="text-[#F5F1E8]">Add to Home Screen</strong>.
              </p>
              <p>
                3. Tap <strong className="text-[#F5F1E8]">Add</strong> — VYNOIR will appear like a
                native app.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="font-semibold text-[#E2C587]">How to install on your device:</p>
              <p>
                <strong className="text-[#F5F1E8]">Android (Chrome):</strong> Tap the{' '}
                <strong className="text-[#F5F1E8]">⋮ menu</strong> at top-right →{' '}
                <strong className="text-[#F5F1E8]">Install app</strong> or{' '}
                <strong className="text-[#F5F1E8]">Add to Home screen</strong>.
              </p>
              <p>
                <strong className="text-[#F5F1E8]">Desktop (Chrome / Edge):</strong> Click the{' '}
                <strong className="text-[#F5F1E8]">install icon</strong> in the browser address
                bar.
              </p>
              <p>
                <strong className="text-[#F5F1E8]">iPhone / iPad (Safari):</strong> Tap{' '}
                <strong className="text-[#F5F1E8]">Share</strong> →{' '}
                <strong className="text-[#F5F1E8]">Add to Home Screen</strong>.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

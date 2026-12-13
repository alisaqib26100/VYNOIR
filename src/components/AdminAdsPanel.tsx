import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  ExternalLink,
  Eye,
  Megaphone,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { DEFAULT_AD_CONFIG, extractAdSenseClientId } from '../data/defaults';
import { AdConfig, AdNetwork, AdSlotId } from '../types';

interface AdminAdsPanelProps {
  adConfig: AdConfig;
  onSaveAdConfig: (config: AdConfig) => Promise<void> | void;
}

interface LiveServerAdStatus {
  cloudDocExists: boolean;
  enabled: boolean;
  adsenseClientId: string;
  hasServerHeadScript: boolean;
  hasMetaAccountTag: boolean;
  hasCustomHeadCode: boolean;
  hasAdsTxt: boolean;
  adsTxtPreview: string;
}

const SLOT_ORDER: AdSlotId[] = ['topBanner', 'midCatalog', 'beforeFooter', 'stickyBottom'];

export function AdminAdsPanel({ adConfig, onSaveAdConfig }: AdminAdsPanelProps) {
  const [draft, setDraft] = useState<AdConfig>(adConfig);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [serverStatus, setServerStatus] = useState<LiveServerAdStatus | null>(null);
  const [browserAdSenseLoaded, setBrowserAdSenseLoaded] = useState(false);

  useEffect(() => {
    setDraft(adConfig);
  }, [adConfig]);

  const checkVerificationStatus = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/ads-status', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as LiveServerAdStatus;
        setServerStatus(data);
      }
    } catch {
      setServerStatus(null);
    } finally {
      const win = window as unknown as { adsbygoogle?: unknown };
      setBrowserAdSenseLoaded(
        Boolean(
          win.adsbygoogle ||
            document.querySelector(
              'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
            )
        )
      );
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkVerificationStatus();
  }, [checkVerificationStatus]);

  const updateSlot = (
    slotId: AdSlotId,
    patch: Partial<AdConfig['slots'][AdSlotId]>
  ) => {
    setDraft((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [slotId]: {
          ...prev.slots[slotId],
          ...patch,
        },
      },
    }));
  };

  const handleHeadCodeChange = (value: string) => {
    const autoDetected = extractAdSenseClientId(draft.adsenseClientId, value);
    setDraft((prev) => ({
      ...prev,
      headCode: value,
      adsenseClientId: autoDetected || prev.adsenseClientId,
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const detectedClient = extractAdSenseClientId(draft.adsenseClientId, draft.headCode);
      const normalized: AdConfig = {
        ...draft,
        adsenseClientId: detectedClient,
      };
      await onSaveAdConfig(normalized);
      await fetch('/api/ads-cache-bust', { method: 'POST' }).catch(() => undefined);
      await checkVerificationStatus();
    } finally {
      setSaving(false);
    }
  };

  const activeSlotsWithCode = SLOT_ORDER.filter(
    (id) => draft.slots[id].enabled && draft.slots[id].code.trim().length > 0
  ).length;

  const isDevPreviewUrl =
    typeof window !== 'undefined' && window.location.hostname.includes('ais-dev-');

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header & Master Controls */}
      <div className="flex flex-col gap-4 border border-[#1E1C17] bg-[#0D0D10] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs tracking-[0.16em] text-[#C9A45C]">
            <Megaphone className="h-3.5 w-3.5" />
            <span>Cloud Server-Injected AdSense · Adsterra · Custom Networks</span>
          </div>
          <h3 className="mt-1 font-serif text-2xl font-medium text-[#F5F1E8]">
            Ads &amp; Monetization Manager
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#9D968B]">
            Saved directly to Cloud Database and injected into raw server{' '}
            <code className="text-[#E2C587]">&lt;head&gt;</code> HTML +{' '}
            <code className="text-[#E2C587]">/ads.txt</code> so Google AdSense crawler can verify
            your site and serve real ads to all visitors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({ ...prev, enabled: !prev.enabled }))
            }
            className={`min-h-[40px] border px-4 py-2 text-xs font-semibold tracking-wider transition-colors cursor-pointer ${
              draft.enabled
                ? 'border-[#C9A45C] bg-[#C9A45C] text-[#060607]'
                : 'border-[#2A261F] bg-[#08080A] text-[#9D968B]'
            }`}
          >
            {draft.enabled ? 'Ads Enabled' : 'Ads Paused'}
          </button>

          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                showSlotGuides: !prev.showSlotGuides,
              }))
            }
            className={`inline-flex min-h-[40px] items-center gap-1.5 border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              draft.showSlotGuides
                ? 'border-[#C9A45C] text-[#E2C587]'
                : 'border-[#2A261F] text-[#9D968B] hover:text-[#F5F1E8]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{draft.showSlotGuides ? 'Slot Guides: Visible' : 'Preview Slot Guides'}</span>
          </button>
        </div>
      </div>

      {/* Real Server-Side Verification Diagnostics (Never Fakes "Active") */}
      <div className="border border-[#26231D] bg-[#0B0B0E] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1A1814] pb-3.5">
          <div>
            <h4 className="font-serif text-lg font-medium text-[#F5F1E8]">
              Live Google AdSense Verification Check
            </h4>
            <p className="mt-0.5 text-xs text-[#9D968B]">
              Checks what Googlebot actually receives from your server HTML and{' '}
              <code className="text-[#E2C587]">/ads.txt</code>.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/ads.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#2A261F] px-3 py-1.5 text-xs text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587]"
            >
              <span>View /ads.txt</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={() => void checkVerificationStatus()}
              disabled={checking}
              className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#2A261F] px-3 py-1.5 text-xs text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
              <span>Re-check</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="border border-[#1E1C17] bg-[#0F0F13] p-3">
            <div className="flex items-center gap-2">
              {serverStatus?.cloudDocExists ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              )}
              <span className="font-medium text-[#F5F1E8]">Cloud Sync</span>
            </div>
            <p className="mt-1 text-[#9D968B]">
              {serverStatus?.cloudDocExists
                ? 'Saved in Firestore for all visitors'
                : 'Not saved to cloud yet — click Save below'}
            </p>
          </div>

          <div className="border border-[#1E1C17] bg-[#0F0F13] p-3">
            <div className="flex items-center gap-2">
              {serverStatus?.hasServerHeadScript && serverStatus?.hasMetaAccountTag ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              )}
              <span className="font-medium text-[#F5F1E8]">Server &lt;head&gt; Tag</span>
            </div>
            <p className="mt-1 text-[#9D968B]">
              {serverStatus?.hasServerHeadScript
                ? `Injecting ${serverStatus.adsenseClientId} in raw HTML`
                : 'Missing ca-pub ID or AdSense script'}
            </p>
          </div>

          <div className="border border-[#1E1C17] bg-[#0F0F13] p-3">
            <div className="flex items-center gap-2">
              {serverStatus?.hasAdsTxt ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              )}
              <span className="font-medium text-[#F5F1E8]">/ads.txt File</span>
            </div>
            <p className="mt-1 text-[#9D968B] truncate">
              {serverStatus?.hasAdsTxt
                ? serverStatus.adsTxtPreview.split('\n')[0]
                : 'Not configured yet'}
            </p>
          </div>

          <div className="border border-[#1E1C17] bg-[#0F0F13] p-3">
            <div className="flex items-center gap-2">
              {browserAdSenseLoaded ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              )}
              <span className="font-medium text-[#F5F1E8]">Browser Script</span>
            </div>
            <p className="mt-1 text-[#9D968B]">
              {browserAdSenseLoaded
                ? 'AdSense script present in browser'
                : 'Not loaded yet (save ID or check adblocker)'}
            </p>
          </div>
        </div>

        {isDevPreviewUrl && (
          <div className="mt-3.5 border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200">
            <strong>Important for Google AdSense Verification:</strong> Google AdSense requires a
            publicly accessible domain (your deployed public URL or custom domain like{' '}
            <code className="text-[#F5F1E8]">vynoirperfume.pk</code>). Private AI Studio{' '}
            <code>ais-dev-*</code> preview URLs require login so Google’s crawler cannot reach them
            — use your public deployed/custom domain in AdSense after saving your script here.
          </div>
        )}
      </div>

      {/* Global Scripts: Google AdSense + Adsterra Popunder / Social Bar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Google AdSense & Head Verification */}
        <div className="border border-[#1E1C17] bg-[#0D0D10] p-5 sm:p-6">
          <h4 className="font-serif text-xl font-medium text-[#F5F1E8]">
            Google AdSense &amp; Raw &lt;head&gt; Scripts
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-[#9D968B]">
            Paste your full Google AdSense script below — we automatically extract your{' '}
            <code className="text-[#E2C587]">ca-pub-...</code> ID, inject the official script &amp;{' '}
            <code className="text-[#E2C587]">&lt;meta name=&quot;google-adsense-account&quot;&gt;</code>{' '}
            into raw server HTML, and publish <code className="text-[#E2C587]">/ads.txt</code>.
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#CFC8BC]">
                Google AdSense Publisher ID (Auto-detected or manual)
              </label>
              <input
                type="text"
                value={draft.adsenseClientId}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, adsenseClientId: e.target.value }))
                }
                placeholder="ca-pub-1234567890123456"
                className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 font-mono text-xs text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CFC8BC]">
                AdSense / Custom &lt;head&gt; Code
              </label>
              <textarea
                rows={4}
                value={draft.headCode}
                onChange={(e) => handleHeadCodeChange(e.target.value)}
                placeholder='<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-..." crossorigin="anonymous"></script>'
                className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 font-mono text-xs text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CFC8BC]">
                Extra /ads.txt Lines (Google line is added automatically)
              </label>
              <textarea
                rows={2}
                value={draft.adsTxt}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, adsTxt: e.target.value }))
                }
                placeholder="Optional extra ads.txt entries (one per line)"
                className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2 font-mono text-xs text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Adsterra Popunder / Social Bar / Body Global Script */}
        <div className="border border-[#1E1C17] bg-[#0D0D10] p-5 sm:p-6">
          <h4 className="font-serif text-xl font-medium text-[#F5F1E8]">
            Adsterra Popunder, Social Bar &amp; Body Scripts
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-[#9D968B]">
            Paste sitewide scripts from Adsterra (Popunder, Social Bar) or any other ad network
            (Monetag, HilltopAds, PropellerAds). Synced globally via cloud to all visitors.
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#CFC8BC]">
                Global &lt;body&gt; Ad Script
              </label>
              <textarea
                rows={9}
                value={draft.bodyCode}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, bodyCode: e.target.value }))
                }
                placeholder="<script type='text/javascript' src='//plXXXXXXXX.effectivegatecpm.com/xx/xx/xx/xxxxxxxx.js'></script>"
                className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 font-mono text-xs text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 4 Strategic Banner / Native Placement Slots */}
      <div className="space-y-4">
        <div>
          <h4 className="font-serif text-2xl font-medium text-[#F5F1E8]">
            Banner &amp; Native Ad Placements
          </h4>
          <p className="mt-0.5 text-xs text-[#9D968B] tabular-nums">
            {activeSlotsWithCode} of {SLOT_ORDER.length} placements have active ad code configured.
            Empty slots remain hidden from customers.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {SLOT_ORDER.map((slotId) => {
            const slot = draft.slots[slotId];
            return (
              <div key={slotId} className="border border-[#1E1C17] bg-[#0D0D10] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1A1814] pb-3.5">
                  <div>
                    <h5 className="font-serif text-lg font-medium text-[#F5F1E8]">
                      {slot.label}
                    </h5>
                    <p className="mt-0.5 text-xs text-[#9D968B]">
                      Recommended: {slot.recommendedSize}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => updateSlot(slotId, { enabled: !slot.enabled })}
                    className={`min-h-[32px] border px-3 py-1 text-[11px] font-semibold tracking-wider transition-colors cursor-pointer ${
                      slot.enabled
                        ? 'border-[#C9A45C] bg-[#C9A45C]/15 text-[#E2C587]'
                        : 'border-[#2A261F] text-[#7D776D]'
                    }`}
                  >
                    {slot.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-medium text-[#9D968B]">
                      Ad Network
                    </label>
                    <select
                      value={slot.network}
                      onChange={(e) =>
                        updateSlot(slotId, { network: e.target.value as AdNetwork })
                      }
                      className="mt-1 w-full border border-[#26231D] bg-[#08080A] px-3 py-2 text-xs text-[#F5F1E8] focus:border-[#C9A45C] focus:outline-none"
                    >
                      <option value="adsense">Google AdSense</option>
                      <option value="adsterra">Adsterra</option>
                      <option value="custom">Custom Network / HTML</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#9D968B]">
                      Execution Mode
                    </label>
                    <select
                      value={slot.renderMode}
                      onChange={(e) =>
                        updateSlot(slotId, {
                          renderMode: e.target.value as 'auto' | 'direct' | 'iframe',
                        })
                      }
                      className="mt-1 w-full border border-[#26231D] bg-[#08080A] px-3 py-2 text-xs text-[#F5F1E8] focus:border-[#C9A45C] focus:outline-none"
                    >
                      <option value="auto">Auto-Detect (Recommended)</option>
                      <option value="direct">Direct DOM (Google AdSense / Native)</option>
                      <option value="iframe">Isolated Iframe (Adsterra atOptions)</option>
                    </select>
                  </div>
                </div>

                <div className="mt-3.5">
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#CFC8BC]">
                      <Code2 className="h-3.5 w-3.5 text-[#C9A45C]" />
                      <span>Ad Unit Code (HTML / JS)</span>
                    </label>
                    {slot.code.trim() && (
                      <button
                        type="button"
                        onClick={() => updateSlot(slotId, { code: '' })}
                        className="text-[11px] text-[#9D968B] hover:text-rose-400 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={4}
                    value={slot.code}
                    onChange={(e) => updateSlot(slotId, { code: e.target.value })}
                    placeholder={
                      slot.network === 'adsense'
                        ? '<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-..." data-ad-slot="..." data-ad-format="auto" data-full-width-responsive="true"></ins>'
                        : '<script type="text/javascript">atOptions = { ... };</script><script type="text/javascript" src="//www.highperformanceformat.com/.../invoke.js"></script>'
                    }
                    className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3 py-2 font-mono text-xs text-[#F5F1E8] placeholder:text-[#5E5951] focus:border-[#C9A45C] focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Save / Reset Footer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E1C17] pt-5">
        <button
          type="button"
          onClick={() => setDraft(DEFAULT_AD_CONFIG)}
          className="inline-flex min-h-[42px] items-center gap-2 border border-[#2A261F] px-4 py-2 text-xs text-[#9D968B] transition-colors hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Form</span>
        </button>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] items-center gap-2 bg-[#C9A45C] px-7 py-2.5 text-xs font-semibold tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
        >
          <Check className="h-4 w-4" />
          <span>{saving ? 'Saving to Cloud...' : 'Save & Deploy Ad Codes to Cloud'}</span>
        </button>
      </div>
    </form>
  );
}

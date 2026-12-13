import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AdConfig, AdSlotConfig } from '../types';

function injectMarkupWithScripts(
  container: HTMLElement,
  markup: string,
  tagAttr: string
): HTMLElement[] {
  const inserted: HTMLElement[] = [];
  const temp = document.createElement('div');
  temp.innerHTML = markup;

  Array.from(temp.childNodes).forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (el.tagName.toLowerCase() === 'script') {
        const script = document.createElement('script');
        Array.from(el.attributes).forEach((attr) => {
          script.setAttribute(attr.name, attr.value);
        });
        script.setAttribute('data-vynoir-ad', tagAttr);
        if (el.textContent) {
          script.textContent = el.textContent;
        }
        container.appendChild(script);
        inserted.push(script);
      } else {
        const clone = el.cloneNode(true) as HTMLElement;
        clone.setAttribute('data-vynoir-ad', tagAttr);

        // Recreate any nested <script> tags so browsers execute them
        const nestedScripts = Array.from(clone.querySelectorAll('script'));
        nestedScripts.forEach((oldScript) => {
          const freshScript = document.createElement('script');
          Array.from(oldScript.attributes).forEach((attr) => {
            freshScript.setAttribute(attr.name, attr.value);
          });
          if (oldScript.textContent) {
            freshScript.textContent = oldScript.textContent;
          }
          oldScript.parentNode?.replaceChild(freshScript, oldScript);
        });

        container.appendChild(clone);
        inserted.push(clone);
      }
    }
  });

  return inserted;
}

interface GlobalAdScriptsProps {
  config: AdConfig;
}

export function GlobalAdScripts({ config }: GlobalAdScriptsProps) {
  useEffect(() => {
    const injectedNodes: HTMLElement[] = [];

    if (!config.enabled) {
      return;
    }

    // 1. Official Google AdSense Auto-Ads / Publisher Client Script & Meta Tag
    const combinedRaw = `${config.adsenseClientId || ''} ${config.headCode || ''}`;
    const pubMatch = combinedRaw.match(/(ca-pub-\d{10,20})/i);
    const shortPubMatch = combinedRaw.match(/(pub-\d{10,20})/i);
    const normalizedClient = pubMatch
      ? pubMatch[1]
      : shortPubMatch
        ? `ca-${shortPubMatch[1]}`
        : config.adsenseClientId.trim();

    if (normalizedClient) {
      const existingMeta = document.querySelector('meta[name="google-adsense-account"]');
      if (!existingMeta) {
        const meta = document.createElement('meta');
        meta.name = 'google-adsense-account';
        meta.content = normalizedClient;
        meta.setAttribute('data-vynoir-ad', 'adsense-meta');
        document.head.appendChild(meta);
        injectedNodes.push(meta);
      }

      const existingScript = document.querySelector(
        `script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]`
      );
      if (!existingScript) {
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
          normalizedClient
        )}`;
        script.crossOrigin = 'anonymous';
        script.setAttribute('data-vynoir-adsense-client', normalizedClient);
        document.head.appendChild(script);
        injectedNodes.push(script);
      }
    }

    // 2. Custom <head> Ad Scripts (skip AdSense script if already present in DOM)
    if (config.headCode.trim()) {
      const hasAdSenseAlready = Boolean(
        document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')
      );
      const cleanedHead = hasAdSenseAlready
        ? config.headCode
            .replace(
              /<script[^>]*pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^>]*>[\s\S]*?<\/script>/gi,
              ''
            )
            .trim()
        : config.headCode.trim();

      if (cleanedHead) {
        const headNodes = injectMarkupWithScripts(document.head, cleanedHead, 'global-head');
        injectedNodes.push(...headNodes);
      }
    }

    // 3. Global <body> Ad Scripts (Adsterra Popunder / Social Bar / Custom)
    if (config.bodyCode.trim()) {
      const bodyNodes = injectMarkupWithScripts(
        document.body,
        config.bodyCode.trim(),
        'global-body'
      );
      injectedNodes.push(...bodyNodes);
    }

    return () => {
      injectedNodes.forEach((node) => {
        if (node.parentNode) {
          node.parentNode.removeChild(node);
        }
      });
    };
  }, [config.enabled, config.adsenseClientId, config.headCode, config.bodyCode]);

  return null;
}

interface AdSlotProps {
  slot: AdSlotConfig;
  adsEnabled: boolean;
  showGuide: boolean;
  compact?: boolean;
}

function shouldUseIframe(slot: AdSlotConfig): boolean {
  if (slot.renderMode === 'iframe') return true;
  if (slot.renderMode === 'direct') return false;
  // Auto-detect: AdSense MUST run directly in page DOM; Adsterra atOptions banners work best isolated in iframe
  const lower = slot.code.toLowerCase();
  if (lower.includes('adsbygoogle') || lower.includes('googlesyndication')) {
    return false;
  }
  if (lower.includes('atoptions')) {
    return true;
  }
  return false;
}

function parseAdsterraHeight(code: string, fallback: number): number {
  const match = code.match(/['"]?height['"]?\s*:\s*(\d{2,4})/i);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed >= 40 && parsed <= 600) {
      return parsed;
    }
  }
  return fallback;
}

export function AdSlot({ slot, adsEnabled, showGuide, compact = false }: AdSlotProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const hasCode = Boolean(slot.code && slot.code.trim().length > 0);
  const useIframe = hasCode && shouldUseIframe(slot);
  const iframeHeight = hasCode ? parseAdsterraHeight(slot.code, compact ? 60 : 110) : 90;

  useEffect(() => {
    if (!adsEnabled || !slot.enabled || !hasCode || useIframe || dismissed) {
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';
    injectMarkupWithScripts(container, slot.code.trim(), `slot-${slot.id}`);

    // If AdSense <ins class="adsbygoogle"> was pasted without a push script, trigger push safely
    const hasAdsenseIns = Boolean(container.querySelector('ins.adsbygoogle'));
    const hasInlinePush = slot.code.toLowerCase().includes('adsbygoogle.push');
    if (hasAdsenseIns && !hasInlinePush) {
      try {
        const win = window as unknown as { adsbygoogle?: unknown[] };
        win.adsbygoogle = win.adsbygoogle || [];
        win.adsbygoogle.push({});
      } catch {
        // Ignore AdSense duplicate push errors
      }
    }

    return () => {
      container.innerHTML = '';
    };
  }, [adsEnabled, slot.enabled, slot.id, slot.code, hasCode, useIframe, dismissed]);

  if (!adsEnabled || !slot.enabled || dismissed) {
    return null;
  }

  // If no ad code yet and admin Slot Guide preview is OFF, stay completely invisible
  if (!hasCode && !showGuide) {
    return null;
  }

  const iframeDoc = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: transparent;
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100%;
        overflow: hidden;
      }
    </style>
  </head>
  <body>${slot.code}</body>
</html>`;

  if (compact) {
    return (
      <div
        role="complementary"
        aria-label="Advertisement"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-[#24211B] bg-[#08080A]/95 px-3 py-1.5 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center">
            {!hasCode ? (
              <div className="flex h-[50px] w-full max-w-[728px] items-center justify-center border border-dashed border-[#C9A45C]/40 bg-[#0D0D10] px-4 text-center text-xs text-[#9D968B]">
                <span>
                  Ad Slot Guide · {slot.label} ({slot.recommendedSize})
                </span>
              </div>
            ) : useIframe ? (
              <iframe
                title={slot.label}
                srcDoc={iframeDoc}
                sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
                style={{ height: `${Math.min(iframeHeight + 8, 96)}px` }}
                className="w-full max-w-[728px] border-0 bg-transparent"
              />
            ) : (
              <div
                ref={containerRef}
                className="flex min-h-[50px] max-h-[96px] w-full items-center justify-center overflow-hidden"
              />
            )}
          </div>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Close advertisement banner"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[#24211B] text-[#9D968B] transition-colors hover:border-[#C9A45C] hover:text-[#F5F1E8] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <aside
      aria-label="Advertisement"
      className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="border border-[#1B1915] bg-[#0A0A0D] px-4 py-4">
        <div className="mb-2.5 flex items-center justify-between text-[11px] tracking-[0.18em] text-[#7D776D]">
          <span>Advertisement</span>
          <span className="capitalize">{slot.network}</span>
        </div>

        {!hasCode ? (
          <div className="flex min-h-[92px] flex-col items-center justify-center border border-dashed border-[#C9A45C]/40 bg-[#0E0E12] px-4 py-5 text-center">
            <p className="text-xs font-medium text-[#E2C587]">{slot.label}</p>
            <p className="mt-1 text-[11px] text-[#9D968B]">
              Paste Google AdSense, Adsterra, or custom HTML/JS ad code in Admin → Ads &amp;
              Monetization ({slot.recommendedSize})
            </p>
          </div>
        ) : useIframe ? (
          <div className="flex w-full justify-center overflow-hidden">
            <iframe
              title={slot.label}
              srcDoc={iframeDoc}
              sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
              style={{ height: `${iframeHeight + 12}px` }}
              className="w-full max-w-[970px] border-0 bg-transparent"
            />
          </div>
        ) : (
          <div
            ref={containerRef}
            className="flex min-h-[90px] w-full items-center justify-center overflow-x-auto"
          />
        )}
      </div>
    </aside>
  );
}

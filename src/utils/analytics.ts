type ClientEventType =
  | 'visit'
  | 'page_view'
  | 'product_click'
  | 'add_to_cart'
  | 'whatsapp_click'
  | 'checkout_click'
  | 'category_click';

function detectDevice(): 'mobile' | 'desktop' | 'tablet' {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function detectTrafficSource(): string {
  if (typeof window === 'undefined') return 'Direct';
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = params.get('utm_source')?.trim();
    if (utm) return utm.slice(0, 40);

    const ref = document.referrer;
    if (!ref) return 'Direct';
    const host = new URL(ref).hostname.toLowerCase();
    if (!host || host === window.location.hostname.toLowerCase()) return 'Direct';
    if (host.includes('instagram')) return 'Instagram';
    if (host.includes('facebook') || host.includes('fb.com') || host.includes('m.facebook')) {
      return 'Facebook';
    }
    if (host.includes('whatsapp') || host.includes('wa.me')) return 'WhatsApp';
    if (host.includes('tiktok')) return 'TikTok';
    if (host.includes('google')) return 'Google';
    if (host.includes('youtube') || host.includes('youtu.be')) return 'YouTube';
    return host.replace(/^www\./, '').slice(0, 40);
  } catch {
    return 'Direct';
  }
}

export function trackAnalyticsEvent(
  type: ClientEventType,
  options?: {
    label?: string;
    productId?: string;
    productName?: string;
  }
): void {
  if (typeof window === 'undefined') return;
  try {
    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        type,
        label: options?.label || type,
        productId: options?.productId || '',
        productName: options?.productName || '',
        device: detectDevice(),
        source: detectTrafficSource(),
      }),
    }).catch(() => undefined);
  } catch {
    // Analytics must never interrupt storefront UX
  }
}

export function trackStorefrontVisitOnce(): void {
  if (typeof window === 'undefined') return;
  try {
    const visitKey = 'vynoir_visit_recorded_v1';
    const alreadyVisited = window.sessionStorage.getItem(visitKey) === '1';
    if (!alreadyVisited) {
      window.sessionStorage.setItem(visitKey, '1');
      trackAnalyticsEvent('visit', { label: window.location.pathname || '/' });
    } else {
      trackAnalyticsEvent('page_view', { label: window.location.pathname || '/' });
    }
  } catch {
    trackAnalyticsEvent('visit', { label: '/' });
  }
}

export async function recordCustomerOrder(
  order: {
    orderRef: string;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    paymentMethod: 'cod' | 'bank';
    itemsSummary: string;
    itemCount: number;
    totalPKR: number;
  },
  customerToken?: string | null
): Promise<{
  ok: boolean;
  orderId?: string;
  order?: {
    id: string;
    orderRef: string;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    paymentMethod: 'cod' | 'bank';
    itemsSummary: string;
    itemCount: number;
    totalPKR: number;
    createdAt: string;
  };
  error?: string;
}> {
  if (typeof window === 'undefined') return { ok: false, error: 'Unavailable' };
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (customerToken) {
      headers.Authorization = `Bearer ${customerToken}`;
    }
    const res = await fetch('/api/orders', {
      method: 'POST',
      credentials: 'include',
      headers,
      keepalive: true,
      body: JSON.stringify(order),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      orderId?: string;
      order?: {
        id: string;
        orderRef: string;
        customerName: string;
        customerPhone: string;
        customerAddress: string;
        paymentMethod: 'cod' | 'bank';
        itemsSummary: string;
        itemCount: number;
        totalPKR: number;
        createdAt: string;
      };
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || 'Could not confirm order.' };
    }
    return { ok: true, orderId: data.orderId, order: data.order };
  } catch {
    return { ok: false, error: 'Network error while confirming order.' };
  }
}

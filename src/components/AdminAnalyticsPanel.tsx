import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  MousePointerClick,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react';
import { formatPKR } from '../data/defaults';
import { AdminAnalyticsPayload } from '../types';

interface AdminAnalyticsPanelProps {
  data: AdminAnalyticsPayload | null;
  loading: boolean;
  canManageDestructive?: boolean;
  onRefresh: () => Promise<void> | void;
  onDeleteOrder: (orderId: string) => Promise<void> | void;
  onResetAnalytics: () => Promise<void> | void;
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatEventLabel(type: string): string {
  switch (type) {
    case 'visit':
      return 'New Visit';
    case 'page_view':
      return 'Page View';
    case 'product_click':
      return 'Product Click';
    case 'add_to_cart':
      return 'Add to Bag';
    case 'whatsapp_click':
      return 'WhatsApp Click';
    case 'checkout_click':
      return 'Order Checkout';
    case 'category_click':
      return 'Category Filter';
    default:
      return type;
  }
}

export function AdminAnalyticsPanel({
  data,
  loading,
  canManageDestructive = true,
  onRefresh,
  onDeleteOrder,
  onResetAnalytics,
}: AdminAnalyticsPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const analytics = data?.analytics;
  const orders = data?.customerOrders || [];

  const dailyList = useMemo(() => {
    if (!analytics?.dailyStats) return [];
    return Object.values(analytics.dailyStats)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 7);
  }, [analytics]);

  const todayStat = dailyList[0];

  const topProducts = useMemo(() => {
    if (!analytics?.topProducts) return [];
    return Object.values(analytics.topProducts)
      .sort((a, b) => b.clicks + b.addToCart * 2 - (a.clicks + a.addToCart * 2))
      .slice(0, 8);
  }, [analytics]);

  const topSources = useMemo(() => {
    if (!analytics?.sourceCounts) return [];
    return Object.entries(analytics.sourceCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [analytics]);

  const totalOrderValue = useMemo(
    () => orders.reduce((sum, o) => sum + (o.totalPKR || 0), 0),
    [orders]
  );

  const maxDailyTraffic = useMemo(() => {
    return dailyList.reduce((max, day) => Math.max(max, day.visits + day.clicks), 1);
  }, [dailyList]);

  const handleExportOrdersCsv = () => {
    if (orders.length === 0) return;
    const headers = [
      'Order Ref',
      'Date',
      'Customer Name',
      'Phone',
      'Address',
      'Payment Method',
      'Items',
      'Quantity',
      'Total PKR',
    ];
    const rows = orders.map((o) =>
      [
        o.orderRef,
        new Date(o.createdAt).toLocaleString(),
        o.customerName,
        o.customerPhone,
        o.customerAddress,
        o.paymentMethod === 'bank' ? 'UBL Bank Transfer' : 'Cash on Delivery',
        o.itemsSummary,
        o.itemCount,
        o.totalPKR,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vynoir-customer-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalDevices =
    (analytics?.deviceCounts.mobile || 0) +
    (analytics?.deviceCounts.desktop || 0) +
    (analytics?.deviceCounts.tablet || 0);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-[#1E1C17] bg-[#0D0D10] p-5">
        <div>
          <div className="flex items-center gap-2 text-xs tracking-[0.16em] text-[#C9A45C]">
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Live Customer Traffic, Clicks &amp; Saved Orders</span>
          </div>
          <h3 className="mt-1 font-serif text-2xl font-medium text-[#F5F1E8]">
            Customer Analytics &amp; Order Vault
          </h3>
          <p className="mt-1 text-xs text-[#9D968B]">
            Private to Main Admin only. Tracks real visits, perfume clicks, bag additions,
            WhatsApp clicks, and customer order submissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={loading}
            className="inline-flex min-h-[38px] items-center gap-2 border border-[#2C2820] bg-[#0A0A0D] px-3.5 py-2 text-xs font-medium text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Live Data</span>
          </button>

          {canManageDestructive &&
            (!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[38px] items-center gap-2 border border-[#2C2820] px-3.5 py-2 text-xs font-medium text-[#9D968B] transition-colors hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Counters</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs">
                <span className="text-rose-200">Reset visit/click counts?</span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    void onResetAnalytics();
                  }}
                  className="bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-[#CFC8BC] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ))}
        </div>
      </div>

      {/* Persistence Mode Banner */}
      {data?.storageMode === 'ephemeral_vercel' ? (
        <div className="flex items-start gap-3 border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold text-amber-300">
              Connect Vercel Blob Storage for Permanent Photos, Keys &amp; Data
            </p>
            <p className="mt-1 text-amber-100/90">
              Your site is currently using Vercel’s temporary serverless storage, which resets on
              cold starts. To keep your <strong>Product Photos</strong>, <strong>Admin Key</strong>,{' '}
              <strong>Sub-Admins</strong>, <strong>prices</strong>, and <strong>orders</strong>{' '}
              saved permanently, open{' '}
              <strong>Vercel Dashboard → Storage → Create Database → Blob</strong>, connect it to
              this project (sets <code>BLOB_READ_WRITE_TOKEN</code> automatically), and click{' '}
              <strong>Redeploy</strong>.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              {data?.storageMode === 'blob'
                ? 'Permanent Cloud Storage Active (Vercel Blob Storage) — Product photos, encrypted Admin Key, Sub-Admins, prices & orders persist permanently across all devices.'
                : data?.storageMode === 'redis'
                  ? 'Permanent Cloud Database Active (Upstash Redis) — Admin Key, Sub-Admins, prices & customer analytics persist across all devices and deployments.'
                  : 'Persistent Server Storage Active — Admin Key, Sub-Admins, prices & customer analytics are saved on the server.'}
            </span>
          </div>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-[#1E1C17] bg-[#0D0D10] p-5">
          <div className="flex items-center justify-between text-xs text-[#9D968B]">
            <span>Total Store Visits</span>
            <Users className="h-4 w-4 text-[#C9A45C]" />
          </div>
          <p className="mt-3 font-serif text-4xl font-medium text-[#F5F1E8] tabular-nums">
            {(analytics?.totalVisits || 0).toLocaleString()}
          </p>
          <p className="mt-1.5 text-xs text-[#9D968B] tabular-nums">
            Today: <span className="text-[#E2C587]">{todayStat?.visits || 0}</span> · Page Views:{' '}
            {(analytics?.totalPageViews || 0).toLocaleString()}
          </p>
        </div>

        <div className="border border-[#1E1C17] bg-[#0D0D10] p-5">
          <div className="flex items-center justify-between text-xs text-[#9D968B]">
            <span>Total Customer Clicks</span>
            <MousePointerClick className="h-4 w-4 text-[#C9A45C]" />
          </div>
          <p className="mt-3 font-serif text-4xl font-medium text-[#F5F1E8] tabular-nums">
            {(analytics?.totalClicks || 0).toLocaleString()}
          </p>
          <p className="mt-1.5 text-xs text-[#9D968B] tabular-nums">
            Product: <span className="text-[#E2C587]">{analytics?.productClicks || 0}</span> · Add
            to Bag: <span className="text-[#E2C587]">{analytics?.addToCartClicks || 0}</span>
          </p>
        </div>

        <div className="border border-[#1E1C17] bg-[#0D0D10] p-5">
          <div className="flex items-center justify-between text-xs text-[#9D968B]">
            <span>WhatsApp Clicks</span>
            <Smartphone className="h-4 w-4 text-[#25D366]" />
          </div>
          <p className="mt-3 font-serif text-4xl font-medium text-[#F5F1E8] tabular-nums">
            {(analytics?.whatsappClicks || 0).toLocaleString()}
          </p>
          <p className="mt-1.5 text-xs text-[#9D968B] tabular-nums">
            Today: <span className="text-[#25D366]">{todayStat?.whatsapp || 0}</span> · Checkouts:{' '}
            {analytics?.checkoutClicks || 0}
          </p>
        </div>

        <div className="border border-[#1E1C17] bg-[#0D0D10] p-5">
          <div className="flex items-center justify-between text-xs text-[#9D968B]">
            <span>Saved Customer Orders</span>
            <ShoppingBag className="h-4 w-4 text-[#C9A45C]" />
          </div>
          <p className="mt-3 font-serif text-4xl font-medium text-[#E2C587] tabular-nums">
            {orders.length.toLocaleString()}
          </p>
          <p className="mt-1.5 text-xs text-[#9D968B] tabular-nums">
            Combined Value: <span className="text-[#F5F1E8]">{formatPKR(totalOrderValue)}</span>
          </p>
        </div>
      </div>

      {/* Daily Visits & Clicks (Last 7 Days) */}
      <div className="border border-[#1E1C17] bg-[#0D0D10] p-5">
        <h4 className="font-serif text-xl font-medium text-[#F5F1E8]">
          Daily Visits &amp; Clicks (Last 7 Days · PKT)
        </h4>
        {dailyList.length === 0 ? (
          <p className="mt-4 text-xs text-[#9D968B]">
            No visits recorded yet. As customers open vynoir.store and click perfumes, daily stats
            will appear here automatically.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {dailyList.map((day) => {
              const combined = day.visits + day.clicks;
              const widthPct = Math.max(4, Math.round((combined / maxDailyTraffic) * 100));
              return (
                <div
                  key={day.date}
                  className="grid grid-cols-1 gap-2 border border-[#1B1915] bg-[#09090C] p-3 sm:grid-cols-12 sm:items-center"
                >
                  <div className="font-mono text-xs text-[#E2C587] sm:col-span-2">{day.date}</div>
                  <div className="sm:col-span-5">
                    <div className="h-2 w-full bg-[#191714]">
                      <div
                        className="h-full bg-[#C9A45C] transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-4 text-xs text-[#CFC8BC] tabular-nums sm:col-span-5">
                    <span>
                      Visits: <strong className="text-[#F5F1E8]">{day.visits}</strong>
                    </span>
                    <span>
                      Clicks: <strong className="text-[#E2C587]">{day.clicks}</strong>
                    </span>
                    <span>
                      WA: <strong className="text-[#25D366]">{day.whatsapp}</strong>
                    </span>
                    <span>
                      Orders: <strong className="text-[#F5F1E8]">{day.orders}</strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Two-Column Breakdown: Top Perfumes + Devices & Traffic Sources */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Clicked Perfumes */}
        <div className="border border-[#1E1C17] bg-[#0D0D10] p-5">
          <h4 className="font-serif text-xl font-medium text-[#F5F1E8]">
            Most Clicked Perfumes
          </h4>
          {topProducts.length === 0 ? (
            <p className="mt-3 text-xs text-[#9D968B]">
              Product clicks and Add-to-Bag counts will appear here once visitors browse your
              collection.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#1A1814]">
              {topProducts.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <span className="truncate font-medium text-[#F5F1E8]">{item.productName}</span>
                  <div className="flex items-center gap-4 shrink-0 tabular-nums text-[#9D968B]">
                    <span>
                      Views: <strong className="text-[#E2C587]">{item.clicks}</strong>
                    </span>
                    <span>
                      Bag: <strong className="text-[#F5F1E8]">{item.addToCart}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Devices & Traffic Sources */}
        <div className="border border-[#1E1C17] bg-[#0D0D10] p-5 space-y-5">
          <div>
            <h4 className="font-serif text-xl font-medium text-[#F5F1E8]">
              Visitor Devices
            </h4>
            <div className="mt-3 grid grid-cols-3 gap-3 text-center">
              {(
                [
                  ['Mobile', analytics?.deviceCounts.mobile || 0],
                  ['Desktop', analytics?.deviceCounts.desktop || 0],
                  ['Tablet', analytics?.deviceCounts.tablet || 0],
                ] as const
              ).map(([label, count]) => {
                const pct = totalDevices > 0 ? Math.round((count / totalDevices) * 100) : 0;
                return (
                  <div key={label} className="border border-[#1D1B17] bg-[#09090C] p-3">
                    <p className="text-[11px] text-[#9D968B]">{label}</p>
                    <p className="mt-1 font-serif text-2xl text-[#F5F1E8] tabular-nums">{count}</p>
                    <p className="text-[11px] text-[#C9A45C] tabular-nums">{pct}%</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#1A1814] pt-4">
            <h4 className="font-serif text-lg font-medium text-[#F5F1E8]">Traffic Sources</h4>
            {topSources.length === 0 ? (
              <p className="mt-2 text-xs text-[#9D968B]">No traffic source data yet.</p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {topSources.map(([src, count]) => (
                  <div
                    key={src}
                    className="flex items-center justify-between text-xs text-[#CFC8BC]"
                  >
                    <span>{src}</span>
                    <span className="font-medium text-[#E2C587] tabular-nums">{count} visits</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saved Customer Orders Vault */}
      <div className="border border-[#1E1C17] bg-[#0D0D10] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1A1814] pb-4">
          <div>
            <h4 className="font-serif text-xl font-medium text-[#F5F1E8]">
              Saved Customer Orders &amp; Inquiries ({orders.length})
            </h4>
            <p className="mt-0.5 text-xs text-[#9D968B]">
              Automatically saved whenever a customer initiates WhatsApp or Bag Checkout.
            </p>
          </div>

          {orders.length > 0 && (
            <button
              type="button"
              onClick={handleExportOrdersCsv}
              className="inline-flex min-h-[36px] items-center gap-2 border border-[#C9A45C]/60 px-3.5 py-1.5 text-xs font-medium text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Orders CSV</span>
            </button>
          )}
        </div>

        {orders.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#9D968B]">
            No customer orders logged yet. When a visitor clicks Order on WhatsApp, their details
            will be saved securely here.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col gap-3 border border-[#1E1C17] bg-[#09090C] p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono font-semibold text-[#E2C587]">{order.orderRef}</span>
                    <span className="text-[#F5F1E8] font-medium">{order.customerName}</span>
                    <span className="text-[#9D968B] tabular-nums">{order.customerPhone}</span>
                    <span className="border border-[#2A261F] px-2 py-0.5 text-[10px] tracking-wider text-[#CFC8BC]">
                      {order.paymentMethod === 'bank' ? 'UBL Bank Transfer' : 'Cash on Delivery'}
                    </span>
                  </div>
                  <p className="text-[#D8D2C7]">{order.itemsSummary}</p>
                  <p className="text-[#9D968B]">
                    Address: {order.customerAddress} ·{' '}
                    <span className="tabular-nums">
                      {new Date(order.createdAt).toLocaleString()}
                    </span>
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                  <span className="font-serif text-lg font-medium text-[#E2C587] tabular-nums">
                    {formatPKR(order.totalPKR)}
                  </span>
                  {canManageDestructive && (
                    <button
                      type="button"
                      onClick={() => void onDeleteOrder(order.id)}
                      aria-label={`Remove order ${order.orderRef}`}
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#26231D] text-[#9D968B] transition-colors hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Activity Log */}
      <div className="border border-[#1E1C17] bg-[#0D0D10] p-5">
        <h4 className="font-serif text-lg font-medium text-[#F5F1E8]">Recent Visitor Activity</h4>
        {(analytics?.recentEvents || []).length === 0 ? (
          <p className="mt-3 text-xs text-[#9D968B]">No recent activity recorded yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-[#1A1814]">
            {(analytics?.recentEvents || []).slice(0, 15).map((evt) => (
              <div
                key={evt.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="border border-[#2A261F] bg-[#0A0A0D] px-2 py-0.5 text-[10px] tracking-wider text-[#E2C587] shrink-0">
                    {formatEventLabel(evt.type)}
                  </span>
                  <span className="truncate text-[#F5F1E8]">{evt.label}</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[#9D968B] tabular-nums shrink-0">
                  <span>{evt.device}</span>
                  <span>{evt.source}</span>
                  <span>{new Date(evt.timestamp).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

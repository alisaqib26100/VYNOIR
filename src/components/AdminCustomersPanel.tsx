import { useMemo, useState } from 'react';
import {
  Download,
  Mail,
  MapPin,
  MessageSquare,
  Monitor,
  Phone,
  RefreshCw,
  Search,
  ShoppingBag,
  Smartphone,
  Tablet,
  Trash2,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { formatPKR } from '../data/defaults';
import { AdminCustomerRecord, AdminCustomersPayload } from '../types';

interface AdminCustomersPanelProps {
  data: AdminCustomersPayload | null;
  loading: boolean;
  onRefresh: () => Promise<void> | void;
  onDeleteCustomer: (customerId: string) => Promise<void> | void;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function csvCell(val: string | number): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export function AdminCustomersPanel({
  data,
  loading,
  onRefresh,
  onDeleteCustomer,
}: AdminCustomersPanelProps) {
  const [query, setQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<'all' | 'google' | 'email'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const customers = data?.customers || [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((c) => {
      if (providerFilter !== 'all' && c.provider !== providerFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q)
      );
    });
  }, [customers, query, providerFilter]);

  const handleExportCsv = () => {
    if (customers.length === 0) return;
    const headers = [
      'Name',
      'Email',
      'Phone',
      'Address',
      'Login Method',
      'Login Count',
      'Orders',
      'Total Spent (PKR)',
      'Messages',
      'Device',
      'Joined At',
      'Last Login At',
    ];
    const rows = customers.map((c: AdminCustomerRecord) => [
      csvCell(c.name),
      csvCell(c.email),
      csvCell(c.phone || ''),
      csvCell(c.address || ''),
      csvCell(c.provider === 'google' ? 'Google' : 'Email'),
      csvCell(c.loginCount),
      csvCell(c.orderCount),
      csvCell(c.totalSpentPKR),
      csvCell(c.messageCount),
      csvCell(c.lastDevice),
      csvCell(c.createdAt),
      csvCell(c.lastLoginAt),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vynoir-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderDeviceIcon = (device: AdminCustomerRecord['lastDevice']) => {
    if (device === 'mobile') return <Smartphone className="h-3.5 w-3.5 text-[#C9A45C]" />;
    if (device === 'tablet') return <Tablet className="h-3.5 w-3.5 text-[#C9A45C]" />;
    return <Monitor className="h-3.5 w-3.5 text-[#C9A45C]" />;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-[#24211B] bg-[#0F0F13] p-4 sm:p-5">
        <div>
          <h3 className="font-serif text-2xl font-medium text-[#F5F1E8]">
            Registered &amp; Logged-In Customers
          </h3>
          <p className="mt-1 text-xs text-[#9D968B]">
            Every customer who signs up or logs in via Google or Email is automatically saved here
            with their contact details, login activity, and order history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={customers.length === 0}
            className="inline-flex min-h-[40px] items-center gap-2 border border-[#C9A45C]/60 bg-[#C9A45C]/10 px-4 py-2 text-xs font-medium text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={loading}
            className="inline-flex min-h-[40px] items-center gap-2 border border-[#2C2820] bg-[#09090B] px-4 py-2 text-xs font-medium text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="border border-[#1E1C17] bg-[#0D0D10] p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#8F887D]">Total Customers</p>
          <p className="mt-2 font-serif text-3xl font-medium text-[#F5F1E8] tabular-nums">
            {data?.totalCustomers ?? 0}
          </p>
        </div>
        <div className="border border-[#1E1C17] bg-[#0D0D10] p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#8F887D]">Total Logins</p>
          <p className="mt-2 font-serif text-3xl font-medium text-[#E2C587] tabular-nums">
            {data?.totalLogins ?? 0}
          </p>
        </div>
        <div className="border border-[#1E1C17] bg-[#0D0D10] p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#8F887D]">Google Logins</p>
          <p className="mt-2 font-serif text-3xl font-medium text-[#F5F1E8] tabular-nums">
            {data?.googleCount ?? 0}
          </p>
        </div>
        <div className="border border-[#1E1C17] bg-[#0D0D10] p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#8F887D]">Email Accounts</p>
          <p className="mt-2 font-serif text-3xl font-medium text-[#F5F1E8] tabular-nums">
            {data?.emailCount ?? 0}
          </p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          {(['all', 'google', 'email'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setProviderFilter(mode)}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer ${
                providerFilter === mode
                  ? 'bg-[#C9A45C] text-[#060607]'
                  : 'border border-[#24211B] bg-[#0B0B0E] text-[#9D968B] hover:text-[#F5F1E8]'
              }`}
            >
              {mode === 'all' ? 'All' : mode === 'google' ? 'Google' : 'Email'}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7D776D]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, phone, city..."
            className="min-h-[40px] w-full border border-[#24211B] bg-[#0B0B0E] py-2 pr-9 pl-10 text-xs text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Customer Directory List */}
      <div className="border border-[#1E1C17] bg-[#0D0D10]">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <UserCheck className="mx-auto h-8 w-8 text-[#C9A45C]/70" />
            <h4 className="mt-4 font-serif text-xl text-[#F5F1E8]">
              {customers.length === 0 ? 'No customer logins yet' : 'No matching customers'}
            </h4>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#9D968B]">
              {customers.length === 0
                ? 'As soon as customers sign up or sign in from the Profile tab using Google or Email, their complete profile and activity will be saved here.'
                : 'Try adjusting your search term or login method filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#1A1814]">
            {filtered.map((customer) => (
              <div
                key={customer.id}
                className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between"
              >
                {/* Identity + Contact Info */}
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-[#2A251D] bg-[#131318] text-[#C9A45C]">
                    {customer.photoUrl ? (
                      <img
                        src={customer.photoUrl}
                        alt={customer.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <User className="h-5 w-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-serif text-lg font-medium text-[#F5F1E8]">
                        {customer.name}
                      </h4>
                      <span
                        className={`border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                          customer.provider === 'google'
                            ? 'border-[#C9A45C]/45 bg-[#C9A45C]/10 text-[#E2C587]'
                            : 'border-[#2D2A24] bg-[#141418] text-[#CFC8BC]'
                        }`}
                      >
                        {customer.provider === 'google' ? 'Google Account' : 'Email Account'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#CFC8BC]">
                      <span className="inline-flex items-center gap-1.5 break-all">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-[#C9A45C]" />
                        {customer.email}
                      </span>
                      {customer.phone && (
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[#C9A45C]" />
                          {customer.phone}
                        </span>
                      )}
                    </div>

                    {customer.address && (
                      <p className="flex items-start gap-1.5 text-xs text-[#9D968B]">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9A45C]" />
                        <span>{customer.address}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-[#8F887D] tabular-nums">
                      <span>Joined: {formatDateTime(customer.createdAt)}</span>
                      <span>Last Login: {formatDateTime(customer.lastLoginAt)}</span>
                      <span className="inline-flex items-center gap-1 capitalize">
                        {renderDeviceIcon(customer.lastDevice)}
                        {customer.lastDevice}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Activity Counters & Delete */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1A1814] pt-3 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0 shrink-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="border border-[#24211B] bg-[#09090B] px-2.5 py-1 text-[#CFC8BC]">
                      Logins: <strong className="text-[#E2C587]">{customer.loginCount}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 border border-[#24211B] bg-[#09090B] px-2.5 py-1 text-[#CFC8BC]">
                      <ShoppingBag className="h-3 w-3 text-[#C9A45C]" />
                      <span>
                        {customer.orderCount} ({formatPKR(customer.totalSpentPKR)})
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 border border-[#24211B] bg-[#09090B] px-2.5 py-1 text-[#CFC8BC]">
                      <MessageSquare className="h-3 w-3 text-[#C9A45C]" />
                      <span>{customer.messageCount}</span>
                    </span>
                  </div>

                  {confirmDeleteId === customer.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteCustomer(customer.id);
                          setConfirmDeleteId(null);
                        }}
                        className="border border-rose-500/60 bg-rose-950/50 px-3 py-1 text-xs font-medium text-rose-200 hover:bg-rose-900/60 cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="border border-[#2A261F] px-2.5 py-1 text-xs text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(customer.id)}
                      className="inline-flex items-center gap-1.5 border border-[#26231D] px-3 py-1.5 text-xs text-[#8F887D] transition-colors hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

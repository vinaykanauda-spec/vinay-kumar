import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Megaphone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { Announcement, Language, PlanConfig, PlanTier, SupportTicket, UserProfile } from '../types';
import { apiRequest, formatDateTime, formatINR } from '../utils/api';

interface AdminOverview {
  stats: {
    totalUsers: number;
    activeUsers: number;
    totalProducts: number;
    totalSalesCount: number;
    totalSalesVolume: number;
    openTickets: number;
    planDistribution: Record<PlanTier, number>;
  };
  users: UserProfile[];
  plans: PlanConfig[];
  announcements: Announcement[];
  tickets: SupportTicket[];
  serviceHealth: {
    api: string;
    database: string;
    uptimeSeconds: number;
    timestamp: string;
  };
}

export function AdminPanel({
  language,
  onBack,
}: {
  language: Language;
  onBack: () => void;
}) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [needsClaim, setNeedsClaim] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [overview, setOverview] = useState<AdminOverview | null>(null);

  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const checkBootstrap = async () => {
    try {
      const status = await apiRequest<{ needsFirstRunClaim: boolean }>('/api/admin/bootstrap-status');
      setNeedsClaim(status.needsFirstRunClaim);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    checkBootstrap();
  }, []);

  const loadOverview = async (token: string) => {
    const data = await apiRequest<AdminOverview>('/api/admin/overview', { token });
    setOverview(data);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint = needsClaim ? '/api/admin/claim' : '/api/admin/login';
      const res = await apiRequest<{ token: string }>(endpoint, {
        method: 'POST',
        body: { passcode },
      });
      setAdminToken(res.token);
      setNeedsClaim(false);
      setPasscode('');
      await loadOverview(res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleUserUpdate = async (userId: string, patch: { status?: 'active' | 'suspended'; plan?: PlanTier }) => {
    if (!adminToken) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/users/${userId}`, { method: 'PATCH', token: adminToken, body: patch });
      await loadOverview(adminToken);
      setToast('User updated.');
      setTimeout(() => setToast(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user');
    } finally {
      setBusy(false);
    }
  };

  const handlePlanPrice = async (tier: PlanTier, priceMonthly: number) => {
    if (!adminToken) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/plans/${tier}`, {
        method: 'PATCH',
        token: adminToken,
        body: { priceMonthly },
      });
      await loadOverview(adminToken);
      setToast(`${tier} pricing updated.`);
      setTimeout(() => setToast(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update plan');
    } finally {
      setBusy(false);
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setBusy(true);
    try {
      await apiRequest('/api/admin/announcements', {
        method: 'POST',
        token: adminToken,
        body: { title: annTitle, message: annMsg },
      });
      setAnnTitle('');
      setAnnMsg('');
      await loadOverview(adminToken);
      setToast('Announcement broadcast to all shops.');
      setTimeout(() => setToast(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to broadcast');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveTicket = async (ticketId: string) => {
    if (!adminToken) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/support/${ticketId}`, {
        method: 'PATCH',
        token: adminToken,
        body: { status: 'resolved', adminReply: replyMap[ticketId] || 'Resolved by Business Mitra Support.' },
      });
      await loadOverview(adminToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ticket');
    } finally {
      setBusy(false);
    }
  };

  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#F6F8F9] flex flex-col items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-5">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-2 text-xs font-semibold text-slate-600 hover:text-[#183153] flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{language === 'hi' ? 'वापस जाएँ' : 'Back to App'}</span>
          </button>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#183153] text-white flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#183153]">
                {needsClaim ? 'First-Run Admin Setup' : 'Administrator Login'}
              </h1>
              <p className="text-xs text-slate-500">
                {needsClaim
                  ? 'Set your secure administrator passcode (min 8 chars) to claim admin console access.'
                  : 'Server-side role-based authorization required.'}
              </p>
            </div>
          </div>

          {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {needsClaim ? 'Create Admin Passcode' : 'Admin Passcode'}
              </label>
              <input
                type="password"
                required
                minLength={needsClaim ? 8 : 1}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="••••••••"
                className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#168B68]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl bg-[#183153] hover:bg-[#10233E] text-white text-sm font-semibold"
            >
              {needsClaim ? 'Claim & Open Admin Console' : 'Unlock Admin Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8F9]">
      <header className="bg-[#183153] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#5CD6B0]" />
            <span className="font-display font-bold text-lg">Business Mitra Admin Console</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAdminToken(null);
                onBack();
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold"
            >
              Exit Admin
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {toast && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#168B68]" />
            <span>{toast}</span>
          </div>
        )}
        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}

        {overview && (
          <>
            {/* Usage Statistics & Service Status */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
              {[
                { label: 'Total Shops', val: String(overview.stats.totalUsers) },
                { label: 'Active Shops', val: String(overview.stats.activeUsers) },
                { label: 'Total Products', val: String(overview.stats.totalProducts) },
                { label: 'Sales Volume', val: formatINR(overview.stats.totalSalesVolume) },
                { label: 'Service Status', val: overview.serviceHealth.api },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-xs text-slate-500">{stat.label}</p>
                  <p className="text-xl font-bold text-[#183153] font-mono tabular-nums mt-1">{stat.val}</p>
                </div>
              ))}
            </div>

            {/* Registered Users & Plan Management */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#183153]" />
                <h2 className="text-base font-bold text-[#183153]">Registered Shop Accounts</h2>
              </div>

              {overview.users.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No registered shopkeepers yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2 pr-3">Shop / Owner</th>
                        <th className="py-2 pr-3">Mobile</th>
                        <th className="py-2 pr-3">Plan</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {overview.users.map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-[#183153]">{u.shopName}</p>
                            <p className="text-xs text-slate-500">{u.ownerName} · {u.businessCategory}</p>
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-xs">{u.mobile}</td>
                          <td className="py-2.5 pr-3">
                            <select
                              value={u.plan}
                              onChange={(e) => handleUserUpdate(u.id, { plan: e.target.value as PlanTier })}
                              className="h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                            >
                              <option value="FREE">FREE</option>
                              <option value="PRO">PRO</option>
                              <option value="PREMIUM">PREMIUM</option>
                            </select>
                          </td>
                          <td className="py-2.5 pr-3 text-xs font-semibold">
                            <span className={u.status === 'active' ? 'text-[#168B68]' : 'text-red-600'}>
                              {u.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                handleUserUpdate(u.id, { status: u.status === 'active' ? 'suspended' : 'active' })
                              }
                              className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                            >
                              {u.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Manage Plans & Send Announcements */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="text-base font-bold text-[#183153]">Manage Subscription Pricing</h2>
                <div className="space-y-3">
                  {overview.plans.map((p) => (
                    <div key={p.tier} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div>
                        <p className="text-sm font-bold text-[#183153]">{p.nameEn}</p>
                        <p className="text-xs text-slate-500">Users: {overview.stats.planDistribution[p.tier]}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500">₹</span>
                        <input
                          type="number"
                          defaultValue={p.priceMonthly}
                          onBlur={(e) => {
                            const next = Number(e.target.value);
                            if (next !== p.priceMonthly && next >= 0) handlePlanPrice(p.tier, next);
                          }}
                          className="w-24 h-10 px-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums bg-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-[#168B68]" />
                  <h2 className="text-base font-bold text-[#183153]">Send Global Announcement</h2>
                </div>
                <form onSubmit={handleSendAnnouncement} className="space-y-3">
                  <input
                    type="text"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Announcement title"
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                  <textarea
                    required
                    rows={2}
                    value={annMsg}
                    onChange={(e) => setAnnMsg(e.target.value)}
                    placeholder="Message for all Business Mitra shopkeepers..."
                    className="w-full p-3 rounded-xl border border-slate-300 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[44px] px-4 rounded-xl bg-[#168B68] text-white text-sm font-semibold"
                  >
                    Broadcast Announcement
                  </button>
                </form>
              </section>
            </div>

            {/* Support Requests & Service Health */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="text-base font-bold text-[#183153]">
                  Support Requests ({overview.stats.openTickets} open)
                </h2>
                {overview.tickets.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">No support requests yet.</p>
                ) : (
                  <div className="space-y-3">
                    {overview.tickets.map((tkt) => (
                      <div key={tkt.id} className="p-3.5 rounded-xl border border-slate-200 space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="font-bold text-[#183153]">{tkt.shopName} ({tkt.mobile})</span>
                          <span className={tkt.status === 'open' ? 'text-amber-700 font-semibold' : 'text-[#168B68] font-semibold'}>
                            {tkt.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-sm font-semibold">{tkt.subject}</p>
                        <p className="text-xs text-slate-600">{tkt.message}</p>
                        {tkt.status === 'open' ? (
                          <div className="flex gap-2 pt-1">
                            <input
                              type="text"
                              value={replyMap[tkt.id] ?? ''}
                              onChange={(e) => setReplyMap((prev) => ({ ...prev, [tkt.id]: e.target.value }))}
                              placeholder="Reply to shopkeeper..."
                              className="flex-1 h-10 px-3 rounded-lg border border-slate-300 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleResolveTicket(tkt.id)}
                              className="min-h-[40px] px-3 rounded-lg bg-[#168B68] text-white text-xs font-semibold"
                            >
                              Resolve
                            </button>
                          </div>
                        ) : (
                          tkt.adminReply && <p className="text-xs text-[#168B68]">Reply: {tkt.adminReply}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-[#168B68]" />
                  <h2 className="text-base font-bold text-[#183153]">Service Health</h2>
                </div>
                <div className="text-xs space-y-2 text-slate-600">
                  <div className="flex justify-between">
                    <span>API Server</span>
                    <span className="font-semibold text-[#168B68]">{overview.serviceHealth.api}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Storage Engine</span>
                    <span className="font-semibold text-[#183153]">{overview.serviceHealth.database}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Uptime</span>
                    <span className="font-mono tabular-nums">{overview.serviceHealth.uptimeSeconds}s</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Checked</span>
                    <span className="font-mono">{formatDateTime(overview.serviceHealth.timestamp, 'en')}</span>
                  </div>
                </div>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

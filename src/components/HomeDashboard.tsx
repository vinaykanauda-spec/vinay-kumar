import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Package,
  Plus,
  Receipt,
  TrendingUp,
  UserPlus,
  Volume2,
  Wallet,
} from 'lucide-react';
import type { BusinessWorkspaceData, Language, UserProfile } from '../types';
import { useT } from '../i18n';
import { formatDateTime, formatINR } from '../utils/api';

interface HomeDashboardProps {
  user: UserProfile;
  data: BusinessWorkspaceData;
  language: Language;
  onQuickAction: (action: 'new-sale' | 'add-expense' | 'add-customer' | 'add-product' | 'view-reports' | 'low-stock' | 'voice-alerts') => void;
}

export function HomeDashboard({ user, data, language, onQuickAction }: HomeDashboardProps) {
  const t = useT(language);
  const todayStr = new Date().toISOString().slice(0, 10);

  const todaySales = data.sales
    .filter((s) => s.createdAt.slice(0, 10) === todayStr)
    .reduce((sum, s) => sum + s.totalAmount, 0);

  const todayExpenses = data.expenses
    .filter((e) => e.date === todayStr)
    .reduce((sum, e) => sum + e.amount, 0);

  const totalIncome = data.sales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalCogs = data.sales.reduce((sum, s) => sum + s.cogsAmount, 0);
  const totalExpenses = data.expenses.reduce((sum, e) => sum + e.amount, 0);
  const estimatedProfit = totalIncome - totalCogs - totalExpenses;

  const customerOutstanding = data.customers.reduce((sum, c) => sum + Math.max(0, c.balance), 0);
  const supplierOutstanding = data.suppliers.reduce((sum, s) => sum + Math.max(0, s.balance), 0);
  const lowStockProducts = data.products.filter((p) => p.stock <= p.lowStockThreshold);

  const kpiCards = [
    {
      label: t.todaySales,
      value: formatINR(todaySales),
      icon: ArrowUpRight,
      tone: 'text-[#168B68] bg-[#168B68]/10',
    },
    {
      label: t.todayExpenses,
      value: formatINR(todayExpenses),
      icon: ArrowDownRight,
      tone: 'text-amber-700 bg-amber-50',
    },
    {
      label: t.totalIncome,
      value: formatINR(totalIncome),
      icon: Wallet,
      tone: 'text-[#183153] bg-[#183153]/10',
    },
    {
      label: t.estimatedProfit,
      value: formatINR(estimatedProfit),
      icon: TrendingUp,
      tone: estimatedProfit >= 0 ? 'text-[#168B68] bg-[#168B68]/10' : 'text-red-700 bg-red-50',
    },
    {
      label: t.customerOutstanding,
      value: formatINR(customerOutstanding),
      icon: UserPlus,
      tone: 'text-[#183153] bg-slate-100',
    },
    {
      label: t.supplierOutstanding,
      value: formatINR(supplierOutstanding),
      icon: Receipt,
      tone: 'text-slate-700 bg-slate-100',
    },
    {
      label: t.totalProducts,
      value: String(data.products.length),
      icon: Package,
      tone: 'text-[#183153] bg-slate-100',
    },
    {
      label: t.lowStockAlerts,
      value: String(lowStockProducts.length),
      icon: AlertTriangle,
      tone: lowStockProducts.length > 0 ? 'text-red-700 bg-red-50' : 'text-slate-600 bg-slate-100',
      onClick: () => onQuickAction('low-stock'),
    },
  ];

  const quickButtons = [
    { id: 'new-sale' as const, label: t.newSale, icon: Plus, primary: true },
    { id: 'add-expense' as const, label: t.addExpense, icon: Receipt, primary: false },
    { id: 'add-customer' as const, label: t.addCustomer, icon: UserPlus, primary: false },
    { id: 'add-product' as const, label: t.addProduct, icon: Package, primary: false },
    { id: 'view-reports' as const, label: t.viewReports, icon: BarChart3, primary: false },
  ];

  const recentSales = data.sales.slice(0, 5);
  const latestAnnouncement = data.announcements[0];

  return (
    <div className="space-y-6">
      {/* Shop Greeting Header */}
      <div className="bg-[#183153] text-white rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#5CD6B0] font-medium">
            {user.businessCategory} · {user.plan}
          </p>
          <h1 className="text-2xl font-bold mt-1">{user.shopName}</h1>
          <p className="text-sm text-slate-300 mt-0.5">
            {language === 'hi' ? `नमस्ते, ${user.ownerName}` : `Welcome, ${user.ownerName}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onQuickAction('voice-alerts')}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-medium text-white flex items-center gap-2 self-start sm:self-center transition-colors whitespace-nowrap"
        >
          <Volume2 className="w-4 h-4 text-[#5CD6B0]" />
          <span>{t.voiceAlertsTitle}</span>
        </button>
      </div>

      {/* Latest Admin Announcement */}
      {latestAnnouncement && (
        <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex items-start justify-between gap-4">
          <div className="text-sm">
            <span className="font-semibold text-[#183153]">{latestAnnouncement.title}: </span>
            <span className="text-slate-600">{latestAnnouncement.message}</span>
          </div>
          <span className="text-xs text-slate-400 shrink-0 tabular-nums">
            {latestAnnouncement.createdAt.slice(0, 10)}
          </span>
        </div>
      )}

      {/* Quick Actions */}
      <section>
        <h2 className="text-sm font-semibold text-slate-700 mb-3">{t.quickActions}</h2>
        <div className="flex flex-wrap gap-2.5">
          {quickButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => onQuickAction(btn.id)}
              className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
                btn.primary
                  ? 'bg-[#168B68] hover:bg-[#116E52] text-white'
                  : 'bg-white border border-slate-200 text-[#183153] hover:bg-slate-50'
              }`}
            >
              <btn.icon className="w-4 h-4 shrink-0" />
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 8 KPI Summary Grid (Zero demo figures; real user figures only) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {kpiCards.map((card) => {
          const Wrapper = card.onClick ? 'button' : 'div';
          return (
            <Wrapper
              key={card.label}
              {...(card.onClick ? { type: 'button' as const, onClick: card.onClick } : {})}
              className={`bg-white border border-slate-200 rounded-2xl p-4 text-left flex flex-col justify-between gap-3 ${
                card.onClick ? 'hover:border-[#168B68] transition-colors cursor-pointer' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 leading-snug">{card.label}</span>
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${card.tone}`}>
                  <card.icon className="w-4 h-4" />
                </span>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-[#183153] font-mono tabular-nums tracking-tight">
                {card.value}
              </p>
            </Wrapper>
          );
        })}
      </section>

      {/* Bottom 2-column summary: Recent Sales & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#183153]">{t.recentActivity}</h2>
            <button
              type="button"
              onClick={() => onQuickAction('new-sale')}
              className="text-xs font-semibold text-[#168B68] hover:underline min-h-[36px] px-2"
            >
              {t.newSale}
            </button>
          </div>

          {recentSales.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">{t.noActivityYet}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentSales.map((sale) => (
                <div key={sale.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#183153] truncate">
                      {sale.invoiceNumber} · {sale.customerName}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {sale.paymentMethod.toUpperCase()} · {sale.paymentStatus === 'verified' ? t.verified : sale.paymentStatus === 'credit' ? t.creditSale : t.pendingVerification} · {formatDateTime(sale.createdAt, language)}
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono tabular-nums text-[#168B68] shrink-0">
                    {formatINR(sale.totalAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#183153]">{t.lowStockAlerts}</h2>
            <button
              type="button"
              onClick={() => onQuickAction('add-product')}
              className="text-xs font-semibold text-[#168B68] hover:underline min-h-[36px] px-2"
            >
              {t.addProduct}
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              {data.products.length === 0
                ? language === 'hi'
                  ? 'अभी कोई उत्पाद नहीं जोड़ा गया है।'
                  : 'No products added yet.'
                : language === 'hi'
                ? 'सभी उत्पादों का स्टॉक पर्याप्त है।'
                : 'All products are well-stocked.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockProducts.slice(0, 6).map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#183153] truncate">{p.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {p.sku} · {t.lowStockLimit}: {p.lowStockThreshold} {p.unit}
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono tabular-nums text-red-600 shrink-0">
                    {p.stock} {p.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

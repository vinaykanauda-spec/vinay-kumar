import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import type { BusinessWorkspaceData, Language, UserProfile } from '../types';
import { useT } from '../i18n';
import { downloadCsv, downloadExcelSpreadsheet, formatDateShort, formatINR } from '../utils/api';

interface ReportsModuleProps {
  user: UserProfile;
  data: BusinessWorkspaceData;
  language: Language;
}

type Period = 'daily' | 'weekly' | 'monthly' | 'yearly';
type ReportTab = 'pnl' | 'sales' | 'expenses' | 'stock' | 'dues';

export function ReportsModule({ user, data, language }: ReportsModuleProps) {
  const t = useT(language);
  const [period, setPeriod] = useState<Period>('monthly');
  const [tab, setTab] = useState<ReportTab>('pnl');

  const cutoffDate = useMemo(() => {
    const now = new Date();
    const d = new Date(now);
    if (period === 'daily') d.setHours(0, 0, 0, 0);
    else if (period === 'weekly') d.setDate(now.getDate() - 7);
    else if (period === 'monthly') d.setDate(now.getDate() - 30);
    else d.setFullYear(now.getFullYear() - 1);
    return d.toISOString().slice(0, 10);
  }, [period]);

  const filteredSales = useMemo(
    () => data.sales.filter((s) => s.createdAt.slice(0, 10) >= cutoffDate),
    [data.sales, cutoffDate]
  );

  const filteredExpenses = useMemo(
    () => data.expenses.filter((e) => e.date >= cutoffDate),
    [data.expenses, cutoffDate]
  );

  // Strict Accounting Calculations
  const metrics = useMemo(() => {
    const revenue = filteredSales.reduce((sum, s) => sum + s.totalAmount, 0);
    const cogs = filteredSales.reduce((sum, s) => sum + s.cogsAmount, 0);
    const grossProfit = revenue - cogs;
    const operatingExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = grossProfit - operatingExpenses;

    const stockCostValue = data.products.reduce((sum, p) => sum + p.stock * p.purchasePrice, 0);
    const stockRetailValue = data.products.reduce((sum, p) => sum + p.stock * p.sellingPrice, 0);
    const totalCustomerDue = data.customers.reduce((sum, c) => sum + Math.max(0, c.balance), 0);

    return {
      revenue,
      cogs,
      grossProfit,
      operatingExpenses,
      netProfit,
      stockCostValue,
      stockRetailValue,
      totalCustomerDue,
    };
  }, [filteredSales, filteredExpenses, data.products, data.customers]);

  const handleExportExcel = () => {
    downloadExcelSpreadsheet(`BusinessMitra_${period}_Report`, [
      {
        name: 'Profit_and_Loss',
        headers: ['Metric', 'Amount (INR)'],
        rows: [
          ['Period', period.toUpperCase()],
          ['Total Revenue', metrics.revenue],
          ['Cost of Goods Sold (COGS)', metrics.cogs],
          ['Gross Profit', metrics.grossProfit],
          ['Operating Expenses', metrics.operatingExpenses],
          ['Net Profit', metrics.netProfit],
        ],
      },
      {
        name: 'Sales',
        headers: ['Invoice', 'Date', 'Customer', 'Method', 'Status', 'Subtotal', 'Discount', 'Total', 'COGS'],
        rows: filteredSales.map((s) => [
          s.invoiceNumber,
          s.createdAt.slice(0, 10),
          s.customerName,
          s.paymentMethod,
          s.paymentStatus,
          s.subtotal,
          s.discount,
          s.totalAmount,
          s.cogsAmount,
        ]),
      },
      {
        name: 'Expenses',
        headers: ['Date', 'Category', 'Amount', 'Notes'],
        rows: filteredExpenses.map((e) => [e.date, e.category, e.amount, e.notes]),
      },
      {
        name: 'Stock_Inventory',
        headers: ['SKU', 'Product', 'Stock', 'Unit', 'Purchase Price', 'Selling Price', 'Stock Cost Value'],
        rows: data.products.map((p) => [
          p.sku,
          p.name,
          p.stock,
          p.unit,
          p.purchasePrice,
          p.sellingPrice,
          p.stock * p.purchasePrice,
        ]),
      },
      {
        name: 'Customer_Dues',
        headers: ['Customer', 'Mobile', 'Total Credit', 'Total Received', 'Remaining Due'],
        rows: data.customers.map((c) => [c.name, c.mobile, c.totalCredit, c.totalReceived, c.balance]),
      },
    ]);
  };

  const handleExportCsv = () => {
    downloadCsv(
      `BusinessMitra_${tab}_${period}`,
      ['Metric', 'Value'],
      [
        ['Shop', user.shopName],
        ['Period', period],
        ['Revenue', metrics.revenue],
        ['COGS', metrics.cogs],
        ['Gross Profit', metrics.grossProfit],
        ['Operating Expenses', metrics.operatingExpenses],
        ['Net Profit', metrics.netProfit],
      ]
    );
  };

  const chartMax = Math.max(metrics.revenue, metrics.cogs, metrics.operatingExpenses, Math.abs(metrics.netProfit), 1);

  return (
    <div className="space-y-5">
      {/* Controls Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-full sm:w-fit overflow-x-auto">
          {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`flex-1 sm:flex-none min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap ${
                period === p ? 'bg-white text-[#183153] shadow-sm' : 'text-slate-600'
              }`}
            >
              {p === 'daily'
                ? t.dailyReport
                : p === 'weekly'
                ? t.weeklyReport
                : p === 'monthly'
                ? t.monthlyReport
                : t.yearlyReport}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{t.exportExcel}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[#183153] text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#183153] hover:bg-[#10233E] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{t.exportPdf}</span>
          </button>
        </div>
      </div>

      {/* Report Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-print">
        {[
          { id: 'pnl' as const, label: t.pnlReport },
          { id: 'sales' as const, label: t.salesHistory },
          { id: 'expenses' as const, label: t.expenseReport },
          { id: 'stock' as const, label: t.stockReport },
          { id: 'dues' as const, label: t.customerDueReport },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors ${
              tab === item.id
                ? 'bg-[#183153] border-[#183153] text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Report Sheet */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-[#183153]">
              {user.shopName} — {tab === 'pnl' ? t.pnlReport : tab === 'sales' ? t.salesHistory : tab === 'expenses' ? t.expenseReport : tab === 'stock' ? t.stockReport : t.customerDueReport}
            </h2>
            <p className="text-xs text-slate-500">
              {language === 'hi' ? 'अवधि' : 'From'}: {cutoffDate} · {language === 'hi' ? 'आज तक' : 'To'}: {new Date().toISOString().slice(0, 10)}
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 uppercase">{period}</span>
        </div>

        {tab === 'pnl' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 space-y-3">
              {[
                { label: t.revenue, val: metrics.revenue, tone: 'text-[#183153]' },
                { label: t.cogs, val: -metrics.cogs, tone: 'text-slate-700' },
                { label: t.grossProfit, val: metrics.grossProfit, tone: 'text-[#183153] font-bold', border: true },
                { label: t.operatingExpenses, val: -metrics.operatingExpenses, tone: 'text-amber-700' },
                {
                  label: t.netProfit,
                  val: metrics.netProfit,
                  tone: metrics.netProfit >= 0 ? 'text-[#168B68] font-bold text-lg' : 'text-red-600 font-bold text-lg',
                  border: true,
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className={`flex items-center justify-between py-2.5 ${
                    row.border ? 'border-t border-slate-200 pt-3' : ''
                  }`}
                >
                  <span className="text-sm text-slate-700">{row.label}</span>
                  <span className={`font-mono tabular-nums ${row.tone}`}>{formatINR(row.val)}</span>
                </div>
              ))}
            </div>

            {/* Clean Visual Comparison Bar Chart */}
            <div className="lg:col-span-6 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-slate-600">
                {language === 'hi' ? 'राजस्व, लागत और मुनाफा तुलना' : 'Revenue, COGS, Expenses & Profit'}
              </p>
              {[
                { label: t.revenue, val: metrics.revenue, color: 'bg-[#183153]' },
                { label: 'COGS', val: metrics.cogs, color: 'bg-slate-400' },
                { label: t.operatingExpenses, val: metrics.operatingExpenses, color: 'bg-amber-500' },
                {
                  label: t.netProfit,
                  val: Math.max(0, metrics.netProfit),
                  color: metrics.netProfit >= 0 ? 'bg-[#168B68]' : 'bg-red-500',
                },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">{bar.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#183153]">{formatINR(bar.val)}</span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${bar.color}`}
                      style={{ width: `${Math.min(100, Math.round((bar.val / chartMax) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'sales' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-3">{t.invoice}</th>
                  <th className="py-2 pr-3">{t.date}</th>
                  <th className="py-2 pr-3">{t.customersTab}</th>
                  <th className="py-2 pr-3">{t.paymentMethod}</th>
                  <th className="py-2 text-right">{t.grandTotal}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSales.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#183153]">{s.invoiceNumber}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{formatDateShort(s.createdAt, language)}</td>
                    <td className="py-2.5 pr-3">{s.customerName}</td>
                    <td className="py-2.5 pr-3 uppercase text-xs">{s.paymentMethod}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-bold text-[#168B68]">
                      {formatINR(s.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredSales.length === 0 && (
              <p className="text-sm text-slate-500 py-8 text-center">No sales in this period.</p>
            )}
          </div>
        )}

        {tab === 'expenses' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-3">{t.date}</th>
                  <th className="py-2 pr-3">{t.expenseCategory}</th>
                  <th className="py-2 pr-3">{t.notes}</th>
                  <th className="py-2 text-right">{t.amount}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 pr-3 font-mono">{e.date}</td>
                    <td className="py-2.5 pr-3 font-semibold text-[#183153]">{e.category}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{e.notes || '-'}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-bold text-amber-700">
                      {formatINR(e.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredExpenses.length === 0 && (
              <p className="text-sm text-slate-500 py-8 text-center">No expenses in this period.</p>
            )}
          </div>
        )}

        {tab === 'stock' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">
                  {language === 'hi' ? 'स्टॉक खरीद मूल्य' : 'Inventory Cost Valuation'}
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#183153] mt-1">
                  {formatINR(metrics.stockCostValue)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">
                  {language === 'hi' ? 'संभावित बिक्री मूल्य' : 'Potential Retail Valuation'}
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#168B68] mt-1">
                  {formatINR(metrics.stockRetailValue)}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-3">{t.productName}</th>
                    <th className="py-2 pr-3">{t.skuBarcode}</th>
                    <th className="py-2 pr-3 text-right">{t.availableStock}</th>
                    <th className="py-2 text-right">{t.sellingPrice}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.products.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3 font-semibold text-[#183153]">{p.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">{p.sku}</td>
                      <td
                        className={`py-2.5 pr-3 text-right font-mono tabular-nums font-bold ${
                          p.stock <= p.lowStockThreshold ? 'text-red-600' : 'text-[#168B68]'
                        }`}
                      >
                        {p.stock} {p.unit}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(p.sellingPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'dues' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-sm text-slate-600">{t.customerOutstanding}</span>
              <span className="text-lg font-bold font-mono tabular-nums text-red-600">
                {formatINR(metrics.totalCustomerDue)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-3">{t.customersTab}</th>
                    <th className="py-2 pr-3">{t.mobileNumber}</th>
                    <th className="py-2 pr-3 text-right">{t.creditGiven}</th>
                    <th className="py-2 pr-3 text-right">{t.paymentReceived}</th>
                    <th className="py-2 text-right">{t.remainingBalance}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.customers.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-semibold text-[#183153]">{c.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs">{c.mobile}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{formatINR(c.totalCredit)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#168B68]">
                        {formatINR(c.totalReceived)}
                      </td>
                      <td
                        className={`py-2.5 text-right font-mono tabular-nums font-bold ${
                          c.balance > 0 ? 'text-red-600' : 'text-[#168B68]'
                        }`}
                      >
                        {formatINR(c.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

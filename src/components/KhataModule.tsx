import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Edit3,
  MessageSquareShare,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  BusinessWorkspaceData,
  Customer,
  Language,
  PaymentMethod,
  PaymentNotification,
  Supplier,
  UserProfile,
} from '../types';
import { useT } from '../i18n';
import { apiRequest, formatDateShort, formatINR } from '../utils/api';

interface KhataModuleProps {
  token: string;
  user: UserProfile;
  data: BusinessWorkspaceData;
  language: Language;
  openAddCustomerTrigger?: boolean;
  onHandledAddTrigger?: () => void;
  onRefresh: () => Promise<void>;
  onVerifiedPayment: (notification: PaymentNotification) => void;
}

export function KhataModule({
  token,
  user,
  data,
  language,
  openAddCustomerTrigger,
  onHandledAddTrigger,
  onRefresh,
  onVerifiedPayment,
}: KhataModuleProps) {
  const t = useT(language);
  const [section, setSection] = useState<'customers' | 'suppliers'>('customers');
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  // Add/Edit Customer
  const [showCustModal, setShowCustModal] = useState(false);
  const [editingCust, setEditingCust] = useState<Customer | null>(null);
  const [custName, setCustName] = useState('');
  const [custMobile, setCustMobile] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [openingCredit, setOpeningCredit] = useState('');
  const [deleteCustTarget, setDeleteCustTarget] = useState<Customer | null>(null);

  // Ledger Entry Modal
  const [entryModalType, setEntryModalType] = useState<'credit' | 'payment' | null>(null);
  const [entryAmount, setEntryAmount] = useState('');
  const [entryMethod, setEntryMethod] = useState<PaymentMethod>('cash');
  const [entryRefId, setEntryRefId] = useState('');
  const [entryNote, setEntryNote] = useState('');

  // Supplier Modal
  const [showSupModal, setShowSupModal] = useState(false);
  const [supName, setSupName] = useState('');
  const [supMobile, setSupMobile] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supBilled, setSupBilled] = useState('');
  const [supPaid, setSupPaid] = useState('');
  const [supTxTarget, setSupTxTarget] = useState<{ supplier: Supplier; type: 'bill' | 'payment' } | null>(null);
  const [supTxAmount, setSupTxAmount] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  React.useEffect(() => {
    if (openAddCustomerTrigger) {
      openCustomerForm();
      onHandledAddTrigger?.();
    }
  }, [openAddCustomerTrigger]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.customers.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.mobile.includes(q)
    );
  }, [data.customers, search]);

  const selectedCustomer = useMemo(
    () => data.customers.find((c) => c.id === selectedCustomerId) ?? filteredCustomers[0] ?? null,
    [data.customers, selectedCustomerId, filteredCustomers]
  );

  const selectedLedger = useMemo(
    () =>
      selectedCustomer
        ? data.khataEntries.filter((k) => k.customerId === selectedCustomer.id)
        : [],
    [data.khataEntries, selectedCustomer]
  );

  const totalReceivable = useMemo(
    () => data.customers.reduce((sum, c) => sum + Math.max(0, c.balance), 0),
    [data.customers]
  );
  const totalPayable = useMemo(
    () => data.suppliers.reduce((sum, s) => sum + Math.max(0, s.balance), 0),
    [data.suppliers]
  );

  function openCustomerForm(cust?: Customer) {
    setError(null);
    if (cust) {
      setEditingCust(cust);
      setCustName(cust.name);
      setCustMobile(cust.mobile);
      setCustAddress(cust.address);
      setOpeningCredit('');
    } else {
      setEditingCust(null);
      setCustName('');
      setCustMobile('');
      setCustAddress('');
      setOpeningCredit('');
    }
    setShowCustModal(true);
  }

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (editingCust) {
        await apiRequest(`/api/customers/${editingCust.id}`, {
          method: 'PATCH',
          token,
          body: { name: custName, mobile: custMobile, address: custAddress },
        });
      } else {
        const res = await apiRequest<{ customer: Customer }>('/api/customers', {
          method: 'POST',
          token,
          body: {
            name: custName,
            mobile: custMobile,
            address: custAddress,
            initialCredit: Number(openingCredit) || 0,
          },
        });
        setSelectedCustomerId(res.customer.id);
      }
      setShowCustModal(false);
      await onRefresh();
      showToast(language === 'hi' ? 'ग्राहक सहेजा गया।' : 'Customer saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save customer');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!deleteCustTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/customers/${deleteCustTarget.id}`, { method: 'DELETE', token });
      if (selectedCustomerId === deleteCustTarget.id) setSelectedCustomerId(null);
      setDeleteCustTarget(null);
      await onRefresh();
      showToast(language === 'hi' ? 'ग्राहक हटाया गया।' : 'Customer deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateLedgerEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !entryModalType) return;
    setError(null);

    const isDigital = entryModalType === 'payment' && (entryMethod === 'upi' || entryMethod === 'bank' || entryMethod === 'card');
    if (isDigital && entryRefId.trim().length < 6) {
      setError(
        language === 'hi'
          ? 'UPI/बैंक पेमेंट की पुष्टि के लिए कम से कम 6 अंकों का UTR/रेफरेंस नंबर दर्ज करें।'
          : 'Enter a valid 6+ character UTR/Gateway Reference ID to verify digital payment.'
      );
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest<{ notification?: PaymentNotification }>('/api/khata', {
        method: 'POST',
        token,
        body: {
          customerId: selectedCustomer.id,
          type: entryModalType,
          amount: Number(entryAmount),
          paymentMethod: entryModalType === 'credit' ? 'credit' : entryMethod,
          gatewayVerified: isDigital ? true : undefined,
          referenceId: isDigital ? entryRefId.trim() : undefined,
          note: entryNote,
        },
      });
      setEntryModalType(null);
      setEntryAmount('');
      setEntryRefId('');
      setEntryNote('');
      await onRefresh();
      if (res.notification) {
        onVerifiedPayment(res.notification);
      } else {
        showToast(language === 'hi' ? 'खाता एंट्री सहेजी गई।' : 'Ledger entry saved.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save entry');
    } finally {
      setBusy(false);
    }
  };

  const sendDueReminder = async (cust: Customer) => {
    const msg =
      language === 'hi'
        ? `नमस्ते ${cust.name} जी, *${user.shopName}* में आपका बकाया बैलेंस *${formatINR(cust.balance)}* है। कृपया सुविधा अनुसार भुगतान करें। धन्यवाद!`
        : `Hello ${cust.name}, your outstanding balance at *${user.shopName}* is *${formatINR(cust.balance)}*. Kindly settle at your convenience. Thank you!`;
    await apiRequest(`/api/customers/${cust.id}`, {
      method: 'PATCH',
      token,
      body: { markReminderSent: true },
    });
    await onRefresh();
    window.open(`https://wa.me/91${cust.mobile}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const shareStatement = (cust: Customer) => {
    const recent = data.khataEntries
      .filter((k) => k.customerId === cust.id)
      .slice(0, 8)
      .map((k) => `${k.date}: ${k.type === 'credit' ? '+' : '-'}${formatINR(k.amount)} (${k.note || k.paymentMethod})`)
      .join('\n');
    const msg =
      language === 'hi'
        ? `*${user.shopName} — खाता विवरण*\nग्राहक: ${cust.name}\nकुल उधार: ${formatINR(cust.totalCredit)}\nकुल प्राप्त: ${formatINR(cust.totalReceived)}\n*बाकी बकाया: ${formatINR(cust.balance)}*\n\nहाल के लेन-देन:\n${recent || 'कोई एंट्री नहीं'}`
        : `*${user.shopName} — Account Statement*\nCustomer: ${cust.name}\nTotal Credit: ${formatINR(cust.totalCredit)}\nTotal Received: ${formatINR(cust.totalReceived)}\n*Remaining Balance: ${formatINR(cust.balance)}*\n\nRecent Entries:\n${recent || 'No entries'}`;
    window.open(`https://wa.me/91${cust.mobile}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiRequest('/api/suppliers', {
        method: 'POST',
        token,
        body: {
          name: supName,
          mobile: supMobile,
          address: supAddress,
          totalBilled: Number(supBilled) || 0,
          totalPaid: Number(supPaid) || 0,
        },
      });
      setShowSupModal(false);
      setSupName('');
      setSupMobile('');
      setSupAddress('');
      setSupBilled('');
      setSupPaid('');
      await onRefresh();
      showToast(language === 'hi' ? 'सप्लायर जोड़ा गया।' : 'Supplier added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save supplier');
    } finally {
      setBusy(false);
    }
  };

  const handleSupplierTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supTxTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/suppliers/${supTxTarget.supplier.id}/transaction`, {
        method: 'POST',
        token,
        body: { type: supTxTarget.type, amount: Number(supTxAmount) },
      });
      setSupTxTarget(null);
      setSupTxAmount('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update supplier');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Segmented Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setSection('customers')}
            className={`flex-1 sm:flex-none min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              section === 'customers' ? 'bg-white text-[#183153] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t.customersTab} ({data.customers.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('suppliers')}
            className={`flex-1 sm:flex-none min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              section === 'suppliers' ? 'bg-white text-[#183153] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t.suppliersTab} ({data.suppliers.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => (section === 'customers' ? openCustomerForm() : setShowSupModal(true))}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white text-sm font-semibold flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
        >
          <UserPlus className="w-4 h-4" />
          <span>
            {section === 'customers'
              ? t.addCustomer
              : language === 'hi'
              ? 'सप्लायर जोड़ें'
              : 'Add Supplier'}
          </span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#168B68]" />
          <span>{toast}</span>
        </div>
      )}

      {/* ==================== CUSTOMERS / DIGITAL KHATA ==================== */}
      {section === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Customer List */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs px-1">
              <span className="text-slate-500">{t.customerOutstanding}</span>
              <span className="font-mono font-bold text-sm text-[#183153] tabular-nums">
                {formatINR(totalReceivable)}
              </span>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchCustomers}
                className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
              />
            </div>

            {filteredCustomers.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                {language === 'hi' ? 'कोई ग्राहक नहीं मिला।' : 'No customers found.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
                {filteredCustomers.map((c) => {
                  const active = selectedCustomer?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCustomerId(c.id)}
                      className={`w-full p-3 text-left flex items-center justify-between gap-2 rounded-xl transition-colors ${
                        active ? 'bg-[#168B68]/10' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#183153] truncate">{c.name}</p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">{c.mobile}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`text-sm font-bold font-mono tabular-nums ${
                            c.balance > 0 ? 'text-red-600' : 'text-[#168B68]'
                          }`}
                        >
                          {formatINR(c.balance)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {c.balance > 0
                            ? language === 'hi'
                              ? 'लेना बाकी'
                              : 'Due'
                            : language === 'hi'
                            ? 'चुकता'
                            : 'Settled'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Selected Customer Detail & Ledger */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
            {!selectedCustomer ? (
              <p className="text-sm text-slate-500 py-12 text-center">
                {language === 'hi'
                  ? 'खाता विवरण देखने के लिए कोई ग्राहक चुनें या नया जोड़ें।'
                  : 'Select or add a customer to view their digital khata ledger.'}
              </p>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-[#183153]">{selectedCustomer.name}</h2>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5" />
                      <span className="font-mono">{selectedCustomer.mobile}</span>
                      {selectedCustomer.address && <span>· {selectedCustomer.address}</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openCustomerForm(selectedCustomer)}
                      className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
                      aria-label={t.edit}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteCustTarget(selectedCustomer)}
                      className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-red-600 hover:bg-red-50"
                      aria-label={t.delete}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Credit / Received / Balance */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">{t.creditGiven}</p>
                    <p className="text-base font-bold font-mono tabular-nums text-[#183153] mt-1">
                      {formatINR(selectedCustomer.totalCredit)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">{t.paymentReceived}</p>
                    <p className="text-base font-bold font-mono tabular-nums text-[#168B68] mt-1">
                      {formatINR(selectedCustomer.totalReceived)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">{t.remainingBalance}</p>
                    <p
                      className={`text-base font-bold font-mono tabular-nums mt-1 ${
                        selectedCustomer.balance > 0 ? 'text-red-600' : 'text-[#168B68]'
                      }`}
                    >
                      {formatINR(selectedCustomer.balance)}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEntryModalType('credit');
                      setEntryAmount('');
                      setEntryNote('');
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[#183153] text-white text-xs sm:text-sm font-semibold hover:bg-[#10233E]"
                  >
                    {t.giveCredit}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEntryModalType('payment');
                      setEntryMethod('cash');
                      setEntryAmount('');
                      setEntryRefId('');
                      setEntryNote('');
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[#168B68] text-white text-xs sm:text-sm font-semibold hover:bg-[#116E52]"
                  >
                    {t.receivePayment}
                  </button>
                  <button
                    type="button"
                    onClick={() => sendDueReminder(selectedCustomer)}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 text-[#183153] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    <span>{t.sendReminder}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => shareStatement(selectedCustomer)}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 text-[#168B68] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50"
                  >
                    <MessageSquareShare className="w-3.5 h-3.5" />
                    <span>{t.shareStatement}</span>
                  </button>
                </div>

                {/* Ledger Entries */}
                <div>
                  <h3 className="text-sm font-bold text-[#183153] mb-2">{t.ledgerHistory}</h3>
                  {selectedLedger.length === 0 ? (
                    <p className="text-sm text-slate-500 py-6 text-center">
                      {language === 'hi' ? 'कोई लेन-देन दर्ज नहीं है।' : 'No ledger entries yet.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                      {selectedLedger.map((entry) => (
                        <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-[#183153]">
                              {entry.type === 'credit'
                                ? language === 'hi'
                                  ? 'उधार दिया'
                                  : 'Credit Given'
                                : language === 'hi'
                                ? 'पेमेंट प्राप्त'
                                : 'Payment Received'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatDateShort(entry.date, language)} · {entry.paymentMethod.toUpperCase()}
                              {entry.note ? ` · ${entry.note}` : ''}
                            </p>
                          </div>
                          <span
                            className={`text-sm font-bold font-mono tabular-nums ${
                              entry.type === 'credit' ? 'text-red-600' : 'text-[#168B68]'
                            }`}
                          >
                            {entry.type === 'credit' ? '+' : '-'}
                            {formatINR(entry.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* ==================== SUPPLIERS TAB ==================== */}
      {section === 'suppliers' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#183153]">{t.suppliersTab}</h2>
            <span className="text-sm font-mono font-bold text-[#183153] tabular-nums">
              {t.supplierOutstanding}: {formatINR(totalPayable)}
            </span>
          </div>

          {data.suppliers.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              {language === 'hi' ? 'अभी कोई सप्लायर नहीं जोड़ा गया है।' : 'No suppliers added yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.suppliers.map((sup) => (
                <div key={sup.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#183153]">{sup.name}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      {sup.mobile} · {language === 'hi' ? 'बिल' : 'Billed'}: {formatINR(sup.totalBilled)} ·{' '}
                      {language === 'hi' ? 'भुगतान' : 'Paid'}: {formatINR(sup.totalPaid)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold font-mono tabular-nums text-amber-700 mr-2">
                      {formatINR(sup.balance)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSupTxTarget({ supplier: sup, type: 'bill' });
                        setSupTxAmount('');
                      }}
                      className="min-h-[40px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-[#183153]"
                    >
                      + {language === 'hi' ? 'बिल' : 'Bill'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSupTxTarget({ supplier: sup, type: 'payment' });
                        setSupTxAmount('');
                      }}
                      className="min-h-[40px] px-3 rounded-lg bg-[#168B68] text-white text-xs font-semibold"
                    >
                      - {language === 'hi' ? 'भुगतान' : 'Pay'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== MODALS ==================== */}
      {showCustModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSaveCustomer} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#183153]">
                {editingCust ? t.edit : t.addCustomer}
              </h3>
              <button type="button" onClick={() => setShowCustModal(false)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {language === 'hi' ? 'ग्राहक का नाम' : 'Customer Name'}
              </label>
              <input
                type="text"
                required
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t.mobileNumber}</label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                value={custMobile}
                onChange={(e) => setCustMobile(e.target.value.replace(/\D/g, ''))}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {language === 'hi' ? 'पता' : 'Address'}
              </label>
              <input
                type="text"
                value={custAddress}
                onChange={(e) => setCustAddress(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            {!editingCust && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {language === 'hi' ? 'प्रारंभिक बकाया (वैकल्पिक ₹)' : 'Opening Credit Balance (Optional ₹)'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={openingCredit}
                  onChange={(e) => setOpeningCredit(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white text-sm font-semibold"
            >
              {t.saveChanges}
            </button>
          </form>
        </div>
      )}

      {deleteCustTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#183153]">{t.deleteConfirm}</h3>
            <p className="text-sm text-slate-600">{deleteCustTarget.name}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setDeleteCustTarget(null)} className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-sm font-semibold">
                {t.cancel}
              </button>
              <button type="button" disabled={busy} onClick={handleDeleteCustomer} className="flex-1 min-h-[44px] rounded-xl bg-red-600 text-white text-sm font-semibold">
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {entryModalType && selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateLedgerEntry} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#183153]">
                {entryModalType === 'credit' ? t.giveCredit : t.receivePayment} · {selectedCustomer.name}
              </h3>
              <button type="button" onClick={() => setEntryModalType(null)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t.amount}</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={entryAmount}
                onChange={(e) => setEntryAmount(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>

            {entryModalType === 'payment' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">{t.paymentMethod}</label>
                  <select
                    value={entryMethod}
                    onChange={(e) => setEntryMethod(e.target.value as PaymentMethod)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    <option value="cash">{t.cash}</option>
                    <option value="upi">{t.upi}</option>
                    <option value="bank">{t.bank}</option>
                    <option value="card">{t.card}</option>
                  </select>
                </div>
                {(entryMethod === 'upi' || entryMethod === 'bank' || entryMethod === 'card') && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {language === 'hi' ? 'सत्यापित UTR / गेटवे रेफरेंस ID *' : 'Verified UTR / Gateway Reference ID *'}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={6}
                      value={entryRefId}
                      onChange={(e) => setEntryRefId(e.target.value)}
                      placeholder="UTR4192837465"
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono"
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t.notes}</label>
              <input
                type="text"
                value={entryNote}
                onChange={(e) => setEntryNote(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white text-sm font-semibold"
            >
              {t.saveChanges}
            </button>
          </form>
        </div>
      )}

      {showSupModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSaveSupplier} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#183153]">
                {language === 'hi' ? 'सप्लायर जोड़ें' : 'Add Supplier'}
              </h3>
              <button type="button" onClick={() => setShowSupModal(false)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input type="text" required placeholder={language === 'hi' ? 'सप्लायर का नाम' : 'Supplier Name'} value={supName} onChange={(e) => setSupName(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm" />
            <input type="tel" required maxLength={10} placeholder={t.mobileNumber} value={supMobile} onChange={(e) => setSupMobile(e.target.value.replace(/\D/g, ''))} className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono" />
            <input type="text" placeholder={language === 'hi' ? 'पता' : 'Address'} value={supAddress} onChange={(e) => setSupAddress(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input type="number" min="0" placeholder={language === 'hi' ? 'कुल बिल (₹)' : 'Total Billed (₹)'} value={supBilled} onChange={(e) => setSupBilled(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono" />
              <input type="number" min="0" placeholder={language === 'hi' ? 'भुगतान किया (₹)' : 'Total Paid (₹)'} value={supPaid} onChange={(e) => setSupPaid(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono" />
            </div>
            <button type="submit" disabled={busy} className="w-full min-h-[44px] rounded-xl bg-[#168B68] text-white text-sm font-semibold">
              {t.saveChanges}
            </button>
          </form>
        </div>
      )}

      {supTxTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSupplierTx} className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#183153]">
                {supTxTarget.supplier.name} · {supTxTarget.type === 'bill' ? 'Add Bill' : 'Record Payment'}
              </h3>
              <button type="button" onClick={() => setSupTxTarget(null)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input type="number" required min="1" step="0.01" placeholder={t.amount} value={supTxAmount} onChange={(e) => setSupTxAmount(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums" />
            <button type="submit" disabled={busy} className="w-full min-h-[44px] rounded-xl bg-[#168B68] text-white text-sm font-semibold">
              {t.saveChanges}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

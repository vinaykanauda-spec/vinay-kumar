import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileText,
  Minus,
  Package,
  Plus,
  Printer,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BusinessWorkspaceData,
  Expense,
  Language,
  PaymentMethod,
  PaymentNotification,
  Product,
  Sale,
  UserProfile,
} from '../types';
import { useT } from '../i18n';
import { apiRequest, formatDateShort, formatDateTime, formatINR } from '../utils/api';

interface SalesModuleProps {
  token: string;
  user: UserProfile;
  data: BusinessWorkspaceData;
  language: Language;
  subTab: 'pos' | 'expenses' | 'inventory';
  onChangeSubTab: (tab: 'pos' | 'expenses' | 'inventory') => void;
  inventoryLowOnly?: boolean;
  onClearInventoryFilter?: () => void;
  onRefresh: () => Promise<void>;
  onVerifiedPayment: (notification: PaymentNotification) => void;
}

const EXPENSE_CATEGORIES = [
  'Rent',
  'Electricity',
  'Staff Salary',
  'Transport',
  'Packaging',
  'Inventory Purchase',
  'Maintenance',
  'Other',
];

export function SalesModule({
  token,
  user,
  data,
  language,
  subTab,
  onChangeSubTab,
  inventoryLowOnly = false,
  onClearInventoryFilter,
  onRefresh,
  onVerifiedPayment,
}: SalesModuleProps) {
  const t = useT(language);

  // POS Cart State
  const [productQuery, setProductQuery] = useState('');
  const [cart, setCart] = useState<{ product: Product; qty: number }[]>([]);
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [customerId, setCustomerId] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [activeInvoice, setActiveInvoice] = useState<Sale | null>(null);
  const [verifyTargetSale, setVerifyTargetSale] = useState<Sale | null>(null);
  const [verifyRef, setVerifyRef] = useState('');

  // Expense Form State
  const [expCategory, setExpCategory] = useState('Rent');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expNotes, setExpNotes] = useState('');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deleteExpenseTarget, setDeleteExpenseTarget] = useState<Expense | null>(null);

  // Product Form State
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodCategory, setProdCategory] = useState('General');
  const [prodPurchase, setProdPurchase] = useState('');
  const [prodSelling, setProdSelling] = useState('');
  const [prodStock, setProdStock] = useState('');
  const [prodLowAt, setProdLowAt] = useState('5');
  const [prodUnit, setProdUnit] = useState('pcs');
  const [prodImage, setProdImage] = useState<string | undefined>(undefined);
  const [invSearch, setInvSearch] = useState('');
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('10');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Filtered products
  const filteredPosProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return data.products.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  }, [data.products, productQuery]);

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return data.products.filter((p) => {
      if (inventoryLowOnly && p.stock > p.lowStockThreshold) return false;
      return !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    });
  }, [data.products, invSearch, inventoryLowOnly]);

  // Cart totals
  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.sellingPrice * item.qty, 0),
    [cart]
  );
  const discountNum = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const grandTotal = Math.max(0, Math.round((subtotal - discountNum) * 100) / 100);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      setError(language === 'hi' ? `${product.name} स्टॉक में नहीं है।` : `${product.name} is out of stock.`);
      return;
    }
    setError(null);
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const nextQty = prev[idx].qty + 1;
        if (nextQty > product.stock) return prev;
        return prev.map((item, i) => (i === idx ? { ...item, qty: nextQty } : item));
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const next = Math.min(item.product.stock, item.qty + delta);
          return next <= 0 ? null : { ...item, qty: next };
        })
        .filter((x): x is { product: Product; qty: number } => x !== null)
    );
  };

  const handleCompleteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ sale: Sale }>('/api/sales', {
        method: 'POST',
        token,
        body: {
          items: cart.map((c) => ({ productId: c.product.id, qty: c.qty })),
          discount: discountNum,
          paymentMethod,
          customerId: customerId || undefined,
          customerName: walkInName || undefined,
        },
      });
      setCart([]);
      setDiscount('0');
      setWalkInName('');
      setActiveInvoice(res.sale);
      await onRefresh();
      showToast(
        res.sale.paymentStatus === 'pending'
          ? language === 'hi'
            ? 'बिल बन गया। डिजिटल पेमेंट की पुष्टि होने पर सत्यापित करें।'
            : 'Invoice created. Confirm gateway reference once payment clears.'
          : language === 'hi'
          ? `बिक्री ${res.sale.invoiceNumber} सफलतापूर्वक दर्ज हुई।`
          : `Sale ${res.sale.invoiceNumber} saved.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete sale');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifySalePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTargetSale) return;
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ sale: Sale; notification: PaymentNotification }>('/api/payments/confirm', {
        method: 'POST',
        token,
        body: { saleId: verifyTargetSale.id, referenceId: verifyRef },
      });
      setVerifyTargetSale(null);
      setVerifyRef('');
      await onRefresh();
      onVerifiedPayment(res.notification);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  };

  const shareInvoiceWhatsApp = (sale: Sale) => {
    const itemsText = sale.items
      .map((i) => `• ${i.productName} x${i.qty} = ${formatINR(i.total)}`)
      .join('\n');
    const msg =
      language === 'hi'
        ? `*${user.shopName}*\nइनवॉइस: ${sale.invoiceNumber}\nतारीख: ${formatDateShort(sale.createdAt, 'hi')}\nग्राहक: ${sale.customerName}\n\n${itemsText}\n\nकुल राशि: *${formatINR(sale.totalAmount)}*\nभुगतान: ${sale.paymentMethod.toUpperCase()} (${sale.paymentStatus === 'verified' ? 'सत्यापित' : sale.paymentStatus === 'credit' ? 'उधार' : 'सत्यापन बाकी'})`
        : `*${user.shopName}*\nInvoice: ${sale.invoiceNumber}\nDate: ${formatDateShort(sale.createdAt, 'en')}\nCustomer: ${sale.customerName}\n\n${itemsText}\n\nTotal: *${formatINR(sale.totalAmount)}*\nPayment: ${sale.paymentMethod.toUpperCase()} (${sale.paymentStatus})`;

    const phone = sale.customerMobile ? `91${sale.customerMobile}` : '';
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Expense handlers
  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (editingExpense) {
        await apiRequest(`/api/expenses/${editingExpense.id}`, {
          method: 'PATCH',
          token,
          body: { category: expCategory, amount: Number(expAmount), date: expDate, notes: expNotes },
        });
        setEditingExpense(null);
      } else {
        await apiRequest('/api/expenses', {
          method: 'POST',
          token,
          body: { category: expCategory, amount: Number(expAmount), date: expDate, notes: expNotes },
        });
      }
      setExpAmount('');
      setExpNotes('');
      await onRefresh();
      showToast(language === 'hi' ? 'खर्च सहेजा गया।' : 'Expense saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense');
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteExpense = async () => {
    if (!deleteExpenseTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/expenses/${deleteExpenseTarget.id}`, { method: 'DELETE', token });
      setDeleteExpenseTarget(null);
      await onRefresh();
      showToast(language === 'hi' ? 'खर्च हटाया गया।' : 'Expense deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete expense');
    } finally {
      setBusy(false);
    }
  };

  // Product handlers
  const openProductModal = (prod?: Product) => {
    setError(null);
    if (prod) {
      setEditingProduct(prod);
      setProdName(prod.name);
      setProdSku(prod.sku);
      setProdCategory(prod.category);
      setProdPurchase(String(prod.purchasePrice));
      setProdSelling(String(prod.sellingPrice));
      setProdStock(String(prod.stock));
      setProdLowAt(String(prod.lowStockThreshold));
      setProdUnit(prod.unit);
      setProdImage(prod.imageUrl);
    } else {
      setEditingProduct(null);
      setProdName('');
      setProdSku('');
      setProdCategory('General');
      setProdPurchase('');
      setProdSelling('');
      setProdStock('');
      setProdLowAt('5');
      setProdUnit('pcs');
      setProdImage(undefined);
    }
    setShowProductForm(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setProdImage(canvas.toDataURL('image/jpeg', 0.75));
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = {
        name: prodName,
        sku: prodSku,
        category: prodCategory,
        purchasePrice: Number(prodPurchase) || 0,
        sellingPrice: Number(prodSelling) || 0,
        stock: Number(prodStock) || 0,
        lowStockThreshold: Number(prodLowAt) || 5,
        unit: prodUnit,
        imageUrl: prodImage,
      };
      if (editingProduct) {
        await apiRequest(`/api/products/${editingProduct.id}`, { method: 'PATCH', token, body: payload });
      } else {
        await apiRequest('/api/products', { method: 'POST', token, body: payload });
      }
      setShowProductForm(false);
      await onRefresh();
      showToast(language === 'hi' ? 'उत्पाद सहेजा गया।' : 'Product saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setBusy(false);
    }
  };

  const handleAdjustStock = async (sign: 1 | -1) => {
    if (!adjustTarget) return;
    const qty = Math.abs(Math.trunc(Number(adjustDelta) || 0));
    if (qty <= 0) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/products/${adjustTarget.id}/adjust`, {
        method: 'POST',
        token,
        body: { delta: sign * qty },
      });
      setAdjustTarget(null);
      await onRefresh();
      showToast(language === 'hi' ? 'स्टॉक अपडेट हो गया।' : 'Stock updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock adjustment failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setBusy(true);
    try {
      await apiRequest(`/api/products/${id}`, { method: 'DELETE', token });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation Segmented Control */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-full sm:w-fit">
        {[
          { id: 'pos' as const, label: t.salesTab },
          { id: 'expenses' as const, label: t.expensesTab },
          { id: 'inventory' as const, label: t.inventoryTab },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeSubTab(tab.id)}
            className={`flex-1 sm:flex-none min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              subTab === tab.id ? 'bg-white text-[#183153] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#168B68] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* ==================== SALES & BILLING TAB ==================== */}
      {subTab === 'pos' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Product Picker */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-bold text-[#183153]">{t.selectProducts}</h2>
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    placeholder={language === 'hi' ? 'नाम या बारकोड से खोजें...' : 'Search product or SKU...'}
                    className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                  />
                </div>
              </div>

              {data.products.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-slate-500">
                    {language === 'hi'
                      ? 'बिल बनाने के लिए पहले अपना पहला उत्पाद जोड़ें।'
                      : 'Add your first product in Stock & Products to start billing.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSubTab('inventory');
                      openProductModal();
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#168B68] text-white text-sm font-semibold"
                  >
                    {t.addProduct}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
                  {filteredPosProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={p.stock <= 0}
                      onClick={() => addToCart(p)}
                      className="min-h-[68px] p-3 rounded-xl border border-slate-200 hover:border-[#168B68] bg-white text-left flex items-center justify-between gap-3 transition-colors disabled:opacity-50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-[#183153]/5 text-[#183153] font-bold text-sm flex items-center justify-center shrink-0">
                            {p.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#183153] truncate">{p.name}</p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {p.stock} {p.unit} · {p.sku}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-bold font-mono tabular-nums text-[#168B68] shrink-0">
                        {formatINR(p.sellingPrice)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Cart & Checkout */}
            <form onSubmit={handleCompleteSale} className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <h2 className="text-base font-bold text-[#183153]">{t.cartItems}</h2>

              {cart.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  {language === 'hi' ? 'उत्पाद चुनने के लिए बाईं ओर टैप करें।' : 'Tap products to add them to the bill.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                  {cart.map(({ product, qty }) => (
                    <div key={product.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#183153] truncate">{product.name}</p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {formatINR(product.sellingPrice)} × {qty}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.id, -1)}
                          className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-sm font-mono font-semibold tabular-nums">{qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.id, 1)}
                          className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="w-20 text-right text-sm font-bold font-mono tabular-nums text-[#183153]">
                        {formatINR(product.sellingPrice * qty)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">{t.discount}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">{t.paymentMethod}</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                  >
                    <option value="cash">{t.cash}</option>
                    <option value="upi">{t.upi}</option>
                    <option value="credit">{t.credit}</option>
                    <option value="bank">{t.bank}</option>
                    <option value="card">{t.card}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.selectCustomer} {paymentMethod === 'credit' ? '*' : ''}
                </label>
                <select
                  value={customerId}
                  required={paymentMethod === 'credit'}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                >
                  <option value="">{t.walkInCustomer}</option>
                  {data.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.mobile})
                    </option>
                  ))}
                </select>
              </div>

              {!customerId && (
                <div>
                  <input
                    type="text"
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder={language === 'hi' ? 'ग्राहक का नाम (वैकल्पिक)' : 'Customer name (optional)'}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                  />
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>{t.subtotal}</span>
                  <span className="font-mono tabular-nums">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>{t.discount}</span>
                  <span className="font-mono tabular-nums">-{formatINR(discountNum)}</span>
                </div>
                <div className="flex justify-between font-bold text-base text-[#183153] pt-1 border-t border-slate-200">
                  <span>{t.grandTotal}</span>
                  <span className="font-mono tabular-nums text-[#168B68]">{formatINR(grandTotal)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || cart.length === 0}
                className="w-full min-h-[48px] rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <FileText className="w-4 h-4" />
                <span>{t.completeSale}</span>
              </button>
            </form>
          </div>

          {/* Sales History */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-base font-bold text-[#183153] mb-4">{t.salesHistory}</h2>
            {data.sales.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                {language === 'hi' ? 'अभी तक कोई बिक्री दर्ज नहीं हुई है।' : 'No sales recorded yet.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.sales.map((sale) => (
                  <div key={sale.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#183153] font-mono">{sale.invoiceNumber}</span>
                        <span className="text-sm font-semibold text-slate-800">{sale.customerName}</span>
                        <span className="text-xs text-slate-500">
                          · {sale.paymentMethod.toUpperCase()} ·{' '}
                          <span
                            className={
                              sale.paymentStatus === 'verified'
                                ? 'text-[#168B68] font-semibold'
                                : sale.paymentStatus === 'credit'
                                ? 'text-[#183153] font-semibold'
                                : 'text-amber-700 font-semibold'
                            }
                          >
                            {sale.paymentStatus === 'verified'
                              ? t.verified
                              : sale.paymentStatus === 'credit'
                              ? t.creditSale
                              : t.pendingVerification}
                          </span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {sale.items.length} items · {formatDateTime(sale.createdAt, language)}
                        {sale.paymentReference ? ` · Ref: ${sale.paymentReference}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold font-mono tabular-nums text-[#183153] mr-2">
                        {formatINR(sale.totalAmount)}
                      </span>
                      {sale.paymentStatus === 'pending' && (
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyTargetSale(sale);
                            setVerifyRef('');
                          }}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-1.5 hover:bg-amber-100"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{t.verifyPayment}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveInvoice(sale)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#183153] hover:bg-slate-50"
                      >
                        {t.invoice}
                      </button>
                      <button
                        type="button"
                        onClick={() => shareInvoiceWhatsApp(sale)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#168B68]/10 text-[#168B68] text-xs font-semibold flex items-center gap-1 hover:bg-[#168B68]/15"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== EXPENSES TAB ==================== */}
      {subTab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveExpense} className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-[#183153]">
              {editingExpense ? t.editExpense : t.addExpense}
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t.expenseCategory}</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.amount}</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.date}</label>
                <input
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t.notes}</label>
              <input
                type="text"
                value={expNotes}
                onChange={(e) => setExpNotes(e.target.value)}
                placeholder={language === 'hi' ? 'विवरण लिखें...' : 'Optional notes...'}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 min-h-[44px] rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white text-sm font-semibold transition-colors"
              >
                {t.saveExpense}
              </button>
              {editingExpense && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingExpense(null);
                    setExpAmount('');
                    setExpNotes('');
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700"
                >
                  {t.cancel}
                </button>
              )}
            </div>
          </form>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-base font-bold text-[#183153] mb-4">{t.expenseReport}</h2>
            {data.expenses.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                {language === 'hi' ? 'अभी कोई खर्च दर्ज नहीं है।' : 'No expenses recorded yet.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.expenses.map((exp) => (
                  <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#183153]">{exp.category}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {formatDateShort(exp.date, language)}
                        {exp.notes ? ` · ${exp.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold font-mono tabular-nums text-amber-700 mr-2">
                        {formatINR(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExpense(exp);
                          setExpCategory(exp.category);
                          setExpAmount(String(exp.amount));
                          setExpDate(exp.date);
                          setExpNotes(exp.notes);
                        }}
                        className="w-10 h-10 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
                        aria-label={t.edit}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteExpenseTarget(exp)}
                        className="w-10 h-10 rounded-lg border border-slate-200 flex items-center justify-center text-red-600 hover:bg-red-50"
                        aria-label={t.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== STOCK & PRODUCTS TAB ==================== */}
      {subTab === 'inventory' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder={language === 'hi' ? 'उत्पाद या SKU खोजें...' : 'Search products or SKU...'}
                  className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>
              {inventoryLowOnly && onClearInventoryFilter && (
                <button
                  type="button"
                  onClick={onClearInventoryFilter}
                  className="min-h-[44px] px-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{language === 'hi' ? 'कम स्टॉक फिल्टर हटाएँ' : 'Clear Low Stock Filter'}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => openProductModal()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white text-sm font-semibold flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addProduct}</span>
            </button>
          </div>

          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {filteredInventory.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {language === 'hi' ? 'कोई उत्पाद नहीं मिला।' : 'No matching products found.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredInventory.map((p) => {
                  const isLow = p.stock <= p.lowStockThreshold;
                  return (
                    <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-slate-100 text-[#183153] flex items-center justify-center shrink-0">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-[#183153] truncate">{p.name}</p>
                            {isLow && (
                              <span className="text-xs font-semibold text-red-600 flex items-center gap-1 shrink-0">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {language === 'hi' ? 'कम स्टॉक' : 'Low'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {p.sku} · {p.category} · {language === 'hi' ? 'खरीद' : 'Buy'}: {formatINR(p.purchasePrice)} ·{' '}
                            {language === 'hi' ? 'बिक्री' : 'Sell'}: {formatINR(p.sellingPrice)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span
                          className={`text-sm font-bold font-mono tabular-nums mr-2 ${
                            isLow ? 'text-red-600' : 'text-[#168B68]'
                          }`}
                        >
                          {p.stock} {p.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAdjustTarget(p);
                            setAdjustDelta('10');
                          }}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#183153] hover:bg-slate-50"
                        >
                          {t.adjustStock}
                        </button>
                        <button
                          type="button"
                          onClick={() => openProductModal(p)}
                          className="w-10 h-10 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
                          aria-label={t.edit}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="w-10 h-10 rounded-lg border border-slate-200 flex items-center justify-center text-red-600 hover:bg-red-50"
                          aria-label={t.delete}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== MODALS ==================== */}
      {/* Digital Invoice Modal */}
      {activeInvoice && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#183153]">{user.shopName}</h3>
                <p className="text-xs text-slate-500">{user.shopAddress}</p>
              </div>
              <button type="button" onClick={() => setActiveInvoice(null)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center no-print">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-between text-xs text-slate-600">
              <div>
                <p className="font-semibold text-[#183153]">{activeInvoice.invoiceNumber}</p>
                <p>{formatDateTime(activeInvoice.createdAt, language)}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-[#183153]">{activeInvoice.customerName}</p>
                <p>
                  {activeInvoice.paymentMethod.toUpperCase()} · {activeInvoice.paymentStatus}
                </p>
              </div>
            </div>

            <div className="border-y border-slate-200 py-3 space-y-2 text-sm">
              {activeInvoice.items.map((item, idx) => (
                <div key={idx} className="flex justify-between gap-2">
                  <span>
                    {item.productName} × {item.qty}
                  </span>
                  <span className="font-mono tabular-nums font-medium">{formatINR(item.total)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>{t.subtotal}</span>
                <span className="font-mono tabular-nums">{formatINR(activeInvoice.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{t.discount}</span>
                <span className="font-mono tabular-nums">-{formatINR(activeInvoice.discount)}</span>
              </div>
              <div className="flex justify-between font-bold text-base text-[#183153] pt-1">
                <span>{t.grandTotal}</span>
                <span className="font-mono tabular-nums text-[#168B68]">{formatINR(activeInvoice.totalAmount)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-sm font-semibold text-[#183153] flex items-center justify-center gap-2 hover:bg-slate-50"
              >
                <Printer className="w-4 h-4" />
                <span>{t.printPdf}</span>
              </button>
              <button
                type="button"
                onClick={() => shareInvoiceWhatsApp(activeInvoice)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#168B68] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#116E52]"
              >
                <Share2 className="w-4 h-4" />
                <span>WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gateway Payment Verification Modal */}
      {verifyTargetSale && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleVerifySalePayment} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#183153]">{t.verifyPayment}</h3>
              <button type="button" onClick={() => setVerifyTargetSale(null)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              {language === 'hi'
                ? `इनवॉइस ${verifyTargetSale.invoiceNumber} (${formatINR(verifyTargetSale.totalAmount)}) की पुष्टि के लिए बैंक/UPI UTR या गेटवे रेफरेंस नंबर दर्ज करें।`
                : `Enter the verified bank/UPI UTR or payment gateway reference ID for ${verifyTargetSale.invoiceNumber} (${formatINR(verifyTargetSale.totalAmount)}).`}
            </p>
            <input
              type="text"
              required
              minLength={6}
              value={verifyRef}
              onChange={(e) => setVerifyRef(e.target.value)}
              placeholder="e.g. UTR419283746512"
              className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#168B68]"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white text-sm font-semibold"
            >
              {t.confirmGatewayPayment}
            </button>
          </form>
        </div>
      )}

      {/* Delete Expense Confirmation */}
      {deleteExpenseTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#183153]">{t.deleteConfirm}</h3>
            <p className="text-sm text-slate-600">
              {deleteExpenseTarget.category} · {formatINR(deleteExpenseTarget.amount)}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteExpenseTarget(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-sm font-semibold"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={confirmDeleteExpense}
                className="flex-1 min-h-[44px] rounded-xl bg-red-600 text-white text-sm font-semibold"
              >
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {showProductForm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSaveProduct} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#183153]">
                {editingProduct ? t.edit : t.addProduct}
              </h3>
              <button type="button" onClick={() => setShowProductForm(false)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t.productName}</label>
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.skuBarcode}</label>
                <input
                  type="text"
                  value={prodSku}
                  onChange={(e) => setProdSku(e.target.value)}
                  placeholder="Auto SKU"
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.unit}</label>
                <input
                  type="text"
                  value={prodUnit}
                  onChange={(e) => setProdUnit(e.target.value)}
                  placeholder="pcs / kg / box"
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.purchasePrice}</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={prodPurchase}
                  onChange={(e) => setProdPurchase(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.sellingPrice}</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={prodSelling}
                  onChange={(e) => setProdSelling(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.availableStock}</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={prodStock}
                  onChange={(e) => setProdStock(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.lowStockLimit}</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={prodLowAt}
                  onChange={(e) => setProdLowAt(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {language === 'hi' ? 'उत्पाद फोटो (वैकल्पिक)' : 'Product Image (Optional)'}
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-[#183153] file:font-semibold"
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

      {/* Stock Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#183153]">{t.adjustStock}</h3>
              <button type="button" onClick={() => setAdjustTarget(null)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              {adjustTarget.name} · {language === 'hi' ? 'वर्तमान' : 'Current'}: <strong className="font-mono">{adjustTarget.stock}</strong> {adjustTarget.unit}
            </p>
            <input
              type="number"
              min="1"
              value={adjustDelta}
              onChange={(e) => setAdjustDelta(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAdjustStock(-1)}
                className="min-h-[44px] rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm font-semibold"
              >
                - {language === 'hi' ? 'कम करें' : 'Reduce'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAdjustStock(1)}
                className="min-h-[44px] rounded-xl bg-[#168B68] text-white text-sm font-semibold"
              >
                + {language === 'hi' ? 'जोड़ें' : 'Restock'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

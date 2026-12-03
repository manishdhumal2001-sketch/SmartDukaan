import { useEffect, useMemo, useState } from 'react';
import {
  ShoppingCart,
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  Download,
  CheckCircle2,
  Loader2,
  Receipt,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDateTime } from '../utils/format';
import { downloadInvoicePdf } from '../utils/invoicePdf';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';

export default function PosPage() {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [recentSales, setRecentSales] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [discountType, setDiscountType] = useState('amount');
  const [discountValue, setDiscountValue] = useState('0');
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstPercent, setGstPercent] = useState('5');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState(null);

  const { shop, t, refreshUnreadCount } = useAuth();
  const { showToast } = useToast();

  const loadPosData = async () => {
    setLoading(true);
    try {
      const [prodRes, custRes, salesRes] = await Promise.all([
        api.get('/products'),
        api.get('/customers'),
        api.get('/sales', { params: { limit: 10 } }),
      ]);
      setProducts(prodRes.data.products || []);
      setCustomers(custRes.data.customers || []);
      setRecentSales(salesRes.data.sales || []);
      if (shop?.defaultGstPercent) {
        setGstPercent(String(shop.defaultGstPercent));
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['all', ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      }
      return true;
    });
  }, [products, selectedCategory, search]);

  const addToCart = (product) => {
    if (product.quantity <= 0) {
      showToast(`"${product.name}" is out of stock!`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product._id);
      if (existing) {
        if (existing.quantity + 1 > product.quantity) {
          showToast(`Only ${product.quantity} ${product.unit} available for "${product.name}".`, 'error');
          return prev;
        }
        return prev.map((item) =>
          item.productId === product._id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          sku: product.sku,
          sellingPrice: product.sellingPrice,
          unit: product.unit,
          maxStock: product.quantity,
          quantity: 1,
        },
      ];
    });
  };

  const updateCartQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const next = item.quantity + delta;
          if (next > item.maxStock) {
            showToast(`Max available stock is ${item.maxStock} ${item.unit}.`, 'error');
            return item;
          }
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.sellingPrice * item.quantity, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    const val = Math.max(0, Number(discountValue) || 0);
    if (discountType === 'percent') {
      return Math.min((subtotal * Math.min(val, 100)) / 100, subtotal);
    }
    return Math.min(val, subtotal);
  }, [subtotal, discountType, discountValue]);

  const taxable = Math.max(0, subtotal - discountAmount);
  const gstAmount = gstEnabled ? (taxable * Math.max(0, Number(gstPercent) || 0)) / 100 : 0;
  const grandTotal = Number((taxable + gstAmount).toFixed(2));

  const handleCheckout = async () => {
    if (cart.length === 0) {
      showToast('Add products to the bill first.', 'error');
      return;
    }
    if (paymentMethod === 'Udhar' && !customerId) {
      showToast('Please select a customer for Udhar billing.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
        customerId: customerId || null,
        discountType,
        discountValue: Number(discountValue) || 0,
        gstEnabled,
        gstPercent: gstEnabled ? Number(gstPercent) || 0 : 0,
        paymentMethod,
        amountPaid:
          paymentMethod === 'Udhar'
            ? Number(amountPaid) || 0
            : grandTotal,
      };

      const { data } = await api.post('/sales', payload);
      showToast(data.message);
      setActiveInvoice(data.sale);
      setCart([]);
      setDiscountValue('0');
      setAmountPaid('');
      setCustomerId('');
      setPaymentMethod('Cash');
      await loadPosData();
      refreshUnreadCount();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t.pos.title}</h1>
        <p className="text-sm text-slate-500">Fast retail checkout with automatic inventory deduction & PDF invoices</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Product Picker */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.pos.searchProduct}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    selectedCategory === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat === 'all' ? t.common.all : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredProducts.map((prod) => {
              const outOfStock = prod.quantity <= 0;
              return (
                <button
                  key={prod._id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(prod)}
                  className={`text-left bg-white rounded-2xl border p-4 transition-all ${
                    outOfStock
                      ? 'border-slate-200 opacity-55 cursor-not-allowed'
                      : 'border-slate-200 hover:border-emerald-500 hover:shadow-md active:scale-[0.99]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-mono text-slate-400">{prod.sku}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        outOfStock
                          ? 'bg-red-100 text-red-700'
                          : prod.quantity <= prod.lowStockThreshold
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {outOfStock ? 'Out' : `${prod.quantity} ${prod.unit}`}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-900 text-sm mt-2 line-clamp-2 min-h-[2.5rem]">
                    {prod.name}
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-base font-bold text-emerald-700 tabular-nums">
                      {formatINR(prod.sellingPrice)}
                    </span>
                    {!outOfStock && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                        <Plus className="w-3.5 h-3.5" /> Add
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Current Bill / Cart */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 sticky top-20">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-emerald-600" />
              <span>{t.pos.cart}</span>
            </h2>
            <span className="text-xs font-semibold text-slate-500">{cart.length} item(s)</span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t.pos.customer}</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">{t.pos.walkIn}</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.mobile}) {c.totalCreditBalance > 0 ? `• Udhar: ${formatINR(c.totalCreditBalance)}` : ''}
                </option>
              ))}
            </select>
          </div>

          {cart.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
              {t.pos.emptyCart}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 truncate">{item.name}</div>
                    <div className="text-xs text-slate-500">
                      {formatINR(item.sellingPrice)} × {item.quantity} {item.unit}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, -1)}
                      className="p-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-bold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, 1)}
                      className="p-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-sm font-bold text-slate-900 tabular-nums w-20 text-right">
                    {formatINR(item.sellingPrice * item.quantity)}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId)}
                    className="p-1 text-slate-400 hover:text-red-600"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Discount & GST */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">{t.pos.discount}</label>
              <div className="flex">
                <input
                  type="number"
                  min="0"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-l-xl border border-slate-300 text-sm"
                />
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value)}
                  className="px-2 py-1.5 rounded-r-xl border border-l-0 border-slate-300 bg-slate-50 text-xs font-semibold"
                >
                  <option value="amount">₹</option>
                  <option value="percent">%</option>
                </select>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1">
                <input
                  type="checkbox"
                  checked={gstEnabled}
                  onChange={(e) => setGstEnabled(e.target.checked)}
                  className="rounded text-emerald-600"
                />
                <span>{t.pos.applyGst} (%)</span>
              </label>
              <input
                type="number"
                min="0"
                max="28"
                disabled={!gstEnabled}
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">{t.pos.paymentMethod}</label>
            <div className="grid grid-cols-5 gap-1.5">
              {['Cash', 'UPI', 'Card', 'Udhar', 'Other'].map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                    paymentMethod === method
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
            {paymentMethod === 'Udhar' && (
              <div className="mt-2.5">
                <label className="block text-xs font-semibold text-amber-800 mb-1">
                  Upfront Partial Payment (₹) — Remaining goes to Khata
                </label>
                <input
                  type="number"
                  min="0"
                  max={grandTotal}
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-1.5 rounded-xl border border-amber-300 text-sm bg-amber-50/40"
                />
              </div>
            )}
          </div>

          {/* Totals */}
          <div className="bg-slate-50 rounded-xl p-3.5 space-y-1.5 text-sm border border-slate-100">
            <div className="flex justify-between text-slate-600">
              <span>{t.pos.subtotal}</span>
              <span className="tabular-nums">{formatINR(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="tabular-nums">- {formatINR(discountAmount)}</span>
              </div>
            )}
            {gstEnabled && (
              <div className="flex justify-between text-slate-600">
                <span>GST ({gstPercent}%)</span>
                <span className="tabular-nums">+ {formatINR(gstAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-slate-900 pt-1.5 border-t border-slate-200">
              <span>{t.pos.grandTotal}</span>
              <span className="text-emerald-700 tabular-nums">{formatINR(grandTotal)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting || cart.length === 0}
            onClick={handleCheckout}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-colors"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{t.pos.completeSale}</span>
          </button>
        </div>
      </div>

      {/* Recent Invoices */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
          <Receipt className="w-4 h-4 text-emerald-600" />
          <span>Recent Invoices</span>
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500 border-b border-slate-100">
              <tr>
                <th className="py-2 font-semibold">Invoice #</th>
                <th className="py-2 font-semibold">Customer</th>
                <th className="py-2 font-semibold">Method</th>
                <th className="py-2 font-semibold">Date</th>
                <th className="py-2 font-semibold text-right">Total</th>
                <th className="py-2 font-semibold text-right">Invoice Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentSales.map((sale) => (
                <tr key={sale._id} className="hover:bg-slate-50">
                  <td className="py-2.5 font-semibold text-slate-900">{sale.invoiceNumber}</td>
                  <td className="py-2.5 text-slate-700">{sale.customerName}</td>
                  <td className="py-2.5 text-xs font-semibold">{sale.paymentMethod}</td>
                  <td className="py-2.5 text-xs text-slate-500">{formatDateTime(sale.saleDate)}</td>
                  <td className="py-2.5 text-right font-bold tabular-nums">{formatINR(sale.totalAmount)}</td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveInvoice(sale)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                      >
                        View / Print
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadInvoicePdf(sale, shop)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-700"
                      >
                        PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Modal */}
      <Modal
        open={Boolean(activeInvoice)}
        onClose={() => setActiveInvoice(null)}
        title={activeInvoice ? `Invoice ${activeInvoice.invoiceNumber}` : ''}
        maxWidth="max-w-2xl"
      >
        {activeInvoice && (
          <div className="space-y-4">
            <div id="printable-invoice" className="border border-slate-200 rounded-xl p-5 bg-white space-y-4">
              <div className="flex justify-between items-start border-b border-slate-200 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{shop?.name}</h3>
                  <p className="text-xs text-slate-500">{shop?.address}</p>
                  {shop?.phone && <p className="text-xs text-slate-500">Ph: {shop.phone}</p>}
                  {shop?.gstNumber && <p className="text-xs text-slate-500">GSTIN: {shop.gstNumber}</p>}
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-emerald-700">INVOICE</div>
                  <div className="text-sm font-semibold">{activeInvoice.invoiceNumber}</div>
                  <div className="text-xs text-slate-500">{formatDateTime(activeInvoice.saleDate)}</div>
                </div>
              </div>

              <div className="flex justify-between text-xs text-slate-700">
                <div>
                  <span className="font-semibold">Customer:</span> {activeInvoice.customerName}
                  {activeInvoice.customerMobile ? ` (${activeInvoice.customerMobile})` : ''}
                </div>
                <div>
                  <span className="font-semibold">Payment:</span> {activeInvoice.paymentMethod}
                </div>
              </div>

              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-y border-slate-200">
                  <tr>
                    <th className="py-2 px-2 text-left">Item</th>
                    <th className="py-2 px-2 text-right">Qty</th>
                    <th className="py-2 px-2 text-right">Rate</th>
                    <th className="py-2 px-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeInvoice.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-2 font-medium">{it.name}</td>
                      <td className="py-2 px-2 text-right">{it.quantity} {it.unit}</td>
                      <td className="py-2 px-2 text-right">{formatINR(it.sellingPrice)}</td>
                      <td className="py-2 px-2 text-right font-semibold">{formatINR(it.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-t border-slate-200 pt-3 space-y-1 text-xs text-right">
                <div>Subtotal: {formatINR(activeInvoice.subtotal)}</div>
                {activeInvoice.discountAmount > 0 && (
                  <div>Discount: - {formatINR(activeInvoice.discountAmount)}</div>
                )}
                {activeInvoice.gstEnabled && (
                  <div>GST ({activeInvoice.gstPercent}%): + {formatINR(activeInvoice.gstAmount)}</div>
                )}
                <div className="text-base font-bold text-slate-900 pt-1">
                  Grand Total: {formatINR(activeInvoice.totalAmount)}
                </div>
                {activeInvoice.creditAmount > 0 && (
                  <div className="text-amber-700 font-semibold">
                    Udhar Balance Added: {formatINR(activeInvoice.creditAmount)}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50"
              >
                <Printer className="w-4 h-4" />
                <span>{t.common.print}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadInvoicePdf(activeInvoice, shop)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>{t.common.downloadPdf}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

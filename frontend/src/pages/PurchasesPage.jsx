import { useEffect, useState } from 'react';
import { ClipboardList, Plus, Trash2, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDate } from '../utils/format';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [supplierId, setSupplierId] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [items, setItems] = useState([{ productId: '', quantity: '10', costPrice: '' }]);
  const [amountPaid, setAmountPaid] = useState('');
  const [saving, setSaving] = useState(false);

  const { t, refreshUnreadCount } = useAuth();
  const { showToast } = useToast();

  const loadData = async () => {
    setLoading(true);
    try {
      const [purRes, supRes, prodRes] = await Promise.all([
        api.get('/purchases'),
        api.get('/suppliers'),
        api.get('/products'),
      ]);
      setPurchases(purRes.data.purchases || []);
      setSuppliers(supRes.data.suppliers || []);
      setProducts(prodRes.data.products || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalPurchaseAmount = items.reduce(
    (s, it) => s + (Number(it.quantity) || 0) * (Number(it.costPrice) || 0),
    0
  );

  const handleProductPick = (idx, productId) => {
    const prod = products.find((p) => p._id === productId);
    setItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? { ...row, productId, costPrice: prod ? String(prod.purchasePrice) : row.costPrice }
          : row
      )
    );
  };

  const handleCreatePurchase = async (e) => {
    e.preventDefault();
    const validItems = items.filter((i) => i.productId && Number(i.quantity) > 0);
    if (!supplierId || validItems.length === 0) {
      showToast('Select a supplier and at least one product.', 'error');
      return;
    }

    setSaving(true);
    try {
      await api.post('/purchases', {
        supplierId,
        referenceNumber,
        items: validItems.map((i) => ({
          productId: i.productId,
          quantity: Number(i.quantity),
          costPrice: Number(i.costPrice),
        })),
        amountPaid: amountPaid === '' ? totalPurchaseAmount : Number(amountPaid),
      });
      showToast('Purchase recorded and inventory stock increased!');
      setModalOpen(false);
      setSupplierId('');
      setReferenceNumber('');
      setItems([{ productId: '', quantity: '10', costPrice: '' }]);
      setAmountPaid('');
      loadData();
      refreshUnreadCount();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePayRemaining = async (purchase) => {
    const remaining = Number((purchase.totalAmount - purchase.amountPaid).toFixed(2));
    const input = window.prompt(`Enter payment amount (Max ₹${remaining}):`, String(remaining));
    if (!input) return;
    try {
      await api.patch(`/purchases/${purchase._id}/pay`, { amount: Number(input) });
      showToast('Supplier payment recorded!');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.nav.purchases}</h1>
          <p className="text-sm text-slate-500">Record supplier restock bills and automatically replenish inventory</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Record Stock Purchase</span>
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : purchases.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No purchases recorded"
          description="Record wholesale stock purchases to update product inventory automatically."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Date</th>
                  <th className="text-left px-4 py-3 font-semibold">Supplier</th>
                  <th className="text-left px-4 py-3 font-semibold">Ref #</th>
                  <th className="text-left px-4 py-3 font-semibold">Items</th>
                  <th className="text-right px-4 py-3 font-semibold">Total</th>
                  <th className="text-right px-4 py-3 font-semibold">Paid</th>
                  <th className="text-left px-4 py-3 font-semibold">Status</th>
                  <th className="text-right px-4 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(p.purchaseDate)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{p.supplierName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.referenceNumber || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.items.map((it) => `${it.name} (${it.quantity})`).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{formatINR(p.totalAmount)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                      {formatINR(p.amountPaid)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          p.paymentStatus === 'Paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.paymentStatus !== 'Paid' && (
                        <button
                          type="button"
                          onClick={() => handlePayRemaining(p)}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                        >
                          Pay Due
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Stock Purchase"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreatePurchase} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier *</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                required
              >
                <option value="">Select supplier...</option>
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} {s.companyName ? `(${s.companyName})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bill / Challan Ref #</label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. SUP-2026-01"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-700">Purchased Products</label>
              <button
                type="button"
                onClick={() => setItems([...items, { productId: '', quantity: '10', costPrice: '' }])}
                className="text-xs font-semibold text-emerald-600"
              >
                + Add Item Row
              </button>
            </div>
            {items.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={row.productId}
                  onChange={(e) => handleProductPick(idx, e.target.value)}
                  className="col-span-6 px-2.5 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  required
                >
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} (Stock: {p.quantity})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={row.quantity}
                  onChange={(e) =>
                    setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, quantity: e.target.value } : r)))
                  }
                  placeholder="Qty"
                  className="col-span-2 px-2.5 py-2 rounded-xl border border-slate-300 text-xs"
                  required
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={row.costPrice}
                  onChange={(e) =>
                    setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, costPrice: e.target.value } : r)))
                  }
                  placeholder="Cost ₹"
                  className="col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 text-xs"
                  required
                />
                <button
                  type="button"
                  onClick={() => items.length > 1 && setItems(items.filter((_, i) => i !== idx))}
                  className="col-span-1 text-slate-400 hover:text-red-600 flex justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <div className="text-xs text-slate-500">Total Purchase Bill</div>
              <div className="text-lg font-bold text-slate-900 tabular-nums">
                {formatINR(totalPurchaseAmount)}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Paid Now (₹)
              </label>
              <input
                type="number"
                min="0"
                max={totalPurchaseAmount}
                step="0.01"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                placeholder={String(totalPurchaseAmount)}
                className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-sm bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Purchase</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

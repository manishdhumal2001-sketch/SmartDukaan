import { useEffect, useState } from 'react';
import { Boxes, AlertTriangle, Clock, Plus, Minus, Search } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDate } from '../utils/format';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function InventoryPage() {
  const [products, setProducts] = useState([]);
  const [filterStatus, setFilterStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const { t, refreshUnreadCount } = useAuth();
  const { showToast } = useToast();

  const loadInventory = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/products', {
        params: {
          q: search || undefined,
          stockStatus: filterStatus !== 'all' ? filterStatus : undefined,
        },
      });
      setProducts(data.products || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(loadInventory, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, filterStatus]);

  const adjustStock = async (product, delta) => {
    try {
      const { data } = await api.patch(`/products/${product._id}/stock`, { adjustment: delta });
      setProducts((prev) => prev.map((p) => (p._id === product._id ? data.product : p)));
      refreshUnreadCount();
      showToast(`Stock updated for ${product.name}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const totalUnits = products.reduce((s, p) => s + p.quantity, 0);
  const totalStockValue = products.reduce((s, p) => s + p.quantity * p.purchasePrice, 0);
  const lowCount = products.filter((p) => p.quantity > 0 && p.quantity <= p.lowStockThreshold).length;
  const outCount = products.filter((p) => p.quantity <= 0).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t.nav.inventory}</h1>
        <p className="text-sm text-slate-500">Live stock levels, valuation, quick stock adjustments & expiry tracking</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Stock Valuation (Cost)" value={formatINR(totalStockValue)} icon={Boxes} tone="navy" />
        <StatCard title="Total Units on Shelf" value={totalUnits} icon={Boxes} tone="emerald" />
        <StatCard
          title="Low Stock Items"
          value={lowCount}
          icon={AlertTriangle}
          tone={lowCount > 0 ? 'amber' : 'emerald'}
          onClick={() => setFilterStatus('low')}
        />
        <StatCard
          title="Out of Stock"
          value={outCount}
          icon={Clock}
          tone={outCount > 0 ? 'red' : 'emerald'}
          onClick={() => setFilterStatus('out')}
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter inventory by name or SKU..."
            className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: 'All Stock' },
            { key: 'low', label: 'Low Stock' },
            { key: 'out', label: 'Out of Stock' },
            { key: 'expiring', label: 'Expiring (30d)' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStatus(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                filterStatus === tab.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : products.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No inventory items match this filter"
          description="Try switching filter tabs or add new products."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Product</th>
                  <th className="text-left px-4 py-3 font-semibold">Status</th>
                  <th className="text-right px-4 py-3 font-semibold">Threshold</th>
                  <th className="text-right px-4 py-3 font-semibold">Available</th>
                  <th className="text-left px-4 py-3 font-semibold">Expiry</th>
                  <th className="text-right px-4 py-3 font-semibold">Quick Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((prod) => {
                  const isOut = prod.quantity <= 0;
                  const isLow = prod.quantity > 0 && prod.quantity <= prod.lowStockThreshold;
                  return (
                    <tr key={prod._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{prod.name}</div>
                        <div className="text-xs text-slate-500">
                          {prod.sku} • {prod.category}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            isOut
                              ? 'bg-red-100 text-red-700'
                              : isLow
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600 tabular-nums">
                        {prod.lowStockThreshold} {prod.unit}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                        {prod.quantity} {prod.unit}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {prod.expiryDate ? formatDate(prod.expiryDate) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustStock(prod, -1)}
                            disabled={prod.quantity <= 0}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40"
                            title="Decrease by 1"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustStock(prod, 1)}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-emerald-50 text-emerald-700"
                            title="Add 1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustStock(prod, 10)}
                            className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                          >
                            +10
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

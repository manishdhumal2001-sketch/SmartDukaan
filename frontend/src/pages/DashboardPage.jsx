import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  TrendingUp,
  ReceiptIndianRupee,
  Wallet,
  Package,
  AlertTriangle,
  Users,
  BookOpen,
  ShoppingCart,
  Plus,
  ClipboardList,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatDate, formatDateTime } from '../utils/format';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { t, setUnreadNotifications } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get('/dashboard')
      .then((res) => {
        if (!active) return;
        setData(res.data);
        setUnreadNotifications(res.data?.stats?.unreadNotifications || 0);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setUnreadNotifications]);

  if (loading) return <LoadingSpinner label={t.common.loading} />;

  if (error) {
    return (
      <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm">
        {error}
      </div>
    );
  }

  const { stats, salesOverview, recentTransactions, topSellingProducts, lowStockAlerts, expiringAlerts } =
    data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.dashboard.title}</h1>
          <p className="text-sm text-slate-500">{t.dashboard.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/pos')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{t.common.quickBill}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t.nav.products}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/expenses')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
          >
            <ReceiptIndianRupee className="w-4 h-4 text-emerald-600" />
            <span>{t.nav.expenses}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/purchases')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
          >
            <ClipboardList className="w-4 h-4 text-slate-700" />
            <span>{t.nav.purchases}</span>
          </button>
        </div>
      </div>

      {/* 8 Core KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title={t.dashboard.salesToday}
          value={formatINR(stats.totalSalesToday)}
          icon={IndianRupee}
          tone="emerald"
          onClick={() => navigate('/pos')}
        />
        <StatCard
          title={t.dashboard.monthlyRevenue}
          value={formatINR(stats.totalMonthlyRevenue)}
          subtitle={`COGS: ${formatINR(stats.totalMonthlyCOGS)}`}
          icon={TrendingUp}
          tone="blue"
          onClick={() => navigate('/analytics')}
        />
        <StatCard
          title={t.dashboard.totalExpenses}
          value={formatINR(stats.totalExpenses)}
          icon={ReceiptIndianRupee}
          tone="amber"
          onClick={() => navigate('/expenses')}
        />
        <StatCard
          title={t.dashboard.estProfit}
          value={formatINR(stats.estimatedNetProfit)}
          subtitle="Revenue - COGS - Expenses"
          icon={Wallet}
          tone={stats.estimatedNetProfit >= 0 ? 'emerald' : 'red'}
          onClick={() => navigate('/analytics')}
        />
        <StatCard
          title={t.dashboard.totalProducts}
          value={stats.totalProducts}
          icon={Package}
          tone="navy"
          onClick={() => navigate('/products')}
        />
        <StatCard
          title={t.dashboard.lowStock}
          value={stats.lowStockProductsCount}
          icon={AlertTriangle}
          tone={stats.lowStockProductsCount > 0 ? 'red' : 'emerald'}
          onClick={() => navigate('/inventory')}
        />
        <StatCard
          title={t.dashboard.totalCustomers}
          value={stats.totalCustomers}
          icon={Users}
          tone="navy"
          onClick={() => navigate('/customers')}
        />
        <StatCard
          title={t.dashboard.pendingUdhar}
          value={formatINR(stats.pendingCustomerPayments)}
          icon={BookOpen}
          tone={stats.pendingCustomerPayments > 0 ? 'amber' : 'emerald'}
          onClick={() => navigate('/khata')}
        />
      </div>

      {/* Sales Overview Chart + Top Selling Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">{t.dashboard.salesOverview}</h2>
            <span className="text-xs text-slate-500">Last 14 days</span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesOverview}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f172a" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0f172a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#revGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  name="Est. Profit"
                  stroke="#0f172a"
                  strokeWidth={2}
                  fill="url(#profGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col">
          <h2 className="text-base font-bold text-slate-900 mb-4">{t.dashboard.topSelling}</h2>
          {topSellingProducts.length === 0 ? (
            <p className="text-sm text-slate-500 my-auto text-center py-8">{t.common.noData}</p>
          ) : (
            <div className="space-y-3">
              {topSellingProducts.map((item, idx) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{item.name}</div>
                      <div className="text-xs text-slate-500">{item.quantitySold} sold</div>
                    </div>
                  </div>
                  <div className="text-sm font-bold text-emerald-700 tabular-nums shrink-0">
                    {formatINR(item.revenue)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions + Low Stock & Expiry Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">{t.dashboard.recentTransactions}</h2>
            <button
              type="button"
              onClick={() => navigate('/pos')}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              Open POS →
            </button>
          </div>
          {recentTransactions.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">{t.common.noData}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                    <th className="pb-2.5 font-semibold">Invoice</th>
                    <th className="pb-2.5 font-semibold">Customer</th>
                    <th className="pb-2.5 font-semibold">Payment</th>
                    <th className="pb-2.5 font-semibold">Date</th>
                    <th className="pb-2.5 font-semibold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentTransactions.map((sale) => (
                    <tr key={sale._id} className="hover:bg-slate-50">
                      <td className="py-2.5 font-semibold text-slate-900">{sale.invoiceNumber}</td>
                      <td className="py-2.5 text-slate-700">{sale.customerName}</td>
                      <td className="py-2.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                            sale.paymentMethod === 'Udhar'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {sale.paymentMethod}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-500 text-xs">{formatDateTime(sale.saleDate)}</td>
                      <td className="py-2.5 text-right font-bold text-slate-900 tabular-nums">
                        {formatINR(sale.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>{t.dashboard.lowStockAlerts}</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('/inventory')}
                className="text-xs font-semibold text-emerald-600"
              >
                Manage
              </button>
            </div>
            {lowStockAlerts.length === 0 ? (
              <p className="text-sm text-emerald-700 bg-emerald-50 rounded-xl p-3">
                All products are well stocked!
              </p>
            ) : (
              <div className="space-y-2">
                {lowStockAlerts.map((prod) => (
                  <div
                    key={prod._id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 text-sm"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-slate-900 truncate">{prod.name}</div>
                      <div className="text-xs text-slate-500">{prod.sku}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold shrink-0 ${
                        prod.quantity <= 0 ? 'bg-red-100 text-red-700' : 'bg-amber-200 text-amber-900'
                      }`}
                    >
                      {prod.quantity} {prod.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-red-500" />
              <span>{t.dashboard.expiryAlerts}</span>
            </h2>
            {expiringAlerts.length === 0 ? (
              <p className="text-sm text-slate-500">No products expiring within 30 days.</p>
            ) : (
              <div className="space-y-2">
                {expiringAlerts.map((prod) => (
                  <div
                    key={prod._id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-red-50/70 border border-red-200/70 text-sm"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-slate-900 truncate">{prod.name}</div>
                      <div className="text-xs text-slate-500">Stock: {prod.quantity} {prod.unit}</div>
                    </div>
                    <span className="text-xs font-semibold text-red-700 shrink-0">
                      {formatDate(prod.expiryDate)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

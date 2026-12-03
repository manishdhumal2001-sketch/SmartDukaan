import { useEffect, useState } from 'react';
import { BarChart3, TrendingUp, Wallet, ReceiptIndianRupee, ShoppingBag } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/format';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';

const PIE_COLORS = ['#059669', '#0f172a', '#0284c7', '#f59e0b', '#8b5cf6'];

export default function AnalyticsPage() {
  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const today = now.toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(firstOfMonth);
  const [endDate, setEndDate] = useState(today);
  const [period, setPeriod] = useState('daily');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const { t } = useAuth();
  const { showToast } = useToast();

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await api.get('/analytics', {
        params: { startDate, endDate, period },
      });
      setData(res.data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, period]);

  if (loading && !data) return <LoadingSpinner />;

  const summary = data?.summary || {
    totalRevenue: 0,
    totalCost: 0,
    totalExpenses: 0,
    estimatedNetProfit: 0,
    salesCount: 0,
    avgOrderValue: 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.nav.analytics}</h1>
          <p className="text-sm text-slate-500">
            Daily, weekly & monthly revenue, expenses, estimated profit & product performance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
          />
          <div className="flex gap-1 ml-1">
            {['daily', 'weekly', 'monthly'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize ${
                  period === p ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Revenue"
          value={formatINR(summary.totalRevenue)}
          subtitle={`${summary.salesCount} invoices • Avg ${formatINR(summary.avgOrderValue)}`}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          title="Cost of Goods Sold"
          value={formatINR(summary.totalCost)}
          icon={ShoppingBag}
          tone="navy"
        />
        <StatCard
          title="Recorded Expenses"
          value={formatINR(summary.totalExpenses)}
          icon={ReceiptIndianRupee}
          tone="amber"
        />
        <StatCard
          title="Estimated Net Profit"
          value={formatINR(summary.estimatedNetProfit)}
          subtitle="Revenue - COGS - Expenses"
          icon={Wallet}
          tone={summary.estimatedNetProfit >= 0 ? 'emerald' : 'red'}
        />
      </div>

      {/* Revenue vs Expense & Estimated Profit Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-4 capitalize">
            {period} Revenue & Expense Chart
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.timeSeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#059669" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-4 capitalize">
            {period} Estimated Profit Chart
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.timeSeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="profit"
                  name="Estimated Net Profit"
                  stroke="#0f172a"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Best-selling products + Payment method breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-600" />
            <span>Best-Selling Products</span>
          </h2>
          {(data?.bestSellingProducts || []).length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">No sales in selected date range.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.bestSellingProducts} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val, name) => (name === 'Revenue' ? formatINR(val) : val)} />
                  <Legend />
                  <Bar dataKey="quantitySold" name="Units Sold" fill="#059669" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-4">Payment Method Breakdown</h2>
          {(data?.paymentBreakdown || []).length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">No payment data in this period.</p>
          ) : (
            <>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.paymentBreakdown}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={70}
                    >
                      {data.paymentBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatINR(val)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 mt-2 text-xs">
                {data.paymentBreakdown.map((p) => (
                  <div key={p.name} className="flex justify-between text-slate-700">
                    <span>{p.name} ({p.count} bills)</span>
                    <span className="font-bold tabular-nums">{formatINR(p.amount)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Product Performance Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 mb-4">Product Performance Report</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600 uppercase border-b border-slate-200">
              <tr>
                <th className="text-left px-3 py-2.5">Product</th>
                <th className="text-left px-3 py-2.5">Category</th>
                <th className="text-right px-3 py-2.5">Units Sold</th>
                <th className="text-right px-3 py-2.5">Revenue</th>
                <th className="text-right px-3 py-2.5">Gross Margin</th>
                <th className="text-right px-3 py-2.5">Stock Left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.productPerformance || []).map((item) => (
                <tr key={item.productId} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{item.name}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-500">{item.category}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{item.quantitySold}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{formatINR(item.revenue)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 font-semibold">
                    {formatINR(item.profit)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{item.currentStock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

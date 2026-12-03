import express from 'express';
import Sale from '../models/Sale.js';
import Expense from '../models/Expense.js';
import Product from '../models/Product.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

function getWeekKey(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  return monday.toISOString().slice(0, 10);
}

router.get('/', async (req, res, next) => {
  try {
    const now = new Date();
    const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const startDate = req.query.startDate ? new Date(req.query.startDate) : defaultStart;
    const endDate = req.query.endDate ? new Date(req.query.endDate) : now;
    endDate.setHours(23, 59, 59, 999);

    const period = ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'daily';

    const [sales, expenses, products] = await Promise.all([
      Sale.find({
        shopId: req.shopId,
        saleDate: { $gte: startDate, $lte: endDate },
      }).sort({ saleDate: 1 }),
      Expense.find({
        shopId: req.shopId,
        date: { $gte: startDate, $lte: endDate },
      }).sort({ date: 1 }),
      Product.find({ shopId: req.shopId, isActive: true }),
    ]);

    let totalRevenue = 0;
    let totalCost = 0;
    const paymentMap = {};
    const productStats = new Map(
      products.map((p) => [
        p._id.toString(),
        {
          productId: p._id.toString(),
          name: p.name,
          sku: p.sku,
          category: p.category,
          currentStock: p.quantity,
          quantitySold: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        },
      ])
    );

    const dailyMap = new Map();
    const weeklyMap = new Map();
    const monthlyMap = new Map();

    const addBucket = (map, key, label, rev, cogs, exp) => {
      const prev = map.get(key) || { key, label, revenue: 0, cogs: 0, expenses: 0, profit: 0, orders: 0 };
      prev.revenue += rev;
      prev.cogs += cogs;
      prev.expenses += exp;
      if (rev > 0) prev.orders += 1;
      map.set(key, prev);
    };

    for (const sale of sales) {
      totalRevenue += sale.totalAmount;
      totalCost += sale.totalCost || 0;

      paymentMap[sale.paymentMethod] = paymentMap[sale.paymentMethod] || { name: sale.paymentMethod, amount: 0, count: 0 };
      paymentMap[sale.paymentMethod].amount += sale.totalAmount;
      paymentMap[sale.paymentMethod].count += 1;

      for (const item of sale.items) {
        const pid = item.productId.toString();
        const existing = productStats.get(pid) || {
          productId: pid,
          name: item.name,
          sku: item.sku,
          category: 'Other',
          currentStock: 0,
          quantitySold: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        const itemCost = (item.purchasePrice || 0) * item.quantity;
        existing.quantitySold += item.quantity;
        existing.revenue += item.lineTotal;
        existing.cost += itemCost;
        existing.profit += item.lineTotal - itemCost;
        productStats.set(pid, existing);
      }

      const d = new Date(sale.saleDate);
      const dayKey = d.toISOString().slice(0, 10);
      const dayLabel = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      const weekKey = getWeekKey(d);
      const weekLabel = `Wk ${new Date(weekKey).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthLabel = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

      addBucket(dailyMap, dayKey, dayLabel, sale.totalAmount, sale.totalCost || 0, 0);
      addBucket(weeklyMap, weekKey, weekLabel, sale.totalAmount, sale.totalCost || 0, 0);
      addBucket(monthlyMap, monthKey, monthLabel, sale.totalAmount, sale.totalCost || 0, 0);
    }

    let totalExpenses = 0;
    const expenseCatMap = {};

    for (const exp of expenses) {
      totalExpenses += exp.amount;
      expenseCatMap[exp.category] = (expenseCatMap[exp.category] || 0) + exp.amount;

      const d = new Date(exp.date);
      const dayKey = d.toISOString().slice(0, 10);
      const dayLabel = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      const weekKey = getWeekKey(d);
      const weekLabel = `Wk ${new Date(weekKey).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthLabel = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

      addBucket(dailyMap, dayKey, dayLabel, 0, 0, exp.amount);
      addBucket(weeklyMap, weekKey, weekLabel, 0, 0, exp.amount);
      addBucket(monthlyMap, monthKey, monthLabel, 0, 0, exp.amount);
    }

    const finalizeSeries = (map) =>
      Array.from(map.values())
        .sort((a, b) => a.key.localeCompare(b.key))
        .map((row) => ({
          ...row,
          revenue: Number(row.revenue.toFixed(2)),
          cogs: Number(row.cogs.toFixed(2)),
          expenses: Number(row.expenses.toFixed(2)),
          profit: Number((row.revenue - row.cogs - row.expenses).toFixed(2)),
        }));

    const dailyReport = finalizeSeries(dailyMap);
    const weeklyReport = finalizeSeries(weeklyMap);
    const monthlyReport = finalizeSeries(monthlyMap);

    const timeSeries = period === 'weekly' ? weeklyReport : period === 'monthly' ? monthlyReport : dailyReport;

    const productPerformance = Array.from(productStats.values())
      .map((p) => ({
        ...p,
        revenue: Number(p.revenue.toFixed(2)),
        cost: Number(p.cost.toFixed(2)),
        profit: Number(p.profit.toFixed(2)),
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const bestSellingProducts = [...productPerformance]
      .filter((p) => p.quantitySold > 0)
      .sort((a, b) => b.quantitySold - a.quantitySold)
      .slice(0, 8);

    const estimatedNetProfit = totalRevenue - totalCost - totalExpenses;

    res.json({
      range: {
        startDate: startDate.toISOString().slice(0, 10),
        endDate: endDate.toISOString().slice(0, 10),
        period,
      },
      summary: {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalCost: Number(totalCost.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        estimatedNetProfit: Number(estimatedNetProfit.toFixed(2)),
        salesCount: sales.length,
        avgOrderValue: sales.length ? Number((totalRevenue / sales.length).toFixed(2)) : 0,
      },
      timeSeries,
      dailyReport,
      weeklyReport,
      monthlyReport,
      bestSellingProducts,
      productPerformance,
      paymentBreakdown: Object.values(paymentMap).map((p) => ({
        ...p,
        amount: Number(p.amount.toFixed(2)),
      })),
      expenseBreakdown: Object.entries(expenseCatMap).map(([name, value]) => ({
        name,
        value: Number(value.toFixed(2)),
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;

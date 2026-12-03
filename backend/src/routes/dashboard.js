import express from 'express';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import Sale from '../models/Sale.js';
import Expense from '../models/Expense.js';
import Notification from '../models/Notification.js';
import { requireAuth } from '../middleware/auth.js';
import { syncShopAlerts } from '../utils/notifications.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    await syncShopAlerts(req.shopId);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const fourteenDaysAgo = new Date(startOfToday.getTime() - 13 * 24 * 60 * 60 * 1000);
    const expiryCutoff = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [products, customers, monthSales, monthExpenses, recentSales, chartSales, chartExpenses, unreadNotifications] =
      await Promise.all([
        Product.find({ shopId: req.shopId, isActive: true }),
        Customer.find({ shopId: req.shopId }),
        Sale.find({ shopId: req.shopId, saleDate: { $gte: startOfMonth } }),
        Expense.find({ shopId: req.shopId, date: { $gte: startOfMonth } }),
        Sale.find({ shopId: req.shopId }).sort({ saleDate: -1 }).limit(8),
        Sale.find({ shopId: req.shopId, saleDate: { $gte: fourteenDaysAgo } }),
        Expense.find({ shopId: req.shopId, date: { $gte: fourteenDaysAgo } }),
        Notification.countDocuments({ shopId: req.shopId, isRead: false }),
      ]);

    let totalSalesToday = 0;
    let totalMonthlyRevenue = 0;
    let totalMonthlyCOGS = 0;
    const productSalesMap = new Map();

    for (const sale of monthSales) {
      totalMonthlyRevenue += sale.totalAmount;
      totalMonthlyCOGS += sale.totalCost || 0;
      if (new Date(sale.saleDate) >= startOfToday) {
        totalSalesToday += sale.totalAmount;
      }
      for (const item of sale.items) {
        const key = item.productId.toString();
        const prev = productSalesMap.get(key) || {
          productId: key,
          name: item.name,
          sku: item.sku,
          quantitySold: 0,
          revenue: 0,
        };
        prev.quantitySold += item.quantity;
        prev.revenue += item.lineTotal;
        productSalesMap.set(key, prev);
      }
    }

    const totalExpenses = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const estimatedNetProfit = totalMonthlyRevenue - totalMonthlyCOGS - totalExpenses;

    const lowStockAlerts = products
      .filter((p) => p.quantity <= p.lowStockThreshold)
      .sort((a, b) => a.quantity - b.quantity);

    const expiringAlerts = products
      .filter((p) => p.expiryDate && new Date(p.expiryDate) <= expiryCutoff)
      .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));

    const pendingCustomerPayments = customers.reduce((sum, c) => sum + (c.totalCreditBalance || 0), 0);

    // Build 14-day sales & profit chart
    const dayBuckets = new Map();
    for (let i = 0; i < 14; i++) {
      const d = new Date(fourteenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dayBuckets.set(key, {
        date: key,
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        revenue: 0,
        cogs: 0,
        expenses: 0,
        profit: 0,
      });
    }

    for (const sale of chartSales) {
      const key = new Date(sale.saleDate).toISOString().slice(0, 10);
      const bucket = dayBuckets.get(key);
      if (bucket) {
        bucket.revenue += sale.totalAmount;
        bucket.cogs += sale.totalCost || 0;
      }
    }
    for (const exp of chartExpenses) {
      const key = new Date(exp.date).toISOString().slice(0, 10);
      const bucket = dayBuckets.get(key);
      if (bucket) {
        bucket.expenses += exp.amount;
      }
    }

    const salesOverview = Array.from(dayBuckets.values()).map((b) => ({
      ...b,
      revenue: Number(b.revenue.toFixed(2)),
      expenses: Number(b.expenses.toFixed(2)),
      profit: Number((b.revenue - b.cogs - b.expenses).toFixed(2)),
    }));

    const topSellingProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.quantitySold - a.quantitySold)
      .slice(0, 5)
      .map((item) => ({
        ...item,
        revenue: Number(item.revenue.toFixed(2)),
      }));

    res.json({
      stats: {
        totalSalesToday: Number(totalSalesToday.toFixed(2)),
        totalMonthlyRevenue: Number(totalMonthlyRevenue.toFixed(2)),
        totalMonthlyCOGS: Number(totalMonthlyCOGS.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        estimatedNetProfit: Number(estimatedNetProfit.toFixed(2)),
        totalProducts: products.length,
        lowStockProductsCount: lowStockAlerts.length,
        totalCustomers: customers.length,
        pendingCustomerPayments: Number(pendingCustomerPayments.toFixed(2)),
        unreadNotifications,
      },
      salesOverview,
      recentTransactions: recentSales,
      topSellingProducts,
      lowStockAlerts: lowStockAlerts.slice(0, 6),
      expiringAlerts: expiringAlerts.slice(0, 6),
    });
  } catch (err) {
    next(err);
  }
});

export default router;

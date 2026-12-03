import express from 'express';
import { GoogleGenAI } from '@google/genai';
import Shop from '../models/Shop.js';
import Product from '../models/Product.js';
import Sale from '../models/Sale.js';
import Expense from '../models/Expense.js';
import Customer from '../models/Customer.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

async function buildShopBusinessContext(shopId) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [shop, products, monthSales, monthExpenses, customers] = await Promise.all([
    Shop.findById(shopId),
    Product.find({ shopId, isActive: true }),
    Sale.find({ shopId, saleDate: { $gte: startOfMonth } }),
    Expense.find({ shopId, date: { $gte: startOfMonth } }),
    Customer.find({ shopId }),
  ]);

  let todaySales = 0;
  let monthlyRevenue = 0;
  let monthlyCOGS = 0;
  const soldQtyById = new Map();

  for (const sale of monthSales) {
    monthlyRevenue += sale.totalAmount;
    monthlyCOGS += sale.totalCost || 0;
    if (new Date(sale.saleDate) >= startOfToday) {
      todaySales += sale.totalAmount;
    }
    for (const item of sale.items) {
      const pid = item.productId.toString();
      const prev = soldQtyById.get(pid) || { name: item.name, qty: 0, revenue: 0 };
      prev.qty += item.quantity;
      prev.revenue += item.lineTotal;
      soldQtyById.set(pid, prev);
    }
  }

  const monthlyExpenses = monthExpenses.reduce((s, e) => s + e.amount, 0);
  const estimatedNetProfit = monthlyRevenue - monthlyCOGS - monthlyExpenses;

  const lowStockProducts = products
    .filter((p) => p.quantity <= p.lowStockThreshold)
    .map((p) => ({ name: p.name, sku: p.sku, quantity: p.quantity, unit: p.unit, threshold: p.lowStockThreshold }));

  const topSelling = Array.from(soldQtyById.values())
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const slowMoving = products
    .map((p) => ({
      name: p.name,
      quantity: p.quantity,
      soldThisMonth: soldQtyById.get(p._id.toString())?.qty || 0,
    }))
    .filter((p) => p.soldThisMonth <= 1)
    .slice(0, 5);

  const pendingUdharCustomers = customers
    .filter((c) => c.totalCreditBalance > 0)
    .sort((a, b) => b.totalCreditBalance - a.totalCreditBalance)
    .slice(0, 5)
    .map((c) => ({ name: c.name, balance: c.totalCreditBalance }));

  const totalPendingUdhar = customers.reduce((s, c) => s + (c.totalCreditBalance || 0), 0);

  return {
    shopName: shop?.name || 'Your Shop',
    shopCategory: shop?.category || 'Retail',
    todaySales: Number(todaySales.toFixed(2)),
    monthlyRevenue: Number(monthlyRevenue.toFixed(2)),
    monthlyCOGS: Number(monthlyCOGS.toFixed(2)),
    monthlyExpenses: Number(monthlyExpenses.toFixed(2)),
    estimatedNetProfit: Number(estimatedNetProfit.toFixed(2)),
    totalProducts: products.length,
    lowStockProducts,
    topSelling,
    slowMoving,
    totalCustomers: customers.length,
    totalPendingUdhar: Number(totalPendingUdhar.toFixed(2)),
    pendingUdharCustomers,
    monthlyOrdersCount: monthSales.length,
  };
}

function generateDemoAssistantAnswer(question, ctx, language = 'en') {
  const q = String(question || '').toLowerCase();

  const headerNote =
    language === 'hi'
      ? '[डेमो सहायक — Gemini API कुंजी सेट नहीं है, नीचे आपके वास्तविक डेटा से नियम-आधारित सारांश है]\n\n'
      : language === 'mr'
      ? '[डेमो सहाय्यक — Gemini API की सेट केलेली नाही, खाली तुमच्या प्रत्यक्ष डेटावरून नियम-आधारित सारांश आहे]\n\n'
      : '[Demo Assistant — GEMINI_API_KEY is not configured on the server. Below is a rule-based summary from your live database records]\n\n';

  if (q.includes('most') || q.includes('best') || q.includes('top') || q.includes('ज्यादा') || q.includes('सर्वाधिक')) {
    if (!ctx.topSelling.length) {
      return `${headerNote}No sales have been recorded this month yet, so a top-selling product cannot be determined.`;
    }
    const lines = ctx.topSelling
      .map((p, i) => `${i + 1}. ${p.name} — ${p.qty} sold (₹${p.revenue.toLocaleString('en-IN')})`)
      .join('\n');
    return `${headerNote}Top-selling products this month for ${ctx.shopName}:\n${lines}`;
  }

  if (q.includes('restock') || q.includes('low') || q.includes('stock') || q.includes('स्टॉक')) {
    if (!ctx.lowStockProducts.length) {
      return `${headerNote}Great news! All ${ctx.totalProducts} products in ${ctx.shopName} are currently above their low-stock thresholds.`;
    }
    const lines = ctx.lowStockProducts
      .map((p) => `• ${p.name} (${p.sku}): ${p.quantity} ${p.unit} left (threshold: ${p.threshold})`)
      .join('\n');
    return `${headerNote}Products needing restocking (${ctx.lowStockProducts.length}):\n${lines}`;
  }

  if (q.includes('profit') || q.includes('लाभ') || q.includes('नफा') || q.includes('मुनाफा')) {
    return (
      `${headerNote}Estimated Net Profit this month for ${ctx.shopName}:\n` +
      `• Monthly Revenue: ₹${ctx.monthlyRevenue.toLocaleString('en-IN')}\n` +
      `• Cost of Goods Sold (COGS): ₹${ctx.monthlyCOGS.toLocaleString('en-IN')}\n` +
      `• Recorded Expenses: ₹${ctx.monthlyExpenses.toLocaleString('en-IN')}\n` +
      `• Estimated Net Profit: ₹${ctx.estimatedNetProfit.toLocaleString('en-IN')}`
    );
  }

  if (q.includes('sales') || q.includes('revenue') || q.includes('बिक्री') || q.includes('विक्री')) {
    return (
      `${headerNote}Sales Summary for ${ctx.shopName}:\n` +
      `• Today's Sales: ₹${ctx.todaySales.toLocaleString('en-IN')}\n` +
      `• This Month's Revenue: ₹${ctx.monthlyRevenue.toLocaleString('en-IN')} across ${ctx.monthlyOrdersCount} bill(s).`
    );
  }

  if (q.includes('not selling') || q.includes('slow') || q.includes('कम बिक')) {
    if (!ctx.slowMoving.length) {
      return `${headerNote}All products have steady movement this month.`;
    }
    const lines = ctx.slowMoving
      .map((p) => `• ${p.name} — ${p.soldThisMonth} sold this month (${p.quantity} in stock)`)
      .join('\n');
    return `${headerNote}Slow-moving products this month:\n${lines}\n\nTip: Consider bundling these with fast-moving items or offering a small POS discount.`;
  }

  if (q.includes('udhar') || q.includes('credit') || q.includes('pending') || q.includes('उधार')) {
    const lines = ctx.pendingUdharCustomers.length
      ? ctx.pendingUdharCustomers.map((c) => `• ${c.name}: ₹${c.balance.toLocaleString('en-IN')}`).join('\n')
      : 'No pending customer credit.';
    return `${headerNote}Total Pending Udhar: ₹${ctx.totalPendingUdhar.toLocaleString('en-IN')}\nTop pending accounts:\n${lines}`;
  }

  return (
    `${headerNote}Business Snapshot for ${ctx.shopName}:\n` +
    `• Today's Sales: ₹${ctx.todaySales.toLocaleString('en-IN')}\n` +
    `• Monthly Revenue: ₹${ctx.monthlyRevenue.toLocaleString('en-IN')} (${ctx.monthlyOrdersCount} invoices)\n` +
    `• Monthly Expenses: ₹${ctx.monthlyExpenses.toLocaleString('en-IN')}\n` +
    `• Estimated Net Profit: ₹${ctx.estimatedNetProfit.toLocaleString('en-IN')}\n` +
    `• Low-Stock Items: ${ctx.lowStockProducts.length}\n` +
    `• Pending Udhar: ₹${ctx.totalPendingUdhar.toLocaleString('en-IN')}\n\n` +
    `Actionable Tip: ${
      ctx.lowStockProducts.length > 0
        ? `Restock ${ctx.lowStockProducts[0].name} soon to avoid missed sales.`
        : 'Keep tracking all daily expenses and send WhatsApp Udhar reminders from Digital Khata.'
    }`
  );
}

router.get('/status', (_req, res) => {
  res.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  });
});

router.post('/ask', async (req, res, next) => {
  try {
    const { question, language = 'en' } = req.body;
    if (!question || !String(question).trim()) {
      return res.status(400).json({ message: 'Please enter a question for the assistant.' });
    }

    const context = await buildShopBusinessContext(req.shopId);
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return res.json({
        mode: 'demo',
        isDemo: true,
        demoNotice:
          'Demo Assistant Mode: GEMINI_API_KEY is not configured on the backend. Responses are generated deterministically from your live MongoDB records.',
        answer: generateDemoAssistantAnswer(question, context, language),
        snapshot: context,
      });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const langName = language === 'hi' ? 'Hindi' : language === 'mr' ? 'Marathi' : 'English';
      const systemPrompt = `You are SmartDukaan AI Business Assistant helping an Indian local shopkeeper manage "${context.shopName}" (${context.shopCategory}).
Respond clearly, concisely, and practically in ${langName}. Use Indian Rupee (₹) formatting.
ONLY state numbers and facts present in the verified JSON business data below. Never invent numbers.
Business Data JSON:
${JSON.stringify(context, null, 2)}`;

      const response = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        contents: `${systemPrompt}\n\nShopkeeper's question: ${String(question).trim()}`,
      });

      const answer = response?.text || 'Unable to generate a response right now.';

      return res.json({
        mode: 'gemini',
        isDemo: false,
        answer,
        snapshot: context,
      });
    } catch (geminiErr) {
      console.error('[SmartDukaan Gemini Error]', geminiErr?.message || geminiErr);
      return res.json({
        mode: 'demo',
        isDemo: true,
        demoNotice:
          'Gemini API call failed or quota was unavailable. Showing Demo Assistant summary from your live database records.',
        answer: generateDemoAssistantAnswer(question, context, language),
        snapshot: context,
      });
    }
  } catch (err) {
    next(err);
  }
});

export default router;

import express from 'express';
import Expense, { EXPENSE_CATEGORIES } from '../models/Expense.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { category, startDate, endDate, q } = req.query;
    const filter = { shopId: req.shopId };

    if (category && category !== 'all') {
      filter.category = category;
    }
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.date.$lte = end;
      }
    }
    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ category: regex }, { description: regex }];
    }

    const expenses = await Expense.find(filter).sort({ date: -1, createdAt: -1 });

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const allShopExpenses = await Expense.find({ shopId: req.shopId });
    let todayTotal = 0;
    let monthTotal = 0;
    const byCategoryMap = {};

    for (const exp of allShopExpenses) {
      const d = new Date(exp.date);
      if (d >= startOfToday) todayTotal += exp.amount;
      if (d >= startOfMonth) {
        monthTotal += exp.amount;
        byCategoryMap[exp.category] = (byCategoryMap[exp.category] || 0) + exp.amount;
      }
    }

    res.json({
      expenses,
      categories: EXPENSE_CATEGORIES,
      summary: {
        todayTotal: Number(todayTotal.toFixed(2)),
        monthTotal: Number(monthTotal.toFixed(2)),
        filteredTotal: Number(expenses.reduce((s, e) => s + e.amount, 0).toFixed(2)),
        byCategory: Object.entries(byCategoryMap).map(([name, value]) => ({
          name,
          value: Number(value.toFixed(2)),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { category, amount, date, description, paymentMethod } = req.body;
    const numericAmount = Number(amount);

    if (!category || Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Valid expense category and positive amount are required.' });
    }

    const expense = await Expense.create({
      shopId: req.shopId,
      category: EXPENSE_CATEGORIES.includes(category) ? category : 'Other',
      amount: numericAmount,
      date: date ? new Date(date) : new Date(),
      description: description ? String(description).trim() : '',
      paymentMethod: ['Cash', 'UPI', 'Bank Transfer', 'Card'].includes(paymentMethod)
        ? paymentMethod
        : 'Cash',
      createdBy: req.user._id,
    });

    res.status(201).json({ message: 'Expense recorded successfully.', expense });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const expense = await Expense.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found.' });
    }

    const { category, amount, date, description, paymentMethod } = req.body;
    if (category && EXPENSE_CATEGORIES.includes(category)) expense.category = category;
    if (amount !== undefined) {
      const val = Number(amount);
      if (Number.isNaN(val) || val <= 0) {
        return res.status(400).json({ message: 'Amount must be greater than 0.' });
      }
      expense.amount = val;
    }
    if (date) expense.date = new Date(date);
    if (description !== undefined) expense.description = String(description).trim();
    if (paymentMethod && ['Cash', 'UPI', 'Bank Transfer', 'Card'].includes(paymentMethod)) {
      expense.paymentMethod = paymentMethod;
    }

    await expense.save();
    res.json({ message: 'Expense updated successfully.', expense });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const expense = await Expense.findOneAndDelete({ _id: req.params.id, shopId: req.shopId });
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found.' });
    }
    res.json({ message: 'Expense deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;

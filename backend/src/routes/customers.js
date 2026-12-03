import express from 'express';
import Customer from '../models/Customer.js';
import Payment from '../models/Payment.js';
import Sale from '../models/Sale.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { q, hasCredit } = req.query;
    const filter = { shopId: req.shopId };

    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { mobile: regex }, { address: regex }];
    }
    if (hasCredit === 'true') {
      filter.totalCreditBalance = { $gt: 0 };
    }

    const customers = await Customer.find(filter).sort({ totalCreditBalance: -1, updatedAt: -1 });
    const totalOutstanding = customers.reduce((sum, c) => sum + (c.totalCreditBalance || 0), 0);

    res.json({
      customers,
      totalOutstanding: Number(totalOutstanding.toFixed(2)),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, mobile, address, notes, openingCredit } = req.body;
    if (!name || !mobile) {
      return res.status(400).json({ message: 'Customer name and mobile number are required.' });
    }

    const initialCredit = Math.max(0, Number(openingCredit) || 0);

    const customer = await Customer.create({
      shopId: req.shopId,
      name: String(name).trim(),
      mobile: String(mobile).trim(),
      address: address ? String(address).trim() : '',
      notes: notes ? String(notes).trim() : '',
      totalCreditBalance: initialCredit,
      lastTransactionAt: initialCredit > 0 ? new Date() : null,
    });

    if (initialCredit > 0) {
      await Payment.create({
        shopId: req.shopId,
        customerId: customer._id,
        type: 'credit',
        amount: initialCredit,
        paymentMethod: 'Udhar',
        balanceAfter: initialCredit,
        note: 'Opening Udhar balance',
        recordedBy: req.user._id,
      });
    }

    res.status(201).json({ message: 'Customer added successfully.', customer });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found.' });
    }

    const { name, mobile, address, notes } = req.body;
    if (name !== undefined && String(name).trim()) customer.name = String(name).trim();
    if (mobile !== undefined && String(mobile).trim()) customer.mobile = String(mobile).trim();
    if (address !== undefined) customer.address = String(address).trim();
    if (notes !== undefined) customer.notes = String(notes).trim();

    await customer.save();
    res.json({ message: 'Customer updated successfully.', customer });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found.' });
    }
    if (customer.totalCreditBalance > 0) {
      return res.status(400).json({
        message: `Cannot delete customer with pending Udhar balance of ₹${customer.totalCreditBalance}. Record payment first.`,
      });
    }
    await Customer.deleteOne({ _id: customer._id, shopId: req.shopId });
    await Payment.deleteMany({ customerId: customer._id, shopId: req.shopId });
    res.json({ message: 'Customer deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/ledger', async (req, res, next) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found.' });
    }

    const [ledger, sales] = await Promise.all([
      Payment.find({ shopId: req.shopId, customerId: customer._id }).sort({ transactionDate: -1, createdAt: -1 }),
      Sale.find({ shopId: req.shopId, customerId: customer._id }).sort({ saleDate: -1 }).limit(30),
    ]);

    res.json({ customer, ledger, sales });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/credit', async (req, res, next) => {
  try {
    const { amount, note } = req.body;
    const creditVal = Number(amount);
    if (Number.isNaN(creditVal) || creditVal <= 0) {
      return res.status(400).json({ message: 'Credit amount must be greater than 0.' });
    }

    const customer = await Customer.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found.' });
    }

    customer.totalCreditBalance = Number((customer.totalCreditBalance + creditVal).toFixed(2));
    customer.lastTransactionAt = new Date();
    await customer.save();

    const entry = await Payment.create({
      shopId: req.shopId,
      customerId: customer._id,
      type: 'credit',
      amount: creditVal,
      paymentMethod: 'Udhar',
      balanceAfter: customer.totalCreditBalance,
      note: note ? String(note).trim() : 'Manual Udhar entry',
      transactionDate: new Date(),
      recordedBy: req.user._id,
    });

    res.status(201).json({
      message: `Added ₹${creditVal} Udhar to ${customer.name}'s Khata.`,
      customer,
      entry,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/payments', async (req, res, next) => {
  try {
    const { amount, paymentMethod = 'Cash', note } = req.body;
    const payVal = Number(amount);

    if (Number.isNaN(payVal) || payVal <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than 0.' });
    }

    const customer = await Customer.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found.' });
    }

    if (customer.totalCreditBalance <= 0) {
      return res.status(400).json({ message: 'This customer has no pending Udhar balance.' });
    }

    if (payVal > customer.totalCreditBalance) {
      return res.status(400).json({
        message: `Payment (₹${payVal}) cannot exceed pending balance (₹${customer.totalCreditBalance}).`,
      });
    }

    customer.totalCreditBalance = Number((customer.totalCreditBalance - payVal).toFixed(2));
    customer.totalPaidAmount = Number((customer.totalPaidAmount + payVal).toFixed(2));
    customer.lastTransactionAt = new Date();
    await customer.save();

    const payment = await Payment.create({
      shopId: req.shopId,
      customerId: customer._id,
      type: 'payment',
      amount: payVal,
      paymentMethod: ['Cash', 'UPI', 'Card', 'Bank Transfer'].includes(paymentMethod) ? paymentMethod : 'Cash',
      balanceAfter: customer.totalCreditBalance,
      note: note ? String(note).trim() : 'Payment received',
      transactionDate: new Date(),
      recordedBy: req.user._id,
    });

    res.status(201).json({
      message: `Recorded payment of ₹${payVal} from ${customer.name}.`,
      customer,
      payment,
    });
  } catch (err) {
    next(err);
  }
});

export default router;

import express from 'express';
import Sale from '../models/Sale.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import Payment from '../models/Payment.js';
import { requireAuth } from '../middleware/auth.js';
import { generateNextInvoiceNumber } from '../utils/invoice.js';
import { syncShopAlerts } from '../utils/notifications.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { q, paymentMethod, startDate, endDate, limit = 50 } = req.query;
    const filter = { shopId: req.shopId };

    if (paymentMethod && paymentMethod !== 'all') {
      filter.paymentMethod = paymentMethod;
    }
    if (startDate || endDate) {
      filter.saleDate = {};
      if (startDate) filter.saleDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.saleDate.$lte = end;
      }
    }
    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ invoiceNumber: regex }, { customerName: regex }, { customerMobile: regex }];
    }

    const sales = await Sale.find(filter)
      .sort({ saleDate: -1 })
      .limit(Math.min(Number(limit) || 50, 200));

    res.json({ sales });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const sale = await Sale.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!sale) {
      return res.status(404).json({ message: 'Invoice not found.' });
    }
    res.json({ sale });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      items,
      customerId,
      customerName,
      discountType = 'amount',
      discountValue = 0,
      gstEnabled = false,
      gstPercent = 0,
      paymentMethod = 'Cash',
      amountPaid,
      notes = '',
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Cart is empty. Add at least one product.' });
    }

    // Consolidate duplicate product lines and validate stock
    const qtyByProduct = new Map();
    for (const item of items) {
      const qty = Number(item.quantity);
      if (!item.productId || Number.isNaN(qty) || qty <= 0) {
        return res.status(400).json({ message: 'Invalid item quantity in cart.' });
      }
      const key = String(item.productId);
      qtyByProduct.set(key, (qtyByProduct.get(key) || 0) + qty);
    }

    const productIds = Array.from(qtyByProduct.keys());
    const dbProducts = await Product.find({
      _id: { $in: productIds },
      shopId: req.shopId,
    });

    if (dbProducts.length !== productIds.length) {
      return res.status(404).json({ message: 'One or more products do not exist in your shop.' });
    }

    const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));
    const saleItems = [];
    let subtotal = 0;
    let totalCost = 0;

    for (const [productId, qty] of qtyByProduct.entries()) {
      const prod = productMap.get(productId);
      if (qty > prod.quantity) {
        return res.status(400).json({
          message: `Insufficient stock for "${prod.name}". Available: ${prod.quantity} ${prod.unit}, Requested: ${qty}.`,
        });
      }
      const lineTotal = Number((prod.sellingPrice * qty).toFixed(2));
      const lineCost = Number((prod.purchasePrice * qty).toFixed(2));
      subtotal += lineTotal;
      totalCost += lineCost;

      saleItems.push({
        productId: prod._id,
        name: prod.name,
        sku: prod.sku,
        quantity: qty,
        unit: prod.unit,
        purchasePrice: prod.purchasePrice,
        sellingPrice: prod.sellingPrice,
        lineTotal,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    totalCost = Number(totalCost.toFixed(2));

    const rawDiscount = Math.max(0, Number(discountValue) || 0);
    let discountAmount = 0;
    if (discountType === 'percent') {
      const clampedPct = Math.min(rawDiscount, 100);
      discountAmount = Number(((subtotal * clampedPct) / 100).toFixed(2));
    } else {
      discountAmount = Math.min(rawDiscount, subtotal);
    }

    const taxableAmount = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));
    const effectiveGstPercent = gstEnabled ? Math.min(Math.max(0, Number(gstPercent) || 0), 28) : 0;
    const gstAmount = gstEnabled
      ? Number(((taxableAmount * effectiveGstPercent) / 100).toFixed(2))
      : 0;
    const totalAmount = Number((taxableAmount + gstAmount).toFixed(2));

    // Handle customer and Udhar validation
    let customer = null;
    if (customerId) {
      customer = await Customer.findOne({ _id: customerId, shopId: req.shopId });
      if (!customer) {
        return res.status(404).json({ message: 'Selected customer not found.' });
      }
    }

    let paid = totalAmount;
    let creditAmount = 0;

    if (paymentMethod === 'Udhar') {
      const partialPaid = amountPaid !== undefined ? Math.max(0, Number(amountPaid) || 0) : 0;
      paid = Math.min(partialPaid, totalAmount);
      creditAmount = Number((totalAmount - paid).toFixed(2));
      if (creditAmount > 0 && !customer) {
        return res.status(400).json({
          message: 'Please select a customer for Udhar (credit) billing.',
        });
      }
    } else if (amountPaid !== undefined) {
      const numericPaid = Math.max(0, Number(amountPaid) || 0);
      paid = Math.min(numericPaid, totalAmount);
      creditAmount = Number((totalAmount - paid).toFixed(2));
      if (creditAmount > 0 && !customer) {
        return res.status(400).json({
          message: 'Select a customer when there is an unpaid balance.',
        });
      }
    }

    // Atomically decrement product stock with guard against race conditions
    const decremented = [];
    try {
      for (const item of saleItems) {
        const updated = await Product.findOneAndUpdate(
          { _id: item.productId, shopId: req.shopId, quantity: { $gte: item.quantity } },
          { $inc: { quantity: -item.quantity } },
          { new: true }
        );
        if (!updated) {
          throw new Error(`Insufficient stock for "${item.name}" during checkout.`);
        }
        decremented.push({ productId: item.productId, quantity: item.quantity });
      }
    } catch (stockErr) {
      // Rollback any decrements done in this loop
      for (const d of decremented) {
        await Product.updateOne(
          { _id: d.productId, shopId: req.shopId },
          { $inc: { quantity: d.quantity } }
        );
      }
      return res.status(400).json({ message: stockErr.message });
    }

    const invoiceNumber = await generateNextInvoiceNumber(req.shopId);

    const sale = await Sale.create({
      shopId: req.shopId,
      invoiceNumber,
      customerId: customer ? customer._id : null,
      customerName: customer ? customer.name : (customerName ? String(customerName).trim() : 'Walk-in Customer'),
      customerMobile: customer ? customer.mobile : '',
      items: saleItems,
      subtotal,
      discountType,
      discountValue: rawDiscount,
      discountAmount,
      gstEnabled: Boolean(gstEnabled),
      gstPercent: effectiveGstPercent,
      gstAmount,
      totalAmount,
      totalCost,
      paymentMethod,
      amountPaid: paid,
      creditAmount,
      notes: String(notes || '').trim(),
      saleDate: new Date(),
      createdBy: req.user._id,
    });

    if (customer) {
      customer.totalPurchasesAmount = Number((customer.totalPurchasesAmount + totalAmount).toFixed(2));
      customer.totalPaidAmount = Number((customer.totalPaidAmount + paid).toFixed(2));
      customer.totalCreditBalance = Number((customer.totalCreditBalance + creditAmount).toFixed(2));
      customer.lastTransactionAt = sale.saleDate;
      await customer.save();

      if (creditAmount > 0) {
        await Payment.create({
          shopId: req.shopId,
          customerId: customer._id,
          saleId: sale._id,
          type: 'credit',
          amount: creditAmount,
          paymentMethod: 'Udhar',
          balanceAfter: customer.totalCreditBalance,
          note: `Credit from Invoice ${invoiceNumber}`,
          transactionDate: sale.saleDate,
          recordedBy: req.user._id,
        });
      }
    }

    await syncShopAlerts(req.shopId);

    res.status(201).json({
      message: `Invoice ${invoiceNumber} created successfully!`,
      sale,
    });
  } catch (err) {
    next(err);
  }
});

export default router;

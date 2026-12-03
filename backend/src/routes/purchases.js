import express from 'express';
import Purchase from '../models/Purchase.js';
import Supplier from '../models/Supplier.js';
import Product from '../models/Product.js';
import { requireAuth } from '../middleware/auth.js';
import { syncShopAlerts } from '../utils/notifications.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { q, supplierId } = req.query;
    const filter = { shopId: req.shopId };
    if (supplierId && supplierId !== 'all') filter.supplierId = supplierId;
    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ supplierName: regex }, { referenceNumber: regex }];
    }

    const purchases = await Purchase.find(filter).sort({ purchaseDate: -1 }).limit(100);
    res.json({ purchases });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { supplierId, referenceNumber, items, amountPaid, purchaseDate, notes } = req.body;
    if (!supplierId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Supplier and at least one purchase item are required.' });
    }

    const supplier = await Supplier.findOne({ _id: supplierId, shopId: req.shopId });
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found.' });
    }

    const purchaseItems = [];
    let totalAmount = 0;

    for (const item of items) {
      const qty = Number(item.quantity);
      const costPrice = Number(item.costPrice);
      if (!item.productId || Number.isNaN(qty) || qty <= 0 || Number.isNaN(costPrice) || costPrice < 0) {
        return res.status(400).json({ message: 'Each item must have valid quantity and cost price.' });
      }
      const product = await Product.findOne({ _id: item.productId, shopId: req.shopId });
      if (!product) {
        return res.status(404).json({ message: 'Selected product not found in your shop.' });
      }

      const lineTotal = Number((qty * costPrice).toFixed(2));
      totalAmount += lineTotal;
      purchaseItems.push({
        productId: product._id,
        name: product.name,
        sku: product.sku,
        quantity: qty,
        costPrice,
        lineTotal,
      });
    }

    totalAmount = Number(totalAmount.toFixed(2));
    const paid = amountPaid !== undefined
      ? Math.min(Math.max(0, Number(amountPaid) || 0), totalAmount)
      : totalAmount;
    const balance = Number((totalAmount - paid).toFixed(2));
    const paymentStatus = balance === 0 ? 'Paid' : paid === 0 ? 'Pending' : 'Partial';

    // Update product stock and purchase price
    for (const pi of purchaseItems) {
      await Product.updateOne(
        { _id: pi.productId, shopId: req.shopId },
        {
          $inc: { quantity: pi.quantity },
          $set: { purchasePrice: pi.costPrice },
        }
      );
    }

    const purchase = await Purchase.create({
      shopId: req.shopId,
      supplierId: supplier._id,
      supplierName: supplier.companyName ? `${supplier.name} (${supplier.companyName})` : supplier.name,
      referenceNumber: referenceNumber ? String(referenceNumber).trim() : '',
      items: purchaseItems,
      totalAmount,
      amountPaid: paid,
      paymentStatus,
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      notes: notes ? String(notes).trim() : '',
      createdBy: req.user._id,
    });

    supplier.totalPurchasedAmount = Number((supplier.totalPurchasedAmount + totalAmount).toFixed(2));
    supplier.pendingPayable = Number((supplier.pendingPayable + balance).toFixed(2));
    await supplier.save();

    await syncShopAlerts(req.shopId);

    res.status(201).json({
      message: 'Purchase recorded and inventory stock updated.',
      purchase,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/pay', async (req, res, next) => {
  try {
    const { amount } = req.body;
    const payVal = Number(amount);
    if (Number.isNaN(payVal) || payVal <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than 0.' });
    }

    const purchase = await Purchase.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!purchase) {
      return res.status(404).json({ message: 'Purchase record not found.' });
    }

    const remaining = Number((purchase.totalAmount - purchase.amountPaid).toFixed(2));
    if (remaining <= 0) {
      return res.status(400).json({ message: 'This purchase is already fully paid.' });
    }
    if (payVal > remaining) {
      return res.status(400).json({ message: `Amount cannot exceed remaining payable ₹${remaining}.` });
    }

    purchase.amountPaid = Number((purchase.amountPaid + payVal).toFixed(2));
    const newRemaining = Number((purchase.totalAmount - purchase.amountPaid).toFixed(2));
    purchase.paymentStatus = newRemaining === 0 ? 'Paid' : 'Partial';
    await purchase.save();

    await Supplier.updateOne(
      { _id: purchase.supplierId, shopId: req.shopId },
      { $inc: { pendingPayable: -payVal } }
    );

    res.json({ message: 'Supplier payment recorded.', purchase });
  } catch (err) {
    next(err);
  }
});

export default router;

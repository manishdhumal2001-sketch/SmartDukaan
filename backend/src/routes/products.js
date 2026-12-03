import express from 'express';
import Product from '../models/Product.js';
import Notification from '../models/Notification.js';
import { requireAuth } from '../middleware/auth.js';
import { syncShopAlerts } from '../utils/notifications.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { q, category, stockStatus } = req.query;
    const filter = { shopId: req.shopId, isActive: true };

    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { sku: regex }, { category: regex }];
    }
    if (category && category !== 'all') {
      filter.category = category;
    }

    let products = await Product.find(filter).sort({ updatedAt: -1 });

    if (stockStatus === 'low') {
      products = products.filter((p) => p.quantity > 0 && p.quantity <= p.lowStockThreshold);
    } else if (stockStatus === 'out') {
      products = products.filter((p) => p.quantity <= 0);
    } else if (stockStatus === 'expiring') {
      const cutoff = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      products = products.filter((p) => p.expiryDate && new Date(p.expiryDate) <= cutoff);
    }

    const allCategories = await Product.distinct('category', { shopId: req.shopId, isActive: true });

    res.json({
      products,
      categories: allCategories.sort(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      name,
      sku,
      category,
      image,
      purchasePrice,
      sellingPrice,
      quantity,
      unit,
      lowStockThreshold,
      expiryDate,
      gstPercent,
    } = req.body;

    if (!name || !sku || !category) {
      return res.status(400).json({ message: 'Product name, SKU, and category are required.' });
    }

    const product = await Product.create({
      shopId: req.shopId,
      name: String(name).trim(),
      sku: String(sku).trim().toUpperCase(),
      category: String(category).trim(),
      image: image ? String(image).trim() : '',
      purchasePrice: Number(purchasePrice ?? 0),
      sellingPrice: Number(sellingPrice ?? 0),
      quantity: Number(quantity ?? 0),
      unit: unit ? String(unit).trim() : 'pcs',
      lowStockThreshold: Number(lowStockThreshold ?? 5),
      expiryDate: expiryDate ? new Date(expiryDate) : null,
      gstPercent: Number(gstPercent ?? 0),
    });

    await syncShopAlerts(req.shopId);

    res.status(201).json({
      message: 'Product added successfully.',
      product,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const fields = [
      'name',
      'sku',
      'category',
      'image',
      'purchasePrice',
      'sellingPrice',
      'quantity',
      'unit',
      'lowStockThreshold',
      'gstPercent',
    ];

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        if (field === 'sku') {
          product.sku = String(req.body.sku).trim().toUpperCase();
        } else if (['purchasePrice', 'sellingPrice', 'quantity', 'lowStockThreshold', 'gstPercent'].includes(field)) {
          product[field] = Number(req.body[field]);
        } else {
          product[field] = String(req.body[field]).trim();
        }
      }
    }

    if (req.body.expiryDate !== undefined) {
      product.expiryDate = req.body.expiryDate ? new Date(req.body.expiryDate) : null;
    }

    await product.save();
    await syncShopAlerts(req.shopId);

    res.json({ message: 'Product updated successfully.', product });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/stock', async (req, res, next) => {
  try {
    const { adjustment, absoluteQuantity } = req.body;
    const product = await Product.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    let nextQty = product.quantity;
    if (absoluteQuantity !== undefined) {
      nextQty = Number(absoluteQuantity);
    } else if (adjustment !== undefined) {
      nextQty = product.quantity + Number(adjustment);
    } else {
      return res.status(400).json({ message: 'Provide stock adjustment or absoluteQuantity.' });
    }

    if (Number.isNaN(nextQty) || nextQty < 0) {
      return res.status(400).json({ message: 'Stock quantity cannot be negative.' });
    }

    product.quantity = nextQty;
    await product.save();
    await syncShopAlerts(req.shopId);

    res.json({ message: 'Inventory stock updated.', product });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const product = await Product.findOneAndDelete({ _id: req.params.id, shopId: req.shopId });
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    await Notification.deleteMany({ shopId: req.shopId, relatedId: product._id });
    res.json({ message: 'Product deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;

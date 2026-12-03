import Notification from '../models/Notification.js';
import Product from '../models/Product.js';

/**
 * Synchronizes low-stock, out-of-stock, and product expiry alerts for a shop
 * idempotently using dedupeKey so notifications stay accurate without duplicates.
 */
export async function syncShopAlerts(shopId) {
  const products = await Product.find({ shopId, isActive: true });
  const now = new Date();
  const soonCutoff = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

  const activeKeys = new Set();
  const ops = [];

  for (const product of products) {
    // Stock checks
    if (product.quantity <= 0) {
      const key = `out_of_stock:${product._id}`;
      activeKeys.add(key);
      ops.push({
        updateOne: {
          filter: { shopId, dedupeKey: key },
          update: {
            $set: {
              type: 'out_of_stock',
              severity: 'critical',
              title: `Out of Stock: ${product.name}`,
              message: `${product.name} (${product.sku}) has 0 ${product.unit} left. Restock immediately.`,
              relatedModel: 'Product',
              relatedId: product._id,
            },
            $setOnInsert: { isRead: false },
          },
          upsert: true,
        },
      });
    } else if (product.quantity <= product.lowStockThreshold) {
      const key = `low_stock:${product._id}`;
      activeKeys.add(key);
      ops.push({
        updateOne: {
          filter: { shopId, dedupeKey: key },
          update: {
            $set: {
              type: 'low_stock',
              severity: 'warning',
              title: `Low Stock Alert: ${product.name}`,
              message: `${product.name} (${product.sku}) has only ${product.quantity} ${product.unit} left (threshold: ${product.lowStockThreshold}).`,
              relatedModel: 'Product',
              relatedId: product._id,
            },
            $setOnInsert: { isRead: false },
          },
          upsert: true,
        },
      });
    }

    // Expiry checks
    if (product.expiryDate) {
      const expiry = new Date(product.expiryDate);
      if (expiry < now) {
        const key = `expired:${product._id}`;
        activeKeys.add(key);
        ops.push({
          updateOne: {
            filter: { shopId, dedupeKey: key },
            update: {
              $set: {
                type: 'expired',
                severity: 'critical',
                title: `Expired Product: ${product.name}`,
                message: `${product.name} (${product.sku}) expired on ${expiry.toLocaleDateString('en-IN')}. Remove from shelf.`,
                relatedModel: 'Product',
                relatedId: product._id,
              },
              $setOnInsert: { isRead: false },
            },
            upsert: true,
          },
        });
      } else if (expiry <= soonCutoff) {
        const key = `expiry_soon:${product._id}`;
        activeKeys.add(key);
        const daysLeft = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
        ops.push({
          updateOne: {
            filter: { shopId, dedupeKey: key },
            update: {
              $set: {
                type: 'expiry_soon',
                severity: daysLeft <= 7 ? 'critical' : 'warning',
                title: `Expiring Soon: ${product.name}`,
                message: `${product.name} (${product.sku}) expires in ${daysLeft} day(s) on ${expiry.toLocaleDateString('en-IN')}.`,
                relatedModel: 'Product',
                relatedId: product._id,
              },
              $setOnInsert: { isRead: false },
            },
            upsert: true,
          },
        });
      }
    }
  }

  if (ops.length > 0) {
    await Notification.bulkWrite(ops);
  }

  // Remove stale automated stock/expiry notifications that are no longer triggered
  await Notification.deleteMany({
    shopId,
    type: { $in: ['low_stock', 'out_of_stock', 'expiry_soon', 'expired'] },
    dedupeKey: { $nin: Array.from(activeKeys) },
  });
}

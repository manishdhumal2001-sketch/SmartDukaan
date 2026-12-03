import Shop from '../models/Shop.js';

export async function generateNextInvoiceNumber(shopId) {
  const shop = await Shop.findByIdAndUpdate(
    shopId,
    { $inc: { invoiceCounter: 1 } },
    { new: true }
  );
  const prefix = shop?.invoicePrefix || 'SD';
  const counter = shop?.invoiceCounter || 1001;
  const year = new Date().getFullYear().toString().slice(-2);
  return `${prefix}-${year}-${counter}`;
}

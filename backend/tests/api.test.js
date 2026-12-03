import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Shop from '../src/models/Shop.js';
import Product from '../src/models/Product.js';
import Customer from '../src/models/Customer.js';
import Supplier from '../src/models/Supplier.js';
import Sale from '../src/models/Sale.js';
import Expense from '../src/models/Expense.js';
import Purchase from '../src/models/Purchase.js';
import Payment from '../src/models/Payment.js';
import Notification from '../src/models/Notification.js';

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/smartdukaan_test';

let tokenA = '';
let tokenB = '';
let shopAId = '';
let shopBId = '';
let productAId = '';
let customerAId = '';

test.before(async () => {
  process.env.NODE_ENV = 'test';
  await connectDB(TEST_DB_URI);
  await Promise.all([
    User.deleteMany({}),
    Shop.deleteMany({}),
    Product.deleteMany({}),
    Customer.deleteMany({}),
    Supplier.deleteMany({}),
    Sale.deleteMany({}),
    Expense.deleteMany({}),
    Purchase.deleteMany({}),
    Payment.deleteMany({}),
    Notification.deleteMany({}),
  ]);
});

test.after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('GET /api/health returns ok', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('Auth registration, login, and shop creation', async () => {
  const regA = await request(app).post('/api/auth/register').send({
    name: 'Shopkeeper A',
    shopName: 'Alpha Kirana',
    mobile: '9876543210',
    email: 'alpha@test.in',
    password: 'Password123',
    shopCategory: 'Grocery / Kirana',
    shopAddress: 'Pune, MH',
  });
  assert.equal(regA.status, 201);
  assert.ok(regA.body.token);
  tokenA = regA.body.token;
  shopAId = regA.body.shop._id;

  const regB = await request(app).post('/api/auth/register').send({
    name: 'Shopkeeper B',
    shopName: 'Beta Medical',
    mobile: '9876543211',
    email: 'beta@test.in',
    password: 'Password123',
    shopCategory: 'Medical / Pharmacy',
    shopAddress: 'Mumbai, MH',
  });
  assert.equal(regB.status, 201);
  tokenB = regB.body.token;
  shopBId = regB.body.shop._id;

  const loginRes = await request(app).post('/api/auth/login').send({
    email: 'alpha@test.in',
    password: 'Password123',
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.body.user.email, 'alpha@test.in');
});

test('Protected route rejects unauthenticated requests', async () => {
  const res = await request(app).get('/api/products');
  assert.equal(res.status, 401);
});

test('Products CRUD and shop-level data isolation', async () => {
  const createRes = await request(app)
    .post('/api/products')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      name: 'Basmati Rice 5kg',
      sku: 'RICE-5K',
      category: 'Grains',
      purchasePrice: 400,
      sellingPrice: 500,
      quantity: 10,
      unit: 'pack',
      lowStockThreshold: 4,
    });
  assert.equal(createRes.status, 201);
  productAId = createRes.body.product._id;

  // Shop B must not see Shop A's products
  const listB = await request(app).get('/api/products').set('Authorization', `Bearer ${tokenB}`);
  assert.equal(listB.status, 200);
  assert.equal(listB.body.products.length, 0);

  // Shop B must not be able to update or delete Shop A's product
  const editB = await request(app)
    .put(`/api/products/${productAId}`)
    .set('Authorization', `Bearer ${tokenB}`)
    .send({ sellingPrice: 1 });
  assert.equal(editB.status, 404);
});

test('POS Billing prevents overselling, updates stock, and records Udhar Khata', async () => {
  const custRes = await request(app)
    .post('/api/customers')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      name: 'Ramesh Patil',
      mobile: '9811122233',
      address: 'Pune',
    });
  assert.equal(custRes.status, 201);
  customerAId = custRes.body.customer._id;

  // Attempt oversell (quantity 15 > available 10)
  const oversell = await request(app)
    .post('/api/sales')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      items: [{ productId: productAId, quantity: 15 }],
      paymentMethod: 'Cash',
    });
  assert.equal(oversell.status, 400);

  // Valid Udhar sale of 7 units (leaves 3 <= threshold 4 -> triggers low stock alert!)
  const saleRes = await request(app)
    .post('/api/sales')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      items: [{ productId: productAId, quantity: 7 }],
      customerId: customerAId,
      paymentMethod: 'Udhar',
      amountPaid: 500, // Paid 500 out of 3500 -> 3000 Udhar!
    });
  assert.equal(saleRes.status, 201);
  assert.equal(saleRes.body.sale.totalAmount, 3500);
  assert.equal(saleRes.body.sale.totalCost, 2800);
  assert.equal(saleRes.body.sale.creditAmount, 3000);

  // Verify stock reduced to 3
  const prodList = await request(app).get('/api/products').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(prodList.body.products[0].quantity, 3);

  // Verify low stock notification created
  const notifRes = await request(app).get('/api/notifications').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(notifRes.status, 200);
  assert.ok(notifRes.body.notifications.some((n) => n.type === 'low_stock'));
});

test('Digital Udhar Khata payment validation & partial payment', async () => {
  // Overpayment must fail
  const overPay = await request(app)
    .post(`/api/customers/${customerAId}/payments`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ amount: 5000, paymentMethod: 'UPI' });
  assert.equal(overPay.status, 400);

  // Partial payment of 1200 -> leaves 1800
  const payRes = await request(app)
    .post(`/api/customers/${customerAId}/payments`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ amount: 1200, paymentMethod: 'UPI', note: 'GPay' });
  assert.equal(payRes.status, 201);
  assert.equal(payRes.body.customer.totalCreditBalance, 1800);

  // Ledger contains credit and payment entries
  const ledgerRes = await request(app)
    .get(`/api/customers/${customerAId}/ledger`)
    .set('Authorization', `Bearer ${tokenA}`);
  assert.equal(ledgerRes.status, 200);
  assert.equal(ledgerRes.body.ledger.length, 2);
});

test('Expenses and Dashboard profit calculation (Revenue - COGS - Expenses)', async () => {
  const expRes = await request(app)
    .post('/api/expenses')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      category: 'Electricity & Utilities',
      amount: 200,
      description: 'Monthly bill',
    });
  assert.equal(expRes.status, 201);

  const dashRes = await request(app).get('/api/dashboard').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.body.stats.totalMonthlyRevenue, 3500);
  assert.equal(dashRes.body.stats.totalMonthlyCOGS, 2800);
  assert.equal(dashRes.body.stats.totalExpenses, 200);
  // 3500 - 2800 - 200 = 500
  assert.equal(dashRes.body.stats.estimatedNetProfit, 500);
  assert.equal(dashRes.body.stats.pendingCustomerPayments, 1800);
});

test('AI Assistant returns clearly labeled demo insights from real DB data when key is unset', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const aiRes = await request(app)
    .post('/api/ai/ask')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ question: 'What is my estimated profit?', language: 'en' });
  assert.equal(aiRes.status, 200);
  assert.equal(aiRes.body.mode, 'demo');
  assert.equal(aiRes.body.isDemo, true);
  assert.equal(aiRes.body.snapshot.estimatedNetProfit, 500);

  if (prevKey) process.env.GEMINI_API_KEY = prevKey;
});

test('Language preference updates and persists', async () => {
  const langRes = await request(app)
    .put('/api/settings/language')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ preferredLanguage: 'mr' });
  assert.equal(langRes.status, 200);
  assert.equal(langRes.body.preferredLanguage, 'mr');

  const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(meRes.body.user.preferredLanguage, 'mr');
});

test('Suppliers, Purchases (stock replenishment), and Analytics report', async () => {
  const supRes = await request(app)
    .post('/api/suppliers')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      name: 'Wholesale Partner',
      companyName: 'Pune Agro',
      mobile: '9800001122',
    });
  assert.equal(supRes.status, 201);
  const supplierId = supRes.body.supplier._id;

  const purRes = await request(app)
    .post('/api/purchases')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      supplierId,
      referenceNumber: 'INV-SUP-1',
      items: [{ productId: productAId, quantity: 5, costPrice: 410 }],
      amountPaid: 1000,
    });
  assert.equal(purRes.status, 201);
  assert.equal(purRes.body.purchase.paymentStatus, 'Partial');

  // Stock was 3 + 5 = 8
  const prodList = await request(app).get('/api/products').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(prodList.body.products[0].quantity, 8);

  const analyticsRes = await request(app).get('/api/analytics').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(analyticsRes.status, 200);
  assert.equal(analyticsRes.body.summary.totalRevenue, 3500);
  assert.equal(analyticsRes.body.summary.estimatedNetProfit, 500);
  assert.equal(analyticsRes.body.bestSellingProducts[0].quantitySold, 7);
});

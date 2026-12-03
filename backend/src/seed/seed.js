/**
 * SmartDukaan Demo Seed Script
 * Clearly identified sample data initializer for testing & demonstration.
 * Run: npm run seed (from root or backend)
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Shop from '../models/Shop.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import Supplier from '../models/Supplier.js';
import Sale from '../models/Sale.js';
import Expense from '../models/Expense.js';
import Purchase from '../models/Purchase.js';
import Payment from '../models/Payment.js';
import Notification from '../models/Notification.js';
import { syncShopAlerts } from '../utils/notifications.js';

const DEMO_EMAIL = 'demo@smartdukaan.in';

async function seed() {
  await connectDB();
  console.log('Connected to MongoDB for seeding...');

  const existingUser = await User.findOne({ email: DEMO_EMAIL });
  if (existingUser && existingUser.shopId) {
    const shopId = existingUser.shopId;
    await Promise.all([
      Product.deleteMany({ shopId }),
      Customer.deleteMany({ shopId }),
      Supplier.deleteMany({ shopId }),
      Sale.deleteMany({ shopId }),
      Expense.deleteMany({ shopId }),
      Purchase.deleteMany({ shopId }),
      Payment.deleteMany({ shopId }),
      Notification.deleteMany({ shopId }),
      Shop.deleteMany({ _id: shopId }),
      User.deleteMany({ _id: existingUser._id }),
    ]);
    console.log('Cleared existing demo shop data.');
  }

  const passwordHash = await bcrypt.hash('Smart@123', 10);
  const user = await User.create({
    name: 'Rajesh Sharma',
    email: DEMO_EMAIL,
    mobile: '9876543210',
    passwordHash,
    role: 'owner',
    preferredLanguage: 'en',
  });

  const shop = await Shop.create({
    ownerId: user._id,
    name: 'Shree Ganesh Kirana & General Store',
    category: 'Grocery / Kirana',
    address: 'Shop No. 12, Main Bazaar Road, Pune, Maharashtra 411001',
    phone: '9876543210',
    gstNumber: '27ABCDE1234F1Z5',
    upiId: 'ganeshkirana@upi',
    defaultGstPercent: 5,
    invoicePrefix: 'SGK',
    invoiceCounter: 1015,
  });

  user.shopId = shop._id;
  await user.save();

  const now = new Date();
  const daysFromNow = (days) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const daysAgo = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  const products = await Product.insertMany([
    {
      shopId: shop._id,
      name: 'Aashirvaad Shudh Chakki Atta (5kg)',
      sku: 'GR-ATTA-5K',
      category: 'Grains & Flour',
      purchasePrice: 215,
      sellingPrice: 255,
      quantity: 32,
      unit: 'pack',
      lowStockThreshold: 8,
      expiryDate: daysFromNow(120),
    },
    {
      shopId: shop._id,
      name: 'Fortune Sunlite Refined Oil (1L)',
      sku: 'OIL-FORT-1L',
      category: 'Cooking Oil',
      purchasePrice: 122,
      sellingPrice: 145,
      quantity: 45,
      unit: 'ltr',
      lowStockThreshold: 10,
      expiryDate: daysFromNow(180),
    },
    {
      shopId: shop._id,
      name: 'Tata Sampann Toor Dal (1kg)',
      sku: 'DAL-TOOR-1K',
      category: 'Pulses & Dal',
      purchasePrice: 138,
      sellingPrice: 168,
      quantity: 6,
      unit: 'kg',
      lowStockThreshold: 10, // Low stock!
      expiryDate: daysFromNow(90),
    },
    {
      shopId: shop._id,
      name: 'Amul Taaza Toned Milk (1L)',
      sku: 'DRY-AMUL-1L',
      category: 'Dairy & Beverages',
      purchasePrice: 64,
      sellingPrice: 74,
      quantity: 14,
      unit: 'pack',
      lowStockThreshold: 10,
      expiryDate: daysFromNow(5), // Expiring soon!
    },
    {
      shopId: shop._id,
      name: 'Tata Tea Gold (500g)',
      sku: 'BEV-TEA-500',
      category: 'Dairy & Beverages',
      purchasePrice: 245,
      sellingPrice: 290,
      quantity: 22,
      unit: 'pack',
      lowStockThreshold: 6,
    },
    {
      shopId: shop._id,
      name: 'Maggi 2-Minute Noodles (Pack of 12)',
      sku: 'SNK-MAG-12',
      category: 'Snacks & Instant',
      purchasePrice: 132,
      sellingPrice: 160,
      quantity: 4,
      unit: 'pack',
      lowStockThreshold: 8, // Low stock!
      expiryDate: daysFromNow(15), // Expiring soon!
    },
    {
      shopId: shop._id,
      name: 'Parle-G Gold Biscuits (Family Pack)',
      sku: 'SNK-PRLG-1',
      category: 'Snacks & Instant',
      purchasePrice: 18,
      sellingPrice: 25,
      quantity: 60,
      unit: 'pack',
      lowStockThreshold: 15,
    },
    {
      shopId: shop._id,
      name: 'Dettol Antiseptic Liquid (250ml)',
      sku: 'HYG-DET-250',
      category: 'Personal Care',
      purchasePrice: 112,
      sellingPrice: 138,
      quantity: 0, // Out of stock!
      unit: 'pcs',
      lowStockThreshold: 5,
    },
    {
      shopId: shop._id,
      name: 'India Gate Basmati Rice (5kg)',
      sku: 'GR-RICE-5K',
      category: 'Grains & Flour',
      purchasePrice: 440,
      sellingPrice: 525,
      quantity: 18,
      unit: 'pack',
      lowStockThreshold: 5,
    },
    {
      shopId: shop._id,
      name: 'Surf Excel Easy Wash (1kg)',
      sku: 'HOM-SURF-1K',
      category: 'Household',
      purchasePrice: 110,
      sellingPrice: 135,
      quantity: 26,
      unit: 'pack',
      lowStockThreshold: 6,
    },
  ]);

  const customers = await Customer.insertMany([
    {
      shopId: shop._id,
      name: 'Suresh Kulkarni',
      mobile: '9822110044',
      address: '24 Shaniwar Peth, Pune',
      totalCreditBalance: 1450,
      totalPurchasesAmount: 3250,
      totalPaidAmount: 1800,
      lastTransactionAt: daysAgo(2),
    },
    {
      shopId: shop._id,
      name: 'Meena Joshi',
      mobile: '9850123456',
      address: '108 Sadashiv Peth, Pune',
      totalCreditBalance: 820,
      totalPurchasesAmount: 2120,
      totalPaidAmount: 1300,
      lastTransactionAt: daysAgo(1),
    },
    {
      shopId: shop._id,
      name: 'Vikram Patil',
      mobile: '9765432109',
      address: 'Near Bus Stand, Pune',
      totalCreditBalance: 0,
      totalPurchasesAmount: 1890,
      totalPaidAmount: 1890,
      lastTransactionAt: daysAgo(3),
    },
    {
      shopId: shop._id,
      name: 'Anita Deshmukh',
      mobile: '9923456781',
      address: 'Kothrud Colony, Pune',
      totalCreditBalance: 2300,
      totalPurchasesAmount: 4300,
      totalPaidAmount: 2000,
      lastTransactionAt: daysAgo(4),
    },
  ]);

  // Seed Khata payment ledger entries matching balances
  await Payment.insertMany([
    {
      shopId: shop._id,
      customerId: customers[0]._id,
      type: 'credit',
      amount: 2250,
      paymentMethod: 'Udhar',
      balanceAfter: 2250,
      note: 'Monthly grocery Udhar',
      transactionDate: daysAgo(10),
      recordedBy: user._id,
    },
    {
      shopId: shop._id,
      customerId: customers[0]._id,
      type: 'payment',
      amount: 800,
      paymentMethod: 'UPI',
      balanceAfter: 1450,
      note: 'Partial payment via GPay',
      transactionDate: daysAgo(2),
      recordedBy: user._id,
    },
    {
      shopId: shop._id,
      customerId: customers[1]._id,
      type: 'credit',
      amount: 820,
      paymentMethod: 'Udhar',
      balanceAfter: 820,
      note: 'Dairy & kitchen items',
      transactionDate: daysAgo(1),
      recordedBy: user._id,
    },
    {
      shopId: shop._id,
      customerId: customers[3]._id,
      type: 'credit',
      amount: 2300,
      paymentMethod: 'Udhar',
      balanceAfter: 2300,
      note: 'Festival groceries on credit',
      transactionDate: daysAgo(4),
      recordedBy: user._id,
    },
  ]);

  const suppliers = await Supplier.insertMany([
    {
      shopId: shop._id,
      name: 'Mahesh Agarwal',
      companyName: 'Mahalaxmi Wholesale Traders',
      mobile: '9823001122',
      email: 'sales@mahalaxmiwholesale.in',
      address: 'Market Yard, Gultekdi, Pune',
      gstNumber: '27MAHWH9988K1Z2',
      category: 'Grains & Staples',
      totalPurchasedAmount: 28500,
      pendingPayable: 3500,
    },
    {
      shopId: shop._id,
      name: 'Prakash Nair',
      companyName: 'Sahyadri FMCG Distributors',
      mobile: '9890112233',
      address: 'Swargate Industrial Estate, Pune',
      category: 'FMCG & Personal Care',
      totalPurchasedAmount: 19200,
      pendingPayable: 0,
    },
  ]);

  await Purchase.create({
    shopId: shop._id,
    supplierId: suppliers[0]._id,
    supplierName: `${suppliers[0].name} (${suppliers[0].companyName})`,
    referenceNumber: 'MWT-2026-441',
    items: [
      {
        productId: products[0]._id,
        name: products[0].name,
        sku: products[0].sku,
        quantity: 20,
        costPrice: 215,
        lineTotal: 4300,
      },
      {
        productId: products[8]._id,
        name: products[8].name,
        sku: products[8].sku,
        quantity: 10,
        costPrice: 440,
        lineTotal: 4400,
      },
    ],
    totalAmount: 8700,
    amountPaid: 5200,
    paymentStatus: 'Partial',
    purchaseDate: daysAgo(7),
    createdBy: user._id,
  });

  // Create realistic sales across the past 12 days including today
  const sampleOrders = [
    { daysBack: 0, inv: 'SGK-26-1015', method: 'UPI', cust: customers[2], items: [[0, 2], [1, 2], [6, 4]] },
    { daysBack: 0, inv: 'SGK-26-1014', method: 'Cash', cust: null, items: [[3, 3], [4, 1], [6, 2]] },
    { daysBack: 1, inv: 'SGK-26-1013', method: 'Udhar', cust: customers[1], items: [[3, 2], [2, 2], [9, 2]] },
    { daysBack: 2, inv: 'SGK-26-1012', method: 'UPI', cust: customers[0], items: [[8, 1], [1, 3], [5, 2]] },
    { daysBack: 3, inv: 'SGK-26-1011', method: 'Cash', cust: customers[2], items: [[0, 3], [4, 2]] },
    { daysBack: 4, inv: 'SGK-26-1010', method: 'Udhar', cust: customers[3], items: [[8, 2], [1, 4], [2, 3]] },
    { daysBack: 6, inv: 'SGK-26-1009', method: 'Card', cust: null, items: [[0, 2], [9, 3], [6, 5]] },
    { daysBack: 8, inv: 'SGK-26-1008', method: 'UPI', cust: null, items: [[1, 3], [4, 2], [5, 2]] },
    { daysBack: 10, inv: 'SGK-26-1007', method: 'Cash', cust: customers[0], items: [[0, 4], [8, 2]] },
  ];

  const salesDocs = sampleOrders.map((o) => {
    const items = o.items.map(([idx, qty]) => {
      const p = products[idx];
      return {
        productId: p._id,
        name: p.name,
        sku: p.sku,
        quantity: qty,
        unit: p.unit,
        purchasePrice: p.purchasePrice,
        sellingPrice: p.sellingPrice,
        lineTotal: p.sellingPrice * qty,
      };
    });
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const totalCost = items.reduce((s, i) => s + i.purchasePrice * i.quantity, 0);
    return {
      shopId: shop._id,
      invoiceNumber: o.inv,
      customerId: o.cust ? o.cust._id : null,
      customerName: o.cust ? o.cust.name : 'Walk-in Customer',
      customerMobile: o.cust ? o.cust.mobile : '',
      items,
      subtotal,
      discountType: 'amount',
      discountValue: 0,
      discountAmount: 0,
      gstEnabled: false,
      gstPercent: 0,
      gstAmount: 0,
      totalAmount: subtotal,
      totalCost,
      paymentMethod: o.method,
      amountPaid: o.method === 'Udhar' ? 0 : subtotal,
      creditAmount: o.method === 'Udhar' ? subtotal : 0,
      saleDate: daysAgo(o.daysBack),
      createdBy: user._id,
    };
  });

  await Sale.insertMany(salesDocs);

  await Expense.insertMany([
    {
      shopId: shop._id,
      category: 'Rent',
      amount: 12000,
      date: daysAgo(9),
      description: 'Monthly shop rent',
      paymentMethod: 'Bank Transfer',
      createdBy: user._id,
    },
    {
      shopId: shop._id,
      category: 'Electricity & Utilities',
      amount: 2150,
      date: daysAgo(5),
      description: 'MSEDCL shop electricity bill',
      paymentMethod: 'UPI',
      createdBy: user._id,
    },
    {
      shopId: shop._id,
      category: 'Transport & Delivery',
      amount: 650,
      date: daysAgo(2),
      description: 'Tempo delivery from Market Yard',
      paymentMethod: 'Cash',
      createdBy: user._id,
    },
    {
      shopId: shop._id,
      category: 'Packaging & Supplies',
      amount: 420,
      date: daysAgo(0),
      description: 'Carry bags and billing thermal rolls',
      paymentMethod: 'Cash',
      createdBy: user._id,
    },
  ]);

  await syncShopAlerts(shop._id);

  console.log('Seed completed successfully!');
  console.log(`Demo Login Email: ${DEMO_EMAIL}`);
  console.log('Demo Password:    Smart@123');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

import mongoose from 'mongoose';

export const SHOP_CATEGORIES = [
  'Grocery / Kirana',
  'Medical / Pharmacy',
  'Clothing & Apparel',
  'Electronics & Mobile',
  'General Store',
  'Bakery & Dairy',
  'Hardware & Paints',
  'Stationery & Books',
  'Other',
];

const shopSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Shop name is required'],
      trim: true,
      maxlength: 150,
    },
    category: {
      type: String,
      required: [true, 'Shop category is required'],
      enum: SHOP_CATEGORIES,
      default: 'Grocery / Kirana',
    },
    address: {
      type: String,
      required: [true, 'Shop address is required'],
      trim: true,
      maxlength: 300,
    },
    phone: {
      type: String,
      trim: true,
    },
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    upiId: {
      type: String,
      trim: true,
      default: '',
    },
    defaultGstPercent: {
      type: Number,
      min: 0,
      max: 28,
      default: 5,
    },
    invoicePrefix: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'SD',
      maxlength: 10,
    },
    invoiceCounter: {
      type: Number,
      default: 1000,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Shop', shopSchema);

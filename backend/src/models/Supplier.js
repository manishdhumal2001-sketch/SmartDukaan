import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
      maxlength: 120,
    },
    companyName: {
      type: String,
      trim: true,
      default: '',
      maxlength: 150,
    },
    mobile: {
      type: String,
      required: [true, 'Supplier mobile number is required'],
      trim: true,
      match: [/^[0-9+\-\s]{10,15}$/, 'Please enter a valid mobile number'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
      maxlength: 250,
    },
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
    },
    totalPurchasedAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
    pendingPayable: {
      type: Number,
      min: 0,
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

supplierSchema.index({ shopId: 1, name: 1 });

export default mongoose.model('Supplier', supplierSchema);

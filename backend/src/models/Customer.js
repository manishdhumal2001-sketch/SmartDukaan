import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      maxlength: 120,
    },
    mobile: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
      match: [/^[0-9+\-\s]{10,15}$/, 'Please enter a valid mobile number'],
    },
    address: {
      type: String,
      trim: true,
      default: '',
      maxlength: 250,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    totalCreditBalance: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalPurchasesAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalPaidAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
    lastTransactionAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

customerSchema.index({ shopId: 1, mobile: 1 }, { unique: true });
customerSchema.index({ shopId: 1, totalCreditBalance: -1 });

export default mongoose.model('Customer', customerSchema);

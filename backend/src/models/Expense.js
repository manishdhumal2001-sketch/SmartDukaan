import mongoose from 'mongoose';

export const EXPENSE_CATEGORIES = [
  'Rent',
  'Electricity & Utilities',
  'Staff Salary',
  'Transport & Delivery',
  'Packaging & Supplies',
  'Maintenance & Repairs',
  'Marketing',
  'Other',
];

const expenseSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true,
    },
    category: {
      type: String,
      required: [true, 'Expense category is required'],
      enum: EXPENSE_CATEGORIES,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      default: Date.now,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank Transfer', 'Card'],
      default: 'Cash',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

expenseSchema.index({ shopId: 1, date: -1 });

export default mongoose.model('Expense', expenseSchema);

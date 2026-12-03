import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['low_stock', 'out_of_stock', 'expiry_soon', 'expired', 'udhar_due', 'system'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      default: 'warning',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    relatedModel: {
      type: String,
      enum: ['Product', 'Customer', 'Sale', 'Purchase', null],
      default: null,
    },
    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    dedupeKey: {
      type: String,
      index: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ shopId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ shopId: 1, dedupeKey: 1 });

export default mongoose.model('Notification', notificationSchema);

import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Shop, { SHOP_CATEGORIES } from '../models/Shop.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.put('/profile', async (req, res, next) => {
  try {
    const { name, mobile, preferredLanguage, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');

    if (name !== undefined && String(name).trim()) {
      user.name = String(name).trim();
    }
    if (mobile !== undefined && String(mobile).trim()) {
      user.mobile = String(mobile).trim();
    }
    if (preferredLanguage && ['en', 'hi', 'mr'].includes(preferredLanguage)) {
      user.preferredLanguage = preferredLanguage;
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password.' });
      }
      const match = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!match) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters.' });
      }
      user.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    await user.save();

    res.json({
      message: 'Profile updated successfully.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        preferredLanguage: user.preferredLanguage,
        shopId: user.shopId,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/language', async (req, res, next) => {
  try {
    const { preferredLanguage } = req.body;
    if (!['en', 'hi', 'mr'].includes(preferredLanguage)) {
      return res.status(400).json({ message: 'Unsupported language code.' });
    }
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { preferredLanguage },
      { new: true }
    );
    res.json({
      message: 'Language preference saved.',
      preferredLanguage: user.preferredLanguage,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/shop', async (req, res, next) => {
  try {
    const {
      name,
      category,
      address,
      phone,
      gstNumber,
      upiId,
      defaultGstPercent,
      invoicePrefix,
    } = req.body;

    const shop = await Shop.findById(req.shopId);
    if (!shop) {
      return res.status(404).json({ message: 'Shop not found.' });
    }

    if (name !== undefined && String(name).trim()) shop.name = String(name).trim();
    if (category && SHOP_CATEGORIES.includes(category)) shop.category = category;
    if (address !== undefined && String(address).trim()) shop.address = String(address).trim();
    if (phone !== undefined) shop.phone = String(phone).trim();
    if (gstNumber !== undefined) shop.gstNumber = String(gstNumber).trim().toUpperCase();
    if (upiId !== undefined) shop.upiId = String(upiId).trim();
    if (defaultGstPercent !== undefined) {
      const gst = Number(defaultGstPercent);
      if (!Number.isNaN(gst) && gst >= 0 && gst <= 28) {
        shop.defaultGstPercent = gst;
      }
    }
    if (invoicePrefix !== undefined && String(invoicePrefix).trim()) {
      shop.invoicePrefix = String(invoicePrefix).trim().toUpperCase().slice(0, 10);
    }

    await shop.save();
    res.json({ message: 'Shop settings updated successfully.', shop });
  } catch (err) {
    next(err);
  }
});

export default router;

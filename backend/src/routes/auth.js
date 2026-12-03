import crypto from 'crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Shop, { SHOP_CATEGORIES } from '../models/Shop.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = express.Router();

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    preferredLanguage: user.preferredLanguage || 'en',
    shopId: user.shopId,
    createdAt: user.createdAt,
  };
}

router.get('/categories', (_req, res) => {
  res.json({ categories: SHOP_CATEGORIES });
});

router.post('/register', async (req, res, next) => {
  try {
    const {
      name,
      shopName,
      mobile,
      email,
      password,
      shopCategory,
      shopAddress,
      preferredLanguage,
    } = req.body;

    if (!name || !shopName || !mobile || !email || !password || !shopAddress) {
      return res.status(400).json({
        message: 'All required fields (name, shop name, mobile, email, password, shop address) must be filled.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      mobile: String(mobile).trim(),
      passwordHash,
      role: 'owner',
      preferredLanguage: ['en', 'hi', 'mr'].includes(preferredLanguage) ? preferredLanguage : 'en',
    });

    const shop = await Shop.create({
      ownerId: user._id,
      name: String(shopName).trim(),
      category: SHOP_CATEGORIES.includes(shopCategory) ? shopCategory : 'Grocery / Kirana',
      address: String(shopAddress).trim(),
      phone: String(mobile).trim(),
    });

    user.shopId = shop._id;
    await user.save();

    const token = signToken(user);

    res.status(201).json({
      message: 'Account and shop created successfully!',
      token,
      user: sanitizeUser(user),
      shop,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const shop = await Shop.findById(user.shopId);
    const token = signToken(user);

    res.json({
      message: 'Login successful',
      token,
      user: sanitizeUser(user),
      shop,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Please enter your registered email address.' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      return res.json({
        message: 'If an account matches this email, password reset instructions have been prepared.',
        emailFound: false,
      });
    }

    const rawToken = crypto.randomBytes(20).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetTokenHash = tokenHash;
    user.resetTokenExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const response = {
      message: 'Password reset token generated (valid for 30 minutes).',
      emailConfigured: false,
    };

    if (process.env.NODE_ENV !== 'production') {
      response.devResetToken = rawToken;
    }

    res.json(response);
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword) {
      return res.status(400).json({ message: 'Email, reset token, and new password are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const tokenHash = crypto.createHash('sha256').update(String(token).trim()).digest('hex');
    const user = await User.findOne({
      email: String(email).toLowerCase().trim(),
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { $gt: new Date() },
    }).select('+passwordHash +resetTokenHash +resetTokenExpiresAt');

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset token.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetTokenHash = undefined;
    user.resetTokenExpiresAt = undefined;
    await user.save();

    res.json({ message: 'Password reset successful. You can now log in with your new password.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const shop = await Shop.findById(req.shopId);
    res.json({
      user: sanitizeUser(req.user),
      shop,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, (_req, res) => {
  res.json({ message: 'Logged out successfully.' });
});

export default router;

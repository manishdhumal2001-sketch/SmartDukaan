import express from 'express';
import Supplier from '../models/Supplier.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { q } = req.query;
    const filter = { shopId: req.shopId };
    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { companyName: regex }, { mobile: regex }, { category: regex }];
    }

    const suppliers = await Supplier.find(filter).sort({ updatedAt: -1 });
    res.json({ suppliers });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, companyName, mobile, email, address, gstNumber, category, notes } = req.body;
    if (!name || !mobile) {
      return res.status(400).json({ message: 'Supplier name and mobile number are required.' });
    }

    const supplier = await Supplier.create({
      shopId: req.shopId,
      name: String(name).trim(),
      companyName: companyName ? String(companyName).trim() : '',
      mobile: String(mobile).trim(),
      email: email ? String(email).trim().toLowerCase() : '',
      address: address ? String(address).trim() : '',
      gstNumber: gstNumber ? String(gstNumber).trim().toUpperCase() : '',
      category: category ? String(category).trim() : 'General',
      notes: notes ? String(notes).trim() : '',
    });

    res.status(201).json({ message: 'Supplier added successfully.', supplier });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const supplier = await Supplier.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found.' });
    }

    const fields = ['name', 'companyName', 'mobile', 'email', 'address', 'gstNumber', 'category', 'notes'];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        supplier[f] = f === 'gstNumber'
          ? String(req.body[f]).trim().toUpperCase()
          : String(req.body[f]).trim();
      }
    }

    await supplier.save();
    res.json({ message: 'Supplier updated successfully.', supplier });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const supplier = await Supplier.findOneAndDelete({ _id: req.params.id, shopId: req.shopId });
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found.' });
    }
    res.json({ message: 'Supplier deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;

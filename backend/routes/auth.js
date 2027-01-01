const express = require('express');
const User = require('../models/User');
const { signToken, protect } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, mobile, email, password, village, district, state } = req.body;
    if (!name || !mobile || !email || !password) {
      return res.status(400).json({ ok: false, error: 'Name, mobile number, email, and password are required.' });
    }
    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ ok: false, error: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: name.trim(),
      mobile: mobile.trim(),
      email: email.trim().toLowerCase(),
      password,
      role: 'farmer',
      village: (village || '').trim(),
      district: (district || '').trim(),
      state: (state || 'Karnataka').trim(),
    });

    const token = signToken(user._id);
    res.status(201).json({
      ok: true,
      token,
      user: user.toSafeJSON(),
      message: 'Farmer account registered successfully!',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ ok: false, error: 'Email and password are required.' });
    }
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ ok: false, error: 'Invalid email or password.' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ ok: false, error: 'Account is suspended. Please contact administrator.' });
    }

    const token = signToken(user._id);
    res.json({
      ok: true,
      token,
      user: user.toSafeJSON(),
      message: 'Signed in successfully!',
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ ok: true, user: req.user.toSafeJSON() });
});

// PUT /api/auth/profile
router.put('/profile', protect, async (req, res, next) => {
  try {
    const { name, mobile, village, district, state, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    if (name) user.name = name.trim();
    if (mobile) user.mobile = mobile.trim();
    if (village !== undefined) user.village = village.trim();
    if (district !== undefined) user.district = district.trim();
    if (state !== undefined) user.state = state.trim();
    if (newPassword) {
      if (String(newPassword).length < 6) {
        return res.status(400).json({ ok: false, error: 'New password must be at least 6 characters.' });
      }
      user.password = newPassword;
    }
    await user.save();
    res.json({ ok: true, user: user.toSafeJSON(), message: 'Profile updated successfully!' });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/location — Save farmer's latest GPS coordinates
router.put('/location', protect, async (req, res, next) => {
  try {
    const lat = Number(req.body.latitude);
    const lng = Number(req.body.longitude);
    const accuracy = req.body.accuracy !== undefined ? Number(req.body.accuracy) : null;

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ ok: false, error: 'Valid latitude and longitude are required.' });
    }

    req.user.latestGps = {
      latitude: lat,
      longitude: lng,
      accuracy,
      updatedAt: new Date(),
    };
    await req.user.save();

    res.json({
      ok: true,
      latestGps: req.user.latestGps,
      user: req.user.toSafeJSON(),
      message: 'Current GPS location saved.',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

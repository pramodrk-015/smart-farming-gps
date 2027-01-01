const express = require('express');
const User = require('../models/User');
const Field = require('../models/Field');
const Tractor = require('../models/Tractor');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

router.use(protect, adminOnly);

// GET /api/admin/stats
router.get('/stats', async (req, res, next) => {
  try {
    const [totalFarmers, totalAdmins, totalFields, totalTractors, activeTracking, areaAgg, soilAgg, statusAgg] =
      await Promise.all([
        User.countDocuments({ role: 'farmer' }),
        User.countDocuments({ role: 'admin' }),
        Field.countDocuments(),
        Tractor.countDocuments(),
        Tractor.countDocuments({ trackingEnabled: true }),
        Field.aggregate([{ $group: { _id: null, totalAcres: { $sum: '$areaAcres' } } }]),
        Field.aggregate([{ $group: { _id: '$soilType', count: { $sum: 1 }, acres: { $sum: '$areaAcres' } } }]),
        Tractor.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      ]);

    res.json({
      ok: true,
      stats: {
        totalFarmers,
        totalAdmins,
        totalFields,
        totalTractors,
        activeTracking,
        totalAreaAcres: Math.round(((areaAgg[0]?.totalAcres) || 0) * 100) / 100,
        fieldsBySoil: soilAgg.map((x) => ({ label: x._id, count: x.count, acres: Math.round(x.acres * 100) / 100 })),
        tractorsByStatus: statusAgg.map((x) => ({ label: x._id, count: x.count })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/users
router.get('/users', async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    const fieldCounts = await Field.aggregate([
      { $group: { _id: '$farmer', count: { $sum: 1 }, acres: { $sum: '$areaAcres' } } },
    ]);
    const map = Object.fromEntries(fieldCounts.map((f) => [String(f._id), f]));

    const enriched = users.map((u) => ({
      ...u.toSafeJSON(),
      fieldCount: map[String(u._id)]?.count || 0,
      totalAcres: Math.round((map[String(u._id)]?.acres || 0) * 100) / 100,
    }));
    res.json({ ok: true, users: enriched });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id
router.patch('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ ok: false, error: 'User not found.' });
    if (req.body.status && ['active', 'blocked'].includes(req.body.status)) {
      user.status = req.body.status;
    }
    if (req.body.role && ['farmer', 'admin'].includes(req.body.role)) {
      user.role = req.body.role;
    }
    await user.save();
    res.json({ ok: true, user: user.toSafeJSON(), message: 'User account updated.' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ ok: false, error: 'Cannot delete your own active admin account.' });
    }
    await Field.deleteMany({ farmer: req.params.id });
    await Tractor.deleteMany({ owner: req.params.id });
    await User.findByIdAndDelete(req.params.id);
    res.json({ ok: true, message: 'User and associated records removed.' });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/reports/:type (fields | tractors | farmers) — returns CSV download
router.get('/reports/:type', async (req, res, next) => {
  try {
    const type = req.params.type;
    const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    let csv = '';
    if (type === 'fields') {
      const rows = await Field.find().sort({ district: 1, village: 1 });
      csv = 'Field ID,Field Name,Farmer Name,Village,District,Area (Acres),Calculated Area (Acres),Soil Type,Crop Type,Water Availability,Latitude,Longitude,Boundary Points,Updated At\n';
      csv += rows
        .map((r) =>
          [
            r.fieldId, r.fieldName, r.farmerName, r.village, r.district,
            r.areaAcres, r.calculatedAreaAcres, r.soilType, r.cropType, r.waterAvailability,
            r.latitude, r.longitude, (r.boundaryPoints || []).length, r.updatedAt?.toISOString() || '',
          ].map(escCsv).join(',')
        )
        .join('\n');
    } else if (type === 'tractors') {
      const rows = await Tractor.find().populate('assignedField', 'fieldId fieldName village latitude longitude');
      csv = 'Tractor Number,Brand/Model,HP,Operator,Phone,Status,Assigned Field ID,Assigned Field,Target Lat,Target Lng,Live Tracking,Current Lat,Current Lng\n';
      csv += rows
        .map((t) =>
          [
            t.tractorNumber, t.brandModel, t.horsepower, t.operatorName, t.operatorPhone, t.status,
            t.assignedField?.fieldId || '', t.assignedField?.fieldName || '',
            t.assignedField?.latitude || '', t.assignedField?.longitude || '',
            t.trackingEnabled ? 'Yes' : 'No',
            t.currentLocation?.latitude || '', t.currentLocation?.longitude || '',
          ].map(escCsv).join(',')
        )
        .join('\n');
    } else if (type === 'farmers') {
      const rows = await User.find({ role: 'farmer' }).sort({ name: 1 });
      csv = 'Name,Mobile,Email,Village,District,State,Status,Latest Lat,Latest Lng,Registered At\n';
      csv += rows
        .map((u) =>
          [
            u.name, u.mobile, u.email, u.village, u.district, u.state, u.status,
            u.latestGps?.latitude || '', u.latestGps?.longitude || '', u.createdAt?.toISOString() || '',
          ].map(escCsv).join(',')
        )
        .join('\n');
    } else {
      return res.status(400).json({ ok: false, error: 'Invalid report type. Use fields, tractors, or farmers.' });
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="smart-farming-${type}-report.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

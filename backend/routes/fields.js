const express = require('express');
const Field = require('../models/Field');
const { protect } = require('../middleware/auth');
const { calculatePolygonAreaAcres } = require('../utils/geo');

const router = express.Router();

// GET /api/fields — List fields (supports ?q=, ?scope=mine|all, ?soilType=, ?waterAvailability=)
router.get('/', protect, async (req, res, next) => {
  try {
    const { q, scope, soilType, waterAvailability, district } = req.query;
    const filter = {};

    // Farmers see their own fields by default; admins or ?scope=all (for search/operators) can see all
    if (req.user.role !== 'admin' && scope !== 'all') {
      filter.farmer = req.user._id;
    }

    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { farmerName: regex },
        { village: regex },
        { district: regex },
        { fieldId: regex },
        { fieldName: regex },
        { cropType: regex },
      ];
    }

    if (soilType && soilType !== 'All') filter.soilType = soilType;
    if (waterAvailability && waterAvailability !== 'All') filter.waterAvailability = waterAvailability;
    if (district && district !== 'All') filter.district = new RegExp(String(district).trim(), 'i');

    const fields = await Field.find(filter)
      .populate('farmer', 'name mobile email village district')
      .sort({ updatedAt: -1 });

    res.json({ ok: true, fields, count: fields.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/fields/:id
router.get('/:id', protect, async (req, res, next) => {
  try {
    const field = await Field.findById(req.params.id).populate('farmer', 'name mobile email village district');
    if (!field) return res.status(404).json({ ok: false, error: 'Agricultural field not found.' });
    res.json({ ok: true, field });
  } catch (err) {
    next(err);
  }
});

// POST /api/fields — Register a new agricultural field
router.post('/', protect, async (req, res, next) => {
  try {
    const {
      farmerName,
      fieldId,
      fieldName,
      village,
      district,
      areaAcres,
      soilType,
      cropType,
      waterAvailability,
      latitude,
      longitude,
      gpsAccuracyMeters,
      boundaryPoints,
      notes,
    } = req.body;

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ ok: false, error: 'Valid GPS latitude and longitude are required.' });
    }

    const cleanBoundary = Array.isArray(boundaryPoints)
      ? boundaryPoints
          .map((p) => ({ lat: Number(p.lat), lng: Number(p.lng) }))
          .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
      : [];

    const computedAcres = cleanBoundary.length >= 3 ? calculatePolygonAreaAcres(cleanBoundary) : 0;
    const finalAcres = Number(areaAcres) > 0 ? Number(areaAcres) : computedAcres;

    if (!finalAcres || finalAcres <= 0) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter land area in acres or draw at least 3 boundary points on the map.',
      });
    }

    const generatedId =
      fieldId && String(fieldId).trim()
        ? String(fieldId).trim().toUpperCase()
        : `FLD-${Date.now().toString().slice(-5)}-${Math.floor(10 + Math.random() * 90)}`;

    const field = await Field.create({
      farmer: req.user._id,
      farmerName: (farmerName || req.user.name).trim(),
      fieldId: generatedId,
      fieldName: (fieldName || `${cropType || 'Farm'} Plot`).trim(),
      village: (village || req.user.village || '').trim(),
      district: (district || req.user.district || '').trim(),
      areaAcres: finalAcres,
      calculatedAreaAcres: computedAcres,
      soilType: soilType || 'Red Loamy',
      cropType: (cropType || '').trim(),
      waterAvailability: waterAvailability || 'Borewell',
      latitude: lat,
      longitude: lng,
      gpsAccuracyMeters: gpsAccuracyMeters !== undefined ? Number(gpsAccuracyMeters) : null,
      boundaryPoints: cleanBoundary,
      notes: (notes || '').trim(),
      gpsUpdatedAt: new Date(),
    });

    // Also update farmer's latest GPS snapshot
    req.user.latestGps = {
      latitude: lat,
      longitude: lng,
      accuracy: gpsAccuracyMeters !== undefined ? Number(gpsAccuracyMeters) : null,
      updatedAt: new Date(),
    };
    await req.user.save();

    res.status(201).json({
      ok: true,
      field,
      message: `Field "${field.fieldName}" (${field.fieldId}) saved with GPS coordinates!`,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/fields/:id — Update field info, GPS location, or boundary points
router.put('/:id', protect, async (req, res, next) => {
  try {
    const field = await Field.findById(req.params.id);
    if (!field) return res.status(404).json({ ok: false, error: 'Field not found.' });

    if (req.user.role !== 'admin' && String(field.farmer) !== String(req.user._id)) {
      return res.status(403).json({ ok: false, error: 'You can only update your own fields.' });
    }

    const updatable = [
      'farmerName',
      'fieldId',
      'fieldName',
      'village',
      'district',
      'areaAcres',
      'soilType',
      'cropType',
      'waterAvailability',
      'notes',
    ];
    updatable.forEach((key) => {
      if (req.body[key] !== undefined) field[key] = req.body[key];
    });

    if (req.body.latitude !== undefined && req.body.longitude !== undefined) {
      const lat = Number(req.body.latitude);
      const lng = Number(req.body.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        field.latitude = lat;
        field.longitude = lng;
        field.gpsUpdatedAt = new Date();
      }
    }
    if (req.body.gpsAccuracyMeters !== undefined) {
      field.gpsAccuracyMeters = Number(req.body.gpsAccuracyMeters);
    }
    if (Array.isArray(req.body.boundaryPoints)) {
      field.boundaryPoints = req.body.boundaryPoints
        .map((p) => ({ lat: Number(p.lat), lng: Number(p.lng) }))
        .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
      field.calculatedAreaAcres =
        field.boundaryPoints.length >= 3 ? calculatePolygonAreaAcres(field.boundaryPoints) : 0;
    }

    await field.save();
    res.json({ ok: true, field, message: 'Field updated successfully!' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/fields/:id
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const field = await Field.findById(req.params.id);
    if (!field) return res.status(404).json({ ok: false, error: 'Field not found.' });
    if (req.user.role !== 'admin' && String(field.farmer) !== String(req.user._id)) {
      return res.status(403).json({ ok: false, error: 'You can only delete your own fields.' });
    }
    await field.deleteOne();
    res.json({ ok: true, message: 'Field deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

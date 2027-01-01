const express = require('express');
const Tractor = require('../models/Tractor');
const Field = require('../models/Field');
const { protect } = require('../middleware/auth');
const { haversineKm } = require('../utils/geo');

const router = express.Router();

// GET /api/tractors
router.get('/', protect, async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' || req.query.scope === 'all'
      ? {}
      : { $or: [{ owner: req.user._id }, { assignedFarmer: req.user._id }] };

    const tractors = await Tractor.find(filter)
      .populate('owner', 'name mobile')
      .populate('assignedFarmer', 'name mobile village district')
      .populate('assignedField', 'fieldId fieldName village district latitude longitude areaAcres cropType boundaryPoints')
      .sort({ updatedAt: -1 });

    // Include straight-line distance from tractor to assigned field
    const enriched = tractors.map((t) => {
      const obj = t.toObject();
      if (
        obj.currentLocation &&
        obj.currentLocation.latitude != null &&
        obj.currentLocation.longitude != null &&
        obj.assignedField &&
        obj.assignedField.latitude != null
      ) {
        obj.distanceToFieldKm = haversineKm(
          obj.currentLocation.latitude,
          obj.currentLocation.longitude,
          obj.assignedField.latitude,
          obj.assignedField.longitude
        );
      } else {
        obj.distanceToFieldKm = null;
      }
      return obj;
    });

    res.json({ ok: true, tractors: enriched, count: enriched.length });
  } catch (err) {
    next(err);
  }
});

// POST /api/tractors — Register a tractor
router.post('/', protect, async (req, res, next) => {
  try {
    const {
      tractorNumber,
      brandModel,
      horsepower,
      operatorName,
      operatorPhone,
      status,
      assignedFieldId,
      taskDescription,
    } = req.body;

    if (!tractorNumber || !brandModel || !operatorName || !operatorPhone) {
      return res.status(400).json({
        ok: false,
        error: 'Tractor number, brand/model, operator name, and operator mobile are required.',
      });
    }

    let assignedField = null;
    let assignedFarmer = null;
    if (assignedFieldId) {
      const fld = await Field.findById(assignedFieldId);
      if (fld) {
        assignedField = fld._id;
        assignedFarmer = fld.farmer;
      }
    }

    const tractor = await Tractor.create({
      owner: req.user._id,
      tractorNumber: String(tractorNumber).trim().toUpperCase(),
      brandModel: String(brandModel).trim(),
      horsepower: Number(horsepower) || 45,
      operatorName: String(operatorName).trim(),
      operatorPhone: String(operatorPhone).trim(),
      status: assignedField ? 'Assigned' : (status || 'Available'),
      assignedFarmer,
      assignedField,
      taskDescription: (taskDescription || '').trim(),
    });

    const populated = await Tractor.findById(tractor._id)
      .populate('assignedFarmer', 'name mobile')
      .populate('assignedField', 'fieldId fieldName village district latitude longitude areaAcres cropType');

    res.status(201).json({
      ok: true,
      tractor: populated,
      message: `Tractor ${tractor.tractorNumber} registered successfully!`,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/tractors/:id — Update tractor details
router.put('/:id', protect, async (req, res, next) => {
  try {
    const tractor = await Tractor.findById(req.params.id);
    if (!tractor) return res.status(404).json({ ok: false, error: 'Tractor not found.' });
    if (req.user.role !== 'admin' && String(tractor.owner) !== String(req.user._id)) {
      return res.status(403).json({ ok: false, error: 'Not authorized to update this tractor.' });
    }

    const keys = ['tractorNumber', 'brandModel', 'horsepower', 'operatorName', 'operatorPhone', 'status', 'taskDescription'];
    keys.forEach((k) => {
      if (req.body[k] !== undefined) tractor[k] = req.body[k];
    });
    await tractor.save();

    const populated = await Tractor.findById(tractor._id)
      .populate('assignedFarmer', 'name mobile')
      .populate('assignedField', 'fieldId fieldName village district latitude longitude areaAcres cropType');

    res.json({ ok: true, tractor: populated, message: 'Tractor updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tractors/:id/assign — Assign tractor to farmer & field
router.patch('/:id/assign', protect, async (req, res, next) => {
  try {
    const tractor = await Tractor.findById(req.params.id);
    if (!tractor) return res.status(404).json({ ok: false, error: 'Tractor not found.' });

    const { fieldId, taskDescription, status } = req.body;
    if (!fieldId) {
      tractor.assignedField = null;
      tractor.assignedFarmer = null;
      tractor.status = 'Available';
      tractor.taskDescription = '';
    } else {
      const fld = await Field.findById(fieldId);
      if (!fld) return res.status(404).json({ ok: false, error: 'Selected agricultural field not found.' });
      tractor.assignedField = fld._id;
      tractor.assignedFarmer = fld.farmer;
      tractor.status = status || 'Assigned';
      tractor.taskDescription = (taskDescription || tractor.taskDescription || '').trim();
    }

    await tractor.save();
    const populated = await Tractor.findById(tractor._id)
      .populate('assignedFarmer', 'name mobile village district')
      .populate('assignedField', 'fieldId fieldName village district latitude longitude areaAcres cropType boundaryPoints');

    res.json({
      ok: true,
      tractor: populated,
      message: populated.assignedField
        ? `Tractor assigned to ${populated.assignedField.fieldName} (${populated.assignedField.fieldId}).`
        : 'Tractor unassigned and marked Available.',
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tractors/:id/location — Live GPS tracking update
router.patch('/:id/location', protect, async (req, res, next) => {
  try {
    const tractor = await Tractor.findById(req.params.id);
    if (!tractor) return res.status(404).json({ ok: false, error: 'Tractor not found.' });

    const { trackingEnabled, latitude, longitude, speedKmh, accuracyMeters } = req.body;
    if (typeof trackingEnabled === 'boolean') {
      tractor.trackingEnabled = trackingEnabled;
    }

    if (latitude !== undefined && longitude !== undefined) {
      const lat = Number(latitude);
      const lng = Number(longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return res.status(400).json({ ok: false, error: 'Invalid GPS coordinates.' });
      }
      tractor.currentLocation = {
        latitude: lat,
        longitude: lng,
        speedKmh: Number(speedKmh) || 0,
        accuracyMeters: accuracyMeters !== undefined ? Number(accuracyMeters) : null,
        updatedAt: new Date(),
      };
      if (tractor.status === 'Assigned' && tractor.trackingEnabled) {
        tractor.status = 'En Route';
      }
    }

    await tractor.save();
    res.json({
      ok: true,
      tractor,
      message: tractor.trackingEnabled ? 'Tractor live GPS updated.' : 'GPS tracking paused.',
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/tractors/:id
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const tractor = await Tractor.findById(req.params.id);
    if (!tractor) return res.status(404).json({ ok: false, error: 'Tractor not found.' });
    if (req.user.role !== 'admin' && String(tractor.owner) !== String(req.user._id)) {
      return res.status(403).json({ ok: false, error: 'Not authorized to delete this tractor.' });
    }
    await tractor.deleteOne();
    res.json({ ok: true, message: 'Tractor deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

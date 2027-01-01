const mongoose = require('mongoose');

const tractorSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tractorNumber: {
      type: String,
      required: [true, 'Tractor registration number is required.'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    brandModel: {
      type: String,
      required: [true, 'Tractor brand / model is required.'],
      trim: true,
    },
    horsepower: {
      type: Number,
      min: 10,
      max: 300,
      default: 45,
    },
    operatorName: {
      type: String,
      required: [true, 'Operator name is required.'],
      trim: true,
    },
    operatorPhone: {
      type: String,
      required: [true, 'Operator mobile number is required.'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['Available', 'Assigned', 'En Route', 'Working', 'Maintenance'],
      default: 'Available',
    },
    assignedFarmer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedField: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Field',
      default: null,
    },
    taskDescription: {
      type: String,
      trim: true,
      default: '',
    },
    trackingEnabled: {
      type: Boolean,
      default: false,
    },
    currentLocation: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      speedKmh: { type: Number, default: 0 },
      accuracyMeters: { type: Number, default: null },
      updatedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Tractor', tractorSchema);

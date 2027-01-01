const mongoose = require('mongoose');

const boundaryPointSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
  },
  { _id: false }
);

const fieldSchema = new mongoose.Schema(
  {
    farmer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    farmerName: {
      type: String,
      required: [true, 'Farmer name is required.'],
      trim: true,
      index: true,
    },
    fieldId: {
      type: String,
      required: [true, 'Field ID is required.'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    fieldName: {
      type: String,
      required: [true, 'Field name is required.'],
      trim: true,
    },
    village: {
      type: String,
      required: [true, 'Village name is required.'],
      trim: true,
      index: true,
    },
    district: {
      type: String,
      required: [true, 'District name is required.'],
      trim: true,
      index: true,
    },
    areaAcres: {
      type: Number,
      required: [true, 'Land area in acres is required.'],
      min: [0.01, 'Land area must be greater than 0.'],
    },
    calculatedAreaAcres: {
      type: Number,
      default: 0,
    },
    soilType: {
      type: String,
      required: true,
      enum: ['Alluvial', 'Black Cotton', 'Red Loamy', 'Clay', 'Sandy Loam', 'Laterite', 'Mixed'],
      default: 'Red Loamy',
    },
    cropType: {
      type: String,
      required: [true, 'Crop type is required.'],
      trim: true,
    },
    waterAvailability: {
      type: String,
      required: true,
      enum: ['Borewell', 'Canal Irrigation', 'Drip Irrigation', 'Rain-fed', 'River / Stream', 'Farm Pond', 'Mixed'],
      default: 'Borewell',
    },
    latitude: {
      type: Number,
      required: [true, 'GPS latitude is required.'],
      min: -90,
      max: 90,
    },
    longitude: {
      type: Number,
      required: [true, 'GPS longitude is required.'],
      min: -180,
      max: 180,
    },
    gpsAccuracyMeters: {
      type: Number,
      default: null,
    },
    // GeoJSON Point for geospatial queries in MongoDB
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
      },
    },
    // Ordered list of GPS boundary vertices ({ lat, lng })
    boundaryPoints: {
      type: [boundaryPointSchema],
      default: [],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    gpsUpdatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

fieldSchema.index({ location: '2dsphere' });

fieldSchema.pre('validate', function (next) {
  if (typeof this.latitude === 'number' && typeof this.longitude === 'number') {
    this.location = {
      type: 'Point',
      coordinates: [this.longitude, this.latitude],
    };
  }
  next();
});

module.exports = mongoose.model('Field', fieldSchema);

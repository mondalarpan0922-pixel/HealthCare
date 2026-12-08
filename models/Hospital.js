const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    specialization: { type: String, required: true, trim: true },
    qualification: { type: String, default: '', trim: true },
    experience: { type: Number, default: 0 },
    fee: { type: Number, required: true, min: 0 },
    visitingDays: [{ type: String }],
    startTime: { type: String, default: '10:00 AM' },
    endTime: { type: String, default: '01:00 PM' },
  },
  { _id: true, timestamps: true }
);

const ambulanceSchema = new mongoose.Schema(
  {
    vehicleNumber: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['Basic Ambulance', 'Advanced Life Support', 'ICU Ambulance', 'Patient Transport'],
      default: 'Basic Ambulance',
    },
    driverName: { type: String, default: '', trim: true },
    driverPhone: { type: String, default: '', trim: true },
    isEmergency: { type: Boolean, default: false },
    availability: {
      type: String,
      enum: ['Available', 'On Duty', 'Under Maintenance'],
      default: 'Available',
    },
  },
  { _id: true, timestamps: true }
);

const hospitalSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Hospital name is required'],
      trim: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    address: {
      type: String,
      required: [true, 'Hospital address is required'],
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      default: 'Kolkata',
    },
    district: {
      type: String,
      default: 'Kolkata',
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
      default: 'West Bengal',
    },
    pincode: {
      type: String,
      default: '',
      trim: true,
    },
    contactPhone: {
      type: String,
      default: '',
      trim: true,
    },
    registrationNo: {
      type: String,
      default: '',
      trim: true,
    },
    // GeoJSON Point for geospatial queries: [longitude, latitude]
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        default: [88.3639, 22.5726], // Default Kolkata coords
      },
    },
    // Facilities (array of keys: pharmacy, xray, ot, emergency, bloodBank, laboratory, mri, ctScan)
    facilities: [
      {
        type: String,
        trim: true,
      },
    ],
    // Bed inventory
    beds: {
      total: { type: Number, default: 50 },
      available: { type: Number, default: 20 },
      icu: { type: Number, default: 5 },
      emergency: { type: Number, default: 5 },
    },
    // Doctors roster
    doctors: [doctorSchema],
    // Ambulances fleet
    ambulances: [ambulanceSchema],
    // Blood bank details
    bloodBank: {
      available: { type: Boolean, default: false },
      stock: {
        type: Map,
        of: Number,
        default: {},
      },
    },
    isOpen24x7: {
      type: Boolean,
      default: true,
    },
    emergencySupport: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// 2dsphere index for location queries ($near, $geoNear)
hospitalSchema.index({ location: '2dsphere' });
hospitalSchema.index({ city: 1 });
hospitalSchema.index({ name: 'text', address: 'text' });

module.exports = mongoose.model('Hospital', hospitalSchema);

const Hospital = require('../models/Hospital');
const { isDbConnected } = require('../config/db');

// Built-in sample hospitals with real Kolkata coordinates for fallback & demo
const FALLBACK_DATA = [
  {
    _id: 'sample-1',
    name: 'City Care Multi-Speciality Hospital',
    address: '12/A Park Circus Connector, Kolkata',
    city: 'Kolkata',
    district: 'Kolkata',
    state: 'West Bengal',
    contactPhone: '+91 33 2289 1000',
    location: { type: 'Point', coordinates: [88.3697, 22.5412] },
    facilities: ['pharmacy', 'xray', 'ot', 'bloodBank', 'ambulance', 'emergency', 'laboratory'],
    beds: { total: 180, available: 45, icu: 15, emergency: 10 },
    emergencySupport: true,
    doctors: [
      { _id: 'd1', name: 'Dr. Rahul Sharma', specialization: 'General Physician', qualification: 'MBBS, MD', experience: 12, fee: 500, visitingDays: ['Mon', 'Wed', 'Fri'], startTime: '10:00 AM', endTime: '01:00 PM' },
      { _id: 'd2', name: 'Dr. Priya Das', specialization: 'Cardiologist', qualification: 'MBBS, DM', experience: 16, fee: 800, visitingDays: ['Tue', 'Thu', 'Sat'], startTime: '05:00 PM', endTime: '08:00 PM' }
    ],
    ambulances: [{ _id: 'a1', vehicleNumber: 'WB 01 AB 1234', type: 'Advanced Life Support', driverName: 'Ramesh', driverPhone: '9876543210', availability: 'Available' }],
    bloodBank: { available: true }
  },
  {
    _id: 'sample-2',
    name: 'Medicare Super Speciality Hospital',
    address: 'Block IB, Sector III, Salt Lake, Kolkata',
    city: 'Kolkata',
    district: 'North 24 Parganas',
    state: 'West Bengal',
    contactPhone: '+91 33 2335 5000',
    location: { type: 'Point', coordinates: [88.4125, 22.5804] },
    facilities: ['pharmacy', 'xray', 'ot', 'bloodBank', 'ambulance', 'emergency', 'laboratory', 'ctScan'],
    beds: { total: 250, available: 60, icu: 25, emergency: 12 },
    emergencySupport: true,
    doctors: [
      { _id: 'd3', name: 'Dr. Amit Roy', specialization: 'Neurologist', qualification: 'MBBS, MCh', experience: 14, fee: 1000, visitingDays: ['Mon', 'Thu'], startTime: '11:00 AM', endTime: '02:00 PM' },
      { _id: 'd4', name: 'Dr. Sneha Sen', specialization: 'Dermatologist', qualification: 'MBBS, MD', experience: 9, fee: 600, visitingDays: ['Tue', 'Fri'], startTime: '04:00 PM', endTime: '07:00 PM' }
    ],
    ambulances: [{ _id: 'a2', vehicleNumber: 'WB 02 EF 9012', type: 'Basic Ambulance', driverName: 'Bikash', driverPhone: '9876543212', availability: 'Available' }],
    bloodBank: { available: true }
  },
  {
    _id: 'sample-3',
    name: 'LifeLine Medical Center',
    address: '45 Grand Trunk Road, Howrah',
    city: 'Howrah',
    district: 'Howrah',
    state: 'West Bengal',
    contactPhone: '+91 33 2666 4321',
    location: { type: 'Point', coordinates: [88.3247, 22.5958] },
    facilities: ['pharmacy', 'laboratory', 'ambulance', 'emergency', 'xray'],
    beds: { total: 90, available: 30, icu: 8, emergency: 6 },
    emergencySupport: true,
    doctors: [
      { _id: 'd5', name: 'Dr. Arjun Ghosh', specialization: 'Orthopedic', qualification: 'MBBS, MS', experience: 11, fee: 700, visitingDays: ['Mon', 'Wed'], startTime: '09:00 AM', endTime: '12:00 PM' }
    ],
    ambulances: [{ _id: 'a3', vehicleNumber: 'WB 12 GH 3456', type: 'Patient Transport', driverName: 'Tapan', driverPhone: '9876543213', availability: 'Available' }],
    bloodBank: { available: false }
  }
];

// Helper to calculate haversine distance in KM if geoNear isn't used
function getDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of Earth in KM
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

// @desc    Get all hospitals with optional search query & filters
// @route   GET /api/hospitals
// @access  Public
exports.getAllHospitals = async (req, res) => {
  try {
    const { query, city, facility, specialty } = req.query;

    if (!isDbConnected()) {
      let filtered = FALLBACK_DATA;
      if (query) {
        const q = query.toLowerCase();
        filtered = filtered.filter(h => h.name.toLowerCase().includes(q) || h.address.toLowerCase().includes(q));
      }
      if (facility && facility !== 'all') {
        filtered = filtered.filter(h => h.facilities.includes(facility));
      }
      return res.status(200).json({ success: true, count: filtered.length, data: filtered, note: 'Database offline; using demo hospitals' });
    }
    const filter = {};

    if (query) {
      filter.$or = [
        { name: { $regex: query, $options: 'i' } },
        { address: { $regex: query, $options: 'i' } },
        { city: { $regex: query, $options: 'i' } },
        { 'doctors.specialization': { $regex: query, $options: 'i' } },
      ];
    }

    if (city) {
      filter.city = { $regex: city, $options: 'i' };
    }

    if (facility && facility !== 'all') {
      filter.facilities = facility;
    }

    if (specialty && specialty !== 'all') {
      filter['doctors.specialization'] = { $regex: specialty, $options: 'i' };
    }

    const hospitals = await Hospital.find(filter).populate('owner', 'name email phone');

    return res.status(200).json({
      success: true,
      count: hospitals.length,
      data: hospitals,
    });
  } catch (error) {
    console.error('Get All Hospitals Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching hospitals.',
    });
  }
};

// @desc    Find nearby hospitals sorted by distance using MongoDB Geospatial queries
// @route   GET /api/hospitals/nearby
// @access  Public
exports.getNearbyHospitals = async (req, res) => {
  try {
    const { lat, lng, radius = 50, facility, specialty, emergency } = req.query;

    if (!lat || !lng) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid latitude and longitude query parameters (lat, lng).',
      });
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);

    if (isNaN(latitude) || isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return res.status(400).json({
        success: false,
        message: 'Invalid latitude or longitude values.',
      });
    }

    const maxDistanceMeters = parseFloat(radius) * 1000; // Convert KM to meters

    if (!isDbConnected()) {
      let list = FALLBACK_DATA.map(h => {
        const hLng = h.location.coordinates[0];
        const hLat = h.location.coordinates[1];
        const dist = getDistanceKm(latitude, longitude, hLat, hLng);
        return { ...h, distanceKm: dist, distanceMeters: dist * 1000 };
      })
      .filter(h => h.distanceKm <= parseFloat(radius))
      .sort((a, b) => a.distanceKm - b.distanceKm);

      if (facility && facility !== 'all') {
        list = list.filter(h => h.facilities.includes(facility));
      }

      return res.status(200).json({
        success: true,
        userLocation: { latitude, longitude },
        radiusKm: parseFloat(radius),
        count: list.length,
        data: list,
        note: 'Calculated using real coordinates (database offline mode)'
      });
    }

    // Build match conditions for aggregation pipeline
    const matchConditions = {};
    if (facility && facility !== 'all') {
      matchConditions.facilities = facility;
    }
    if (emergency === 'true') {
      matchConditions.emergencySupport = true;
    }
    if (specialty && specialty !== 'all') {
      matchConditions['doctors.specialization'] = { $regex: specialty, $options: 'i' };
    }

    let hospitals = [];

    try {
      // Primary: MongoDB $geoNear aggregation
      const pipeline = [
        {
          $geoNear: {
            near: {
              type: 'Point',
              coordinates: [longitude, latitude], // GeoJSON order: [lng, lat]
            },
            distanceField: 'distanceMeters',
            maxDistance: maxDistanceMeters,
            spherical: true,
            query: matchConditions,
          },
        },
        { $sort: { distanceMeters: 1 } },
      ];

      hospitals = await Hospital.aggregate(pipeline);

      // Add distance in kilometers
      hospitals = hospitals.map((h) => ({
        ...h,
        distanceKm: Math.round((h.distanceMeters / 1000) * 10) / 10,
      }));
    } catch (geoError) {
      console.warn('Fallback to standard query with in-memory distance calculation:', geoError.message);
      // Fallback query if 2dsphere index is still building or on standalone mode
      const rawHospitals = await Hospital.find(matchConditions);
      hospitals = rawHospitals
        .map((h) => {
          const doc = h.toObject();
          const hLng = doc.location && doc.location.coordinates ? doc.location.coordinates[0] : 88.3639;
          const hLat = doc.location && doc.location.coordinates ? doc.location.coordinates[1] : 22.5726;
          const dist = getDistanceKm(latitude, longitude, hLat, hLng);
          return { ...doc, distanceKm: dist, distanceMeters: dist * 1000 };
        })
        .filter((h) => h.distanceKm <= parseFloat(radius))
        .sort((a, b) => a.distanceKm - b.distanceKm);
    }

    return res.status(200).json({
      success: true,
      userLocation: { latitude, longitude },
      radiusKm: parseFloat(radius),
      count: hospitals.length,
      data: hospitals,
    });
  } catch (error) {
    console.error('Nearby Hospitals Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error searching nearby hospitals.',
    });
  }
};

// @desc    Get single hospital by ID
// @route   GET /api/hospitals/:id
// @access  Public
exports.getHospitalById = async (req, res) => {
  try {
    const hospital = await Hospital.findById(req.params.id).populate('owner', 'name email phone');
    if (!hospital) {
      return res.status(404).json({
        success: false,
        message: 'Hospital not found.',
      });
    }
    return res.status(200).json({
      success: true,
      data: hospital,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching hospital.',
    });
  }
};

// @desc    Get the hospital owned by the logged-in owner
// @route   GET /api/hospitals/my/hospital
// @access  Private (Owner only)
exports.getMyHospital = async (req, res) => {
  try {
    let hospital = await Hospital.findOne({ owner: req.user._id });
    if (!hospital) {
      // Auto-create a starter hospital for this owner if none exists
      hospital = await Hospital.create({
        name: `${req.user.name}'s Medical Center`,
        owner: req.user._id,
        address: req.user.address || 'Central Road, Near City Center',
        city: req.user.city || 'Kolkata',
        state: 'West Bengal',
        contactPhone: req.user.phone,
        location: {
          type: 'Point',
          coordinates: [88.3639, 22.5726],
        },
        facilities: ['pharmacy', 'emergency', 'ambulance'],
        beds: { total: 40, available: 20, icu: 5, emergency: 4 },
      });
    }

    return res.status(200).json({
      success: true,
      data: hospital,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Error fetching owner hospital.',
    });
  }
};

// @desc    Update owner's hospital details (name, address, location coordinates)
// @route   PUT /api/hospitals/my/hospital
// @access  Private (Owner only)
exports.updateMyHospital = async (req, res) => {
  try {
    const hospital = await Hospital.findOne({ owner: req.user._id });
    if (!hospital) {
      return res.status(404).json({ success: false, message: 'Hospital not found for this owner.' });
    }

    const { name, address, city, state, pincode, contactPhone, latitude, longitude, emergencySupport } = req.body;

    if (name) hospital.name = name;
    if (address) hospital.address = address;
    if (city) hospital.city = city;
    if (state) hospital.state = state;
    if (pincode) hospital.pincode = pincode;
    if (contactPhone) hospital.contactPhone = contactPhone;
    if (emergencySupport !== undefined) hospital.emergencySupport = emergencySupport;

    if (latitude !== undefined && longitude !== undefined && !isNaN(latitude) && !isNaN(longitude)) {
      hospital.location = {
        type: 'Point',
        coordinates: [Number(longitude), Number(latitude)], // [lng, lat]
      };
    }

    await hospital.save();

    return res.status(200).json({
      success: true,
      message: 'Hospital profile updated successfully.',
      data: hospital,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add doctor to owner's hospital
// @route   POST /api/hospitals/my/doctors
// @access  Private (Owner only)
exports.addDoctor = async (req, res) => {
  try {
    const hospital = await Hospital.findOne({ owner: req.user._id });
    if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    const { name, specialization, qualification, experience, fee, visitingDays, startTime, endTime } = req.body;
    if (!name || !specialization || fee === undefined) {
      return res.status(400).json({ success: false, message: 'Doctor name, specialization, and consultation fee are required.' });
    }

    hospital.doctors.push({
      name,
      specialization,
      qualification: qualification || '',
      experience: Number(experience) || 0,
      fee: Number(fee),
      visitingDays: visitingDays || ['Mon', 'Wed', 'Fri'],
      startTime: startTime || '10:00 AM',
      endTime: endTime || '01:00 PM',
    });

    await hospital.save();

    return res.status(201).json({
      success: true,
      message: 'Doctor added successfully.',
      doctors: hospital.doctors,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete doctor from owner's hospital
// @route   DELETE /api/hospitals/my/doctors/:docId
// @access  Private (Owner only)
exports.deleteDoctor = async (req, res) => {
  try {
    const hospital = await Hospital.findOne({ owner: req.user._id });
    if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    hospital.doctors = hospital.doctors.filter((d) => d._id.toString() !== req.params.docId);
    await hospital.save();

    return res.status(200).json({
      success: true,
      message: 'Doctor removed successfully.',
      doctors: hospital.doctors,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update beds inventory in owner's hospital
// @route   PUT /api/hospitals/my/beds
// @access  Private (Owner only)
exports.updateBeds = async (req, res) => {
  try {
    const hospital = await Hospital.findOne({ owner: req.user._id });
    if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    const { total, available, icu, emergency } = req.body;
    hospital.beds = {
      total: Number(total) || 0,
      available: Number(available) || 0,
      icu: Number(icu) || 0,
      emergency: Number(emergency) || 0,
    };

    await hospital.save();

    return res.status(200).json({
      success: true,
      message: 'Bed numbers updated successfully.',
      beds: hospital.beds,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add ambulance to owner's hospital
// @route   POST /api/hospitals/my/ambulances
// @access  Private (Owner only)
exports.addAmbulance = async (req, res) => {
  try {
    const hospital = await Hospital.findOne({ owner: req.user._id });
    if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    const { vehicleNumber, type, driverName, driverPhone, isEmergency, availability } = req.body;
    if (!vehicleNumber) {
      return res.status(400).json({ success: false, message: 'Ambulance vehicle number is required.' });
    }

    hospital.ambulances.push({
      vehicleNumber,
      type: type || 'Basic Ambulance',
      driverName: driverName || '',
      driverPhone: driverPhone || '',
      isEmergency: isEmergency === true || isEmergency === 'Yes',
      availability: availability || 'Available',
    });

    await hospital.save();

    return res.status(201).json({
      success: true,
      message: 'Ambulance added successfully.',
      ambulances: hospital.ambulances,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete ambulance from owner's hospital
// @route   DELETE /api/hospitals/my/ambulances/:ambId
// @access  Private (Owner only)
exports.deleteAmbulance = async (req, res) => {
  try {
    const hospital = await Hospital.findOne({ owner: req.user._id });
    if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    hospital.ambulances = hospital.ambulances.filter((a) => a._id.toString() !== req.params.ambId);
    await hospital.save();

    return res.status(200).json({
      success: true,
      message: 'Ambulance removed.',
      ambulances: hospital.ambulances,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update facilities in owner's hospital
// @route   PUT /api/hospitals/my/facilities
// @access  Private (Owner only)
exports.updateFacilities = async (req, res) => {
  try {
    const hospital = await Hospital.findOne({ owner: req.user._id });
    if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    const { facilities } = req.body; // Array of strings: ['pharmacy', 'xray', etc.]
    if (Array.isArray(facilities)) {
      hospital.facilities = facilities;
      await hospital.save();
    }

    return res.status(200).json({
      success: true,
      message: 'Facilities updated successfully.',
      facilities: hospital.facilities,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Toggle blood bank availability
// @route   PUT /api/hospitals/my/blood-bank
// @access  Private (Owner only)
exports.toggleBloodBank = async (req, res) => {
  try {
    const hospital = await Hospital.findOne({ owner: req.user._id });
    if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    const { available } = req.body;
    hospital.bloodBank.available = Boolean(available);
    await hospital.save();

    return res.status(200).json({
      success: true,
      message: 'Blood bank status updated.',
      bloodBank: hospital.bloodBank,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

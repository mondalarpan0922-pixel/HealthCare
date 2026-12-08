require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Hospital = require('../models/Hospital');

const sampleHospitals = [
  {
    name: 'City Care Multi-Speciality Hospital',
    address: '12/A Park Circus Connector, Kolkata',
    city: 'Kolkata',
    district: 'Kolkata',
    state: 'West Bengal',
    pincode: '700017',
    contactPhone: '+91 33 2289 1000',
    location: {
      type: 'Point',
      coordinates: [88.3697, 22.5412], // Park Circus, Kolkata
    },
    facilities: ['pharmacy', 'xray', 'ot', 'bloodBank', 'ambulance', 'emergency', 'laboratory', 'mri'],
    beds: { total: 180, available: 45, icu: 15, emergency: 10 },
    emergencySupport: true,
    doctors: [
      {
        name: 'Dr. Rahul Sharma',
        specialization: 'General Physician',
        qualification: 'MBBS, MD',
        experience: 12,
        fee: 500,
        visitingDays: ['Mon', 'Wed', 'Fri'],
        startTime: '10:00 AM',
        endTime: '01:00 PM',
      },
      {
        name: 'Dr. Priya Das',
        specialization: 'Cardiologist',
        qualification: 'MBBS, DM (Cardio)',
        experience: 16,
        fee: 800,
        visitingDays: ['Tue', 'Thu', 'Sat'],
        startTime: '05:00 PM',
        endTime: '08:00 PM',
      },
    ],
    ambulances: [
      {
        vehicleNumber: 'WB 01 AB 1234',
        type: 'Advanced Life Support',
        driverName: 'Ramesh Mondal',
        driverPhone: '9876543210',
        isEmergency: true,
        availability: 'Available',
      },
      {
        vehicleNumber: 'WB 01 CD 5678',
        type: 'ICU Ambulance',
        driverName: 'Subir Ghosh',
        driverPhone: '9876543211',
        isEmergency: true,
        availability: 'Available',
      },
    ],
    bloodBank: { available: true },
  },
  {
    name: 'Medicare Super Speciality Hospital',
    address: 'Block IB, Sector III, Salt Lake, Kolkata',
    city: 'Kolkata',
    district: 'North 24 Parganas',
    state: 'West Bengal',
    pincode: '700106',
    contactPhone: '+91 33 2335 5000',
    location: {
      type: 'Point',
      coordinates: [88.4125, 22.5804], // Salt Lake Sector III
    },
    facilities: ['pharmacy', 'xray', 'ot', 'bloodBank', 'ambulance', 'emergency', 'laboratory', 'ctScan'],
    beds: { total: 250, available: 60, icu: 25, emergency: 12 },
    emergencySupport: true,
    doctors: [
      {
        name: 'Dr. Amit Roy',
        specialization: 'Neurologist',
        qualification: 'MBBS, MCh (Neuro)',
        experience: 14,
        fee: 1000,
        visitingDays: ['Mon', 'Thu'],
        startTime: '11:00 AM',
        endTime: '02:00 PM',
      },
      {
        name: 'Dr. Sneha Sen',
        specialization: 'Dermatologist',
        qualification: 'MBBS, MD (Derm)',
        experience: 9,
        fee: 600,
        visitingDays: ['Tue', 'Fri'],
        startTime: '04:00 PM',
        endTime: '07:00 PM',
      },
    ],
    ambulances: [
      {
        vehicleNumber: 'WB 02 EF 9012',
        type: 'Basic Ambulance',
        driverName: 'Bikash Das',
        driverPhone: '9876543212',
        isEmergency: false,
        availability: 'Available',
      },
    ],
    bloodBank: { available: true },
  },
  {
    name: 'LifeLine Medical Center',
    address: '45 Grand Trunk Road, Howrah',
    city: 'Howrah',
    district: 'Howrah',
    state: 'West Bengal',
    pincode: '711101',
    contactPhone: '+91 33 2666 4321',
    location: {
      type: 'Point',
      coordinates: [88.3247, 22.5958], // Howrah GT Road
    },
    facilities: ['pharmacy', 'laboratory', 'ambulance', 'emergency', 'xray'],
    beds: { total: 90, available: 30, icu: 8, emergency: 6 },
    emergencySupport: true,
    doctors: [
      {
        name: 'Dr. Arjun Ghosh',
        specialization: 'Orthopedic',
        qualification: 'MBBS, MS (Ortho)',
        experience: 11,
        fee: 700,
        visitingDays: ['Mon', 'Wed'],
        startTime: '09:00 AM',
        endTime: '12:00 PM',
      },
    ],
    ambulances: [
      {
        vehicleNumber: 'WB 12 GH 3456',
        type: 'Patient Transport',
        driverName: 'Tapan Paul',
        driverPhone: '9876543213',
        isEmergency: false,
        availability: 'Available',
      },
    ],
    bloodBank: { available: false },
  },
  {
    name: 'Apollo Gleneagles & Heart Institute',
    address: '58 Canal Circular Road, Kadapara, Phoolbagan, Kolkata',
    city: 'Kolkata',
    district: 'Kolkata',
    state: 'West Bengal',
    pincode: '700054',
    contactPhone: '+91 33 2320 3040',
    location: {
      type: 'Point',
      coordinates: [88.3982, 22.5693], // Phoolbagan / EM Bypass
    },
    facilities: ['pharmacy', 'xray', 'ot', 'bloodBank', 'ambulance', 'emergency', 'laboratory', 'mri', 'ctScan'],
    beds: { total: 400, available: 95, icu: 40, emergency: 20 },
    emergencySupport: true,
    doctors: [
      {
        name: 'Dr. Debabrata Mukherjee',
        specialization: 'Cardiologist',
        qualification: 'MD, DM, FACC',
        experience: 22,
        fee: 1200,
        visitingDays: ['Mon', 'Tue', 'Thu', 'Fri'],
        startTime: '02:00 PM',
        endTime: '06:00 PM',
      },
    ],
    ambulances: [
      {
        vehicleNumber: 'WB 06 IJ 7890',
        type: 'Advanced Life Support',
        driverName: 'Somenath Roy',
        driverPhone: '9876543214',
        isEmergency: true,
        availability: 'Available',
      },
    ],
    bloodBank: { available: true },
  },
];

async function seedDatabase() {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/healthcare';
    console.log(`Connecting to MongoDB at: ${uri}`);
    await mongoose.connect(uri);
    console.log('✅ Connected to MongoDB.');

    // 1. Create Demo Hospital Owner
    let owner = await User.findOne({ email: 'owner@healthcare.com' });
    if (!owner) {
      owner = await User.create({
        name: 'Dr. Sanjay Mukherjee',
        email: 'owner@healthcare.com',
        phone: '9830098300',
        password: 'password123',
        role: 'owner',
        city: 'Kolkata',
        address: 'Park Circus Connector, Kolkata',
        location: { type: 'Point', coordinates: [88.3697, 22.5412] },
      });
      console.log('✅ Created Demo Owner: owner@healthcare.com / password123');
    }

    // 2. Create Demo Patient
    let patient = await User.findOne({ email: 'patient@healthcare.com' });
    if (!patient) {
      patient = await User.create({
        name: 'Rohan Sharma',
        email: 'patient@healthcare.com',
        phone: '9830198301',
        password: 'password123',
        role: 'patient',
        city: 'Kolkata',
        address: 'Salt Lake City, Sector 1',
        location: { type: 'Point', coordinates: [88.4056, 22.5855] },
      });
      console.log('✅ Created Demo Patient: patient@healthcare.com / password123');
    }

    // 3. Clear existing hospitals & seed fresh ones
    await Hospital.deleteMany({});
    console.log('Cleared existing hospital records.');

    for (let hData of sampleHospitals) {
      hData.owner = owner._id;
      await Hospital.create(hData);
    }

    console.log(`✅ Seeded ${sampleHospitals.length} hospitals with GeoJSON Point coordinates & doctors successfully!`);
    await mongoose.disconnect();
    console.log('Database connection closed.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seeding failed:', err.message);
    process.exit(1);
  }
}

seedDatabase();

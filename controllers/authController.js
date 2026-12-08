const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Hospital = require('../models/Hospital');
const { isDbConnected } = require('../config/db');

const LOCAL_USERS_FILE = path.join(__dirname, '..', 'data', 'localUsers.json');

function getLocalUsers() {
  try {
    if (fs.existsSync(LOCAL_USERS_FILE)) {
      return JSON.parse(fs.readFileSync(LOCAL_USERS_FILE, 'utf8'));
    }
  } catch (e) {}
  return [];
}

function saveLocalUsers(users) {
  try {
    fs.writeFileSync(LOCAL_USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
  } catch (e) {}
}

// Helper to sign JWT
const signToken = (id, role) => {
  const secret = process.env.JWT_SECRET || 'healthcare_jwt_secret_secure_key_2026_dev';
  return jwt.sign({ id, role }, secret, { expiresIn: '7d' });
};

// @desc    Register a new user (Patient or Hospital Owner)
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      role = 'patient',
      dob,
      gender,
      city,
      address,
      latitude,
      longitude,
      hospitalData,
    } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide full name, email, phone number, and password.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const cleanEmail = email.toLowerCase().trim();

    // Set coordinates if provided
    let coords = [88.3639, 22.5726]; // Default Kolkata
    if (longitude !== undefined && latitude !== undefined && !isNaN(longitude) && !isNaN(latitude)) {
      coords = [Number(longitude), Number(latitude)];
    }

    // PATH A: If MongoDB is connected, save directly to MongoDB Atlas / local MongoDB
    if (isDbConnected()) {
      const existingUser = await User.findOne({ email: cleanEmail });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'An account with this email address already exists. Please log in.',
        });
      }

      const user = await User.create({
        name,
        email: cleanEmail,
        phone,
        password,
        role: role === 'owner' ? 'owner' : 'patient',
        dob,
        gender,
        city: city || (hospitalData && hospitalData.city) || 'Kolkata',
        address,
        location: {
          type: 'Point',
          coordinates: coords,
        },
      });

      let hospital = null;
      if (user.role === 'owner' && hospitalData) {
        let hospCoords = coords;
        if (hospitalData.longitude && hospitalData.latitude) {
          hospCoords = [Number(hospitalData.longitude), Number(hospitalData.latitude)];
        }

        hospital = await Hospital.create({
          name: hospitalData.hospitalName || `${user.name}'s Hospital`,
          owner: user._id,
          address: hospitalData.hospitalAddress || address || 'Main Road',
          city: hospitalData.city || city || 'Kolkata',
          state: hospitalData.state || 'West Bengal',
          pincode: hospitalData.pincode || '',
          contactPhone: hospitalData.contactPhone || phone,
          registrationNo: hospitalData.registrationNo || '',
          location: {
            type: 'Point',
            coordinates: hospCoords,
          },
          emergencySupport: true,
          facilities: ['pharmacy', 'emergency', 'ambulance'],
          beds: { total: 50, available: 25, icu: 5, emergency: 5 },
        });
      }

      const token = signToken(user._id, user.role);

      return res.status(201).json({
        success: true,
        message: 'Account registered successfully in MongoDB!',
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          city: user.city,
          coordinates: user.location.coordinates,
        },
        hospital: hospital
          ? {
              id: hospital._id,
              name: hospital.name,
              address: hospital.address,
              city: hospital.city,
            }
          : null,
      });
    }

    // PATH B: Offline / Fallback Local Storage Mode (works immediately without MongoDB blocking)
    const localUsers = getLocalUsers();
    if (localUsers.find((u) => u.email === cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email address already exists. Please log in.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = 'USR-' + Date.now();
    const newUser = {
      _id: userId,
      id: userId,
      name,
      email: cleanEmail,
      phone,
      password: hashedPassword,
      role: role === 'owner' ? 'owner' : 'patient',
      dob,
      gender,
      city: city || 'Kolkata',
      address: address || '',
      location: { type: 'Point', coordinates: coords },
      createdAt: new Date().toISOString(),
    };

    localUsers.push(newUser);
    saveLocalUsers(localUsers);

    const token = signToken(userId, newUser.role);

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully! Welcome to HealthCare.',
      token,
      user: {
        id: userId,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.role,
        city: newUser.city,
        coordinates: coords,
      },
      hospital: null,
      note: 'Saved locally. Add your MongoDB Atlas URI in .env to sync with cloud MongoDB.',
    });
  } catch (error) {
    console.error('Registration Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during registration.',
    });
  }
};

// @desc    Log in user & get token
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.',
      });
    }

    const cleanEmail = email.toLowerCase().trim();

    // PATH A: MongoDB Connected
    if (isDbConnected()) {
      const user = await User.findOne({ email: cleanEmail });
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'No account found with this email. Please check or register.',
        });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: 'Incorrect password. Please try again.',
        });
      }

      let hospital = null;
      if (user.role === 'owner') {
        hospital = await Hospital.findOne({ owner: user._id });
      }

      const token = signToken(user._id, user.role);

      return res.status(200).json({
        success: true,
        message: 'Login successful!',
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          city: user.city,
          dob: user.dob,
          gender: user.gender,
          coordinates: user.location ? user.location.coordinates : [88.3639, 22.5726],
        },
        hospital,
      });
    }

    // PATH B: Offline / Local Users
    const localUsers = getLocalUsers();
    const user = localUsers.find((u) => u.email === cleanEmail);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'No account found with this email. Please register first.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect password. Please try again.',
      });
    }

    const token = signToken(user._id || user.id, user.role);

    return res.status(200).json({
      success: true,
      message: 'Login successful!',
      token,
      user: {
        id: user._id || user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        city: user.city,
        dob: user.dob,
        gender: user.gender,
        coordinates: (user.location && user.location.coordinates) || [88.3639, 22.5726],
      },
      hospital: null,
    });
  } catch (error) {
    console.error('Login Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during login.',
    });
  }
};

// @desc    Get current logged in user profile
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: req.user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching user profile.',
    });
  }
};

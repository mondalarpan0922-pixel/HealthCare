const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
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

const protect = async (req, res, next) => {
  let token;
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized. Please log in first.',
    });
  }

  try {
    const secret = process.env.JWT_SECRET || 'healthcare_jwt_secret_secure_key_2026_dev';
    const decoded = jwt.verify(token, secret);
    let user = null;

    if (isDbConnected()) {
      user = await User.findById(decoded.id).select('-password');
    } else {
      const localUsers = getLocalUsers();
      user = localUsers.find((u) => String(u._id || u.id) === String(decoded.id));
      if (user) {
        user = { ...user };
        delete user.password;
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired session token. Please log in again.',
    });
  }
};

const authorizeRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Access restricted to [${roles.join(', ')}] role.`,
      });
    }
    next();
  };
};

module.exports = { protect, authorizeRole };

require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const { connectDB } = require('./config/db');

// Route files
const authRoutes = require('./routes/authRoutes');
const hospitalRoutes = require('./routes/hospitalRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Connect to MongoDB when running directly (serverless handler awaits connectDB per cold start)
if (require.main === module) {
  connectDB();
}

// Global Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Health Check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    message: 'Health Care API & Server running',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/hospitals', hospitalRoutes);
app.use('/api/appointments', appointmentRoutes);

// Serve Frontend Static Files
const frontendPath = path.join(__dirname, 'frontend');
app.use(express.static(frontendPath));

// SPA Catch-all: Send index.html for all frontend routes
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Application Error:', err);
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// Start Server only when run directly (not when imported by Netlify Functions)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Health Care server running at http://localhost:${PORT}`);
    console.log(`🌐 Frontend accessible at: http://localhost:${PORT}`);
    console.log(`📡 API Endpoints available at: http://localhost:${PORT}/api/`);
  });
}

module.exports = app;

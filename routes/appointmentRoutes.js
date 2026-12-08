const express = require('express');
const router = express.Router();
const {
  createAppointment,
  getMyPatientAppointments,
  getHospitalAppointments,
  updateAppointmentStatus,
} = require('../controllers/appointmentController');
const { protect, authorizeRole } = require('../middleware/auth');

router.use(protect);

// Patient routes
router.post('/', authorizeRole('patient'), createAppointment);
router.get('/my', authorizeRole('patient'), getMyPatientAppointments);

// Owner routes
router.get('/hospital', authorizeRole('owner'), getHospitalAppointments);

// Shared update route (Patient or Owner)
router.put('/:id/status', updateAppointmentStatus);

module.exports = router;

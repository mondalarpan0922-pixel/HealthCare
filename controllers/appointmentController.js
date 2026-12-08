const fs = require('fs');
const path = require('path');
const Appointment = require('../models/Appointment');
const Hospital = require('../models/Hospital');
const { isDbConnected } = require('../config/db');

const LOCAL_APPTS_FILE = path.join(__dirname, '..', 'data', 'localAppointments.json');

function getLocalAppts() {
  try {
    if (fs.existsSync(LOCAL_APPTS_FILE)) {
      return JSON.parse(fs.readFileSync(LOCAL_APPTS_FILE, 'utf8'));
    }
  } catch (e) {}
  return [];
}

function saveLocalAppts(appts) {
  try {
    fs.writeFileSync(LOCAL_APPTS_FILE, JSON.stringify(appts, null, 2), 'utf8');
  } catch (e) {}
}

// @desc    Book a new doctor appointment
// @route   POST /api/appointments
// @access  Private (Patient)
exports.createAppointment = async (req, res) => {
  try {
    const {
      hospitalId,
      doctorId,
      doctorName,
      doctorSpecialization,
      consultationFee,
      appointmentDate,
      timeSlot,
      patientName,
      patientPhone,
      reason,
    } = req.body;

    if (!doctorName || !appointmentDate || !timeSlot || !patientName || !patientPhone) {
      return res.status(400).json({
        success: false,
        message: 'Please provide doctor name, date, time slot, patient name, and phone number.',
      });
    }

    if (isDbConnected()) {
      const hospital = await Hospital.findById(hospitalId);
      const hName = hospital ? hospital.name : 'HealthCare Medical Center';

      const appointment = await Appointment.create({
        patient: req.user._id,
        hospital: hospital ? hospital._id : hospitalId,
        hospitalName: hName,
        doctorId: doctorId || '',
        doctorName,
        doctorSpecialization: doctorSpecialization || '',
        consultationFee: Number(consultationFee) || 500,
        appointmentDate,
        timeSlot,
        patientName,
        patientPhone,
        reason: reason || '',
        status: 'confirmed',
      });

      return res.status(201).json({
        success: true,
        message: 'Appointment booked successfully in MongoDB!',
        data: appointment,
      });
    }

    // Offline / Local Appointments mode
    const localAppts = getLocalAppts();
    const newAppt = {
      _id: 'APT-' + Date.now(),
      patient: req.user._id || req.user.id,
      hospital: hospitalId || 'sample-1',
      hospitalName: req.body.hospitalName || 'City Care Multi-Speciality Hospital',
      doctorId: doctorId || '',
      doctorName,
      doctorSpecialization: doctorSpecialization || '',
      consultationFee: Number(consultationFee) || 500,
      appointmentDate,
      timeSlot,
      patientName,
      patientPhone,
      reason: reason || '',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };

    localAppts.unshift(newAppt);
    saveLocalAppts(localAppts);

    return res.status(201).json({
      success: true,
      message: 'Appointment booked successfully!',
      data: newAppt,
    });
  } catch (error) {
    console.error('Create Appointment Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error booking appointment.',
    });
  }
};

// @desc    Get appointments for the logged-in patient
// @route   GET /api/appointments/my
// @access  Private (Patient)
exports.getMyPatientAppointments = async (req, res) => {
  try {
    if (isDbConnected()) {
      const appointments = await Appointment.find({ patient: req.user._id })
        .populate('hospital', 'name address contactPhone city')
        .sort({ createdAt: -1 });

      return res.status(200).json({
        success: true,
        count: appointments.length,
        data: appointments,
      });
    }

    const localAppts = getLocalAppts();
    const userId = String(req.user._id || req.user.id);
    const userAppts = localAppts.filter((a) => String(a.patient) === userId);

    return res.status(200).json({
      success: true,
      count: userAppts.length,
      data: userAppts,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Error fetching appointments.',
    });
  }
};

// @desc    Get appointments for owner's hospital
// @route   GET /api/appointments/hospital
// @access  Private (Owner)
exports.getHospitalAppointments = async (req, res) => {
  try {
    if (isDbConnected()) {
      const hospital = await Hospital.findOne({ owner: req.user._id });
      if (!hospital) {
        return res.status(404).json({ success: false, message: 'Hospital not found.' });
      }

      const appointments = await Appointment.find({ hospital: hospital._id })
        .populate('patient', 'name email phone')
        .sort({ createdAt: -1 });

      return res.status(200).json({
        success: true,
        count: appointments.length,
        data: appointments,
      });
    }

    return res.status(200).json({
      success: true,
      count: 0,
      data: [],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Error fetching hospital appointments.',
    });
  }
};

// @desc    Update appointment status (Cancel, Complete, etc.)
// @route   PUT /api/appointments/:id/status
// @access  Private
exports.updateAppointmentStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid appointment status.' });
    }

    if (isDbConnected()) {
      const appointment = await Appointment.findById(req.params.id);
      if (!appointment) {
        return res.status(404).json({ success: false, message: 'Appointment not found.' });
      }

      appointment.status = status;
      await appointment.save();

      return res.status(200).json({
        success: true,
        message: `Appointment marked as ${status}.`,
        data: appointment,
      });
    }

    const localAppts = getLocalAppts();
    const appt = localAppts.find((a) => String(a._id) === String(req.params.id));
    if (!appt) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    appt.status = status;
    saveLocalAppts(localAppts);

    return res.status(200).json({
      success: true,
      message: `Appointment marked as ${status}.`,
      data: appt,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Error updating appointment status.',
    });
  }
};

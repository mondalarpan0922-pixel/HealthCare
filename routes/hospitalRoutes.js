const express = require('express');
const router = express.Router();
const {
  getAllHospitals,
  getNearbyHospitals,
  getHospitalById,
  getMyHospital,
  updateMyHospital,
  addDoctor,
  deleteDoctor,
  updateBeds,
  addAmbulance,
  deleteAmbulance,
  updateFacilities,
  toggleBloodBank,
} = require('../controllers/hospitalController');
const { protect, authorizeRole } = require('../middleware/auth');

// Public routes
router.get('/nearby', getNearbyHospitals);
router.get('/', getAllHospitals);
router.get('/:id', getHospitalById);

// Owner-only routes
router.use(protect);
router.use(authorizeRole('owner'));

router.get('/my/hospital', getMyHospital);
router.put('/my/hospital', updateMyHospital);
router.post('/my/doctors', addDoctor);
router.delete('/my/doctors/:docId', deleteDoctor);
router.put('/my/beds', updateBeds);
router.post('/my/ambulances', addAmbulance);
router.delete('/my/ambulances/:ambId', deleteAmbulance);
router.put('/my/facilities', updateFacilities);
router.put('/my/blood-bank', toggleBloodBank);

module.exports = router;

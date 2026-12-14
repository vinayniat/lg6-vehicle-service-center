const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  validateObjectIdParam,
  validateVehiclePayload
} = require('../middleware/validateRequest');
const {
  createVehicle,
  getVehicles,
  getVehicleById,
  updateVehicle,
  deleteVehicle
} = require('../controllers/vehicleController');

// Every /api/vehicles route requires a valid Bearer JWT (401 otherwise)
router.use(protect);

router.post('/', validateVehiclePayload, createVehicle);
router.get('/', getVehicles);
router.get('/:id', validateObjectIdParam('id'), getVehicleById);
router.put('/:id', validateObjectIdParam('id'), updateVehicle);
router.delete('/:id', validateObjectIdParam('id'), authorizeRoles('admin'), deleteVehicle);

module.exports = router;

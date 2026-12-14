// Role 4 (Myadaboina Prasanna Kumar - 252U1R9103): Vehicle CRUD Controller
const Vehicle = require('../models/Vehicle');

// @desc    Register a new customer vehicle
// @route   POST /api/vehicles
// @access  Private
const createVehicle = async (req, res, next) => {
  try {
    const { registrationNumber, make, model, year, ownerName, ownerPhone } = req.body;
    const vehicle = await Vehicle.create({
      registrationNumber,
      make,
      model,
      year,
      ownerName,
      ownerPhone
    });
    return res.status(201).json({ success: true, data: vehicle });
  } catch (error) {
    return next(error);
  }
};

// @desc    Retrieve all registered vehicles (supports ?search= and ?make=)
// @route   GET /api/vehicles
// @access  Private
const getVehicles = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.make) {
      filter.make = new RegExp(req.query.make, 'i');
    }
    if (req.query.search) {
      const regex = new RegExp(req.query.search, 'i');
      filter.$or = [
        { registrationNumber: regex },
        { make: regex },
        { model: regex },
        { ownerName: regex }
      ];
    }

    const vehicles = await Vehicle.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: vehicles.length,
      data: vehicles
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Retrieve a single vehicle by ID
// @route   GET /api/vehicles/:id
// @access  Private
const getVehicleById = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Vehicle not found' });
    }
    return res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    return next(error);
  }
};

// @desc    Update vehicle or owner details
// @route   PUT /api/vehicles/:id
// @access  Private
const updateVehicle = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Vehicle not found' });
    }
    return res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    return next(error);
  }
};

// @desc    Delete a vehicle record
// @route   DELETE /api/vehicles/:id
// @access  Private (Admin only)
const deleteVehicle = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findByIdAndDelete(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Vehicle not found' });
    }
    return res.status(200).json({
      success: true,
      message: 'Vehicle deleted successfully'
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createVehicle,
  getVehicles,
  getVehicleById,
  updateVehicle,
  deleteVehicle
};

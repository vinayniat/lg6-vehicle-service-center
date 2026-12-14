// Role 5 (MK Yogesh - 252U1R9085): Request Validation & Data Rule Middleware
const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const { STATUS_PIPELINE } = require('../models/Job');

const validateObjectIdParam = (paramName = 'id') => (req, res, next) => {
  const id = req.params[paramName];
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      error: `Invalid ${paramName} format`
    });
  }
  return next();
};

const validateRegister = (req, res, next) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({
      success: false,
      error: 'Validation Error: name, email, and password are required'
    });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({
      success: false,
      error: 'Validation Error: password must be at least 6 characters'
    });
  }
  if (role && !['admin', 'advisor', 'mechanic'].includes(role)) {
    return res.status(400).json({
      success: false,
      error: 'Validation Error: role must be admin, advisor, or mechanic'
    });
  }
  return next();
};

const validateLogin = (req, res, next) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({
      success: false,
      error: 'Validation Error: email and password are required'
    });
  }
  return next();
};

const validateVehiclePayload = (req, res, next) => {
  const { registrationNumber, make, model, ownerName, ownerPhone } = req.body;
  if (!registrationNumber || !make || !model || !ownerName || !ownerPhone) {
    return res.status(400).json({
      success: false,
      error: 'Validation Error: registrationNumber, make, model, ownerName, and ownerPhone are required'
    });
  }
  return next();
};

// Data Rule: A job needs a valid vehicle
const validateJobCreation = async (req, res, next) => {
  try {
    const { vehicleId, description, cost, mechanicId } = req.body;

    if (!vehicleId || !description) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error: vehicleId and description are required'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(vehicleId)) {
      return res.status(400).json({
        success: false,
        error: 'Data Rule: Invalid vehicleId format'
      });
    }

    if (mechanicId && !mongoose.Types.ObjectId.isValid(mechanicId)) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error: Invalid mechanicId format'
      });
    }

    if (cost !== undefined && (typeof cost !== 'number' || cost < 0)) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error: cost must be a non-negative number'
      });
    }

    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({
        success: false,
        error: 'Data Rule: Valid vehicle required'
      });
    }

    req.vehicle = vehicle;
    return next();
  } catch (error) {
    return next(error);
  }
};

const validateStatusUpdate = (req, res, next) => {
  const { status } = req.body;
  if (!status || !STATUS_PIPELINE.includes(status)) {
    return res.status(400).json({
      success: false,
      error: `Validation Error: status must be one of [${STATUS_PIPELINE.join(', ')}]`
    });
  }
  return next();
};

module.exports = {
  validateObjectIdParam,
  validateRegister,
  validateLogin,
  validateVehiclePayload,
  validateJobCreation,
  validateStatusUpdate
};

// Role 4 (Myadaboina Prasanna Kumar - 252U1R9103): Service Job Schema
const mongoose = require('mongoose');

const STATUS_PIPELINE = ['pending', 'in_progress', 'completed', 'closed'];

const jobSchema = new mongoose.Schema(
  {
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: [true, 'Data Rule: Valid vehicleId is required']
    },
    mechanicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Assigned mechanicId is required']
    },
    description: {
      type: String,
      required: [true, 'Service description is required'],
      trim: true
    },
    status: {
      type: String,
      enum: STATUS_PIPELINE,
      default: 'pending'
    },
    cost: {
      type: Number,
      default: 0,
      min: [0, 'Cost cannot be negative']
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Job', jobSchema);
module.exports.STATUS_PIPELINE = STATUS_PIPELINE;

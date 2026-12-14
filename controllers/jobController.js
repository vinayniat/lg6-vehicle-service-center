// Role 4 (Myadaboina Prasanna Kumar - 252U1R9103): Service Job CRUD & Limit Rule
const mongoose = require('mongoose');
const Job = require('../models/Job');
const Vehicle = require('../models/Vehicle');
const User = require('../models/User');

const STATUS_PIPELINE = Job.STATUS_PIPELINE || ['pending', 'in_progress', 'completed', 'closed'];

// @desc    Create a service job linked to a valid vehicle (Data Rule)
// @route   POST /api/jobs
// @access  Private
const createJob = async (req, res, next) => {
  try {
    const { vehicleId, description, mechanicId, cost } = req.body;

    // Data Rule defense-in-depth check
    const vehicle = req.vehicle || (await Vehicle.findById(vehicleId));
    if (!vehicle) {
      return res.status(404).json({
        success: false,
        error: 'Data Rule: Valid vehicle required'
      });
    }

    const assignedMechanicId =
      req.user.role === 'admin' && mechanicId ? mechanicId : req.user.id;

    const job = await Job.create({
      vehicleId,
      mechanicId: assignedMechanicId,
      description,
      cost: cost || 0,
      status: 'pending'
    });

    return res.status(201).json({ success: true, data: job });
  } catch (error) {
    return next(error);
  }
};

// @desc    List all service jobs with vehicle and mechanic info
// @route   GET /api/jobs
// @access  Private
const getJobs = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.mechanicId) filter.mechanicId = req.query.mechanicId;
    if (req.user.role === 'mechanic') filter.mechanicId = req.user.id;

    const jobs = await Job.find(filter)
      .populate('vehicleId', 'registrationNumber make model ownerName')
      .populate('mechanicId', 'name email role')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: jobs.length,
      data: jobs
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Retrieve a single service job by ID
// @route   GET /api/jobs/:id
// @access  Private
const getJobById = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id)
      .populate('vehicleId', 'registrationNumber make model ownerName ownerPhone')
      .populate('mechanicId', 'name email role');

    if (!job) {
      return res.status(404).json({ success: false, error: 'Service job not found' });
    }
    return res.status(200).json({ success: true, data: job });
  } catch (error) {
    return next(error);
  }
};

// @desc    Update job details (description/cost) - blocked if closed
// @route   PUT /api/jobs/:id
// @access  Private (Owner Mechanic or Admin)
const updateJob = async (req, res, next) => {
  try {
    const job = req.job; // Attached by checkJobOwnership

    if (job.status === 'closed') {
      return res.status(400).json({
        success: false,
        error: 'Limit Rule: Closed jobs are locked'
      });
    }

    const { description, cost, mechanicId } = req.body;
    if (description !== undefined) job.description = description;
    if (cost !== undefined) job.cost = cost;
    if (req.user.role === 'admin' && mechanicId) {
      if (!mongoose.Types.ObjectId.isValid(mechanicId)) {
        return res.status(400).json({
          success: false,
          error: 'Validation Error: Invalid mechanicId format'
        });
      }
      job.mechanicId = mechanicId;
    }

    await job.save();
    return res.status(200).json({ success: true, data: job });
  } catch (error) {
    return next(error);
  }
};

// @desc    Advance job status forward (Limit Rule: forward-only, closed locked)
// @route   PATCH /api/jobs/:id/status
// @access  Private (Owner Mechanic or Admin via Access Rule)
const updateJobStatus = async (req, res, next) => {
  try {
    const { status: newStatus } = req.body;
    const job = req.job; // Verified and attached by checkJobOwnership

    if (job.status === 'closed') {
      return res.status(400).json({
        success: false,
        error: 'Limit Rule: Closed jobs are locked'
      });
    }

    const currentIndex = STATUS_PIPELINE.indexOf(job.status);
    const newIndex = STATUS_PIPELINE.indexOf(newStatus);

    if (newIndex === -1 || newIndex <= currentIndex) {
      return res.status(400).json({
        success: false,
        error: `Limit Rule: Status must move forward (${job.status} -> ${newStatus} rejected)`
      });
    }

    job.status = newStatus;
    await job.save();

    return res.status(200).json({ success: true, data: job });
  } catch (error) {
    return next(error);
  }
};

// @desc    Delete an unclosed service job
// @route   DELETE /api/jobs/:id
// @access  Private (Admin only, Limit Rule: cannot delete closed job)
const deleteJob = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, error: 'Service job not found' });
    }

    if (job.status === 'closed') {
      return res.status(400).json({
        success: false,
        error: 'Limit Rule: Closed jobs are locked and cannot be deleted'
      });
    }

    await job.deleteOne();
    return res.status(200).json({
      success: true,
      message: 'Service job deleted successfully'
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get summary of all mechanics, availability, and job counts
// @route   GET /api/jobs/mechanics-summary
// @access  Private (Admin only)
const getMechanicsSummary = async (req, res, next) => {
  try {
    const [mechanics, jobCounts] = await Promise.all([
      User.find({ role: 'mechanic' }).select('name email role').sort({ name: 1 }).lean(),
      Job.aggregate([
        {
          $group: {
            _id: '$mechanicId',
            activeJobs: {
              $sum: {
                $cond: [{ $in: ['$status', ['pending', 'in_progress']] }, 1, 0]
              }
            },
            completedJobs: {
              $sum: {
                $cond: [{ $in: ['$status', ['completed', 'closed']] }, 1, 0]
              }
            },
            totalJobs: { $sum: 1 }
          }
        }
      ])
    ]);

    const countsByMechanic = new Map(
      jobCounts.map((entry) => [String(entry._id), entry])
    );

    const data = mechanics.map((mechanic) => {
      const stats = countsByMechanic.get(String(mechanic._id));
      const activeJobs = stats ? stats.activeJobs : 0;
      const completedJobs = stats ? stats.completedJobs : 0;
      const totalJobs = stats ? stats.totalJobs : 0;

      return {
        _id: mechanic._id,
        name: mechanic.name,
        email: mechanic.email,
        role: mechanic.role,
        activeJobs,
        completedJobs,
        totalJobs,
        availability: activeJobs === 0 ? 'Available' : 'Busy'
      };
    });

    return res.status(200).json({
      success: true,
      count: data.length,
      data
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createJob,
  getJobs,
  getMechanicsSummary,
  getJobById,
  updateJob,
  updateJobStatus,
  deleteJob
};

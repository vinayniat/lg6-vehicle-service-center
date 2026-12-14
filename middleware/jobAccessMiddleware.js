// Role 3 (Mandipalli Vinay Eshwar Reddy - 252U1R9094): Access Rule Middleware
const Job = require('../models/Job');

// Access Rule: A mechanic updates only their own jobs (admin override allowed)
const checkJobOwnership = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Service job not found'
      });
    }

    if (req.user.role !== 'admin' && job.mechanicId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: A mechanic can only update their own assigned jobs'
      });
    }

    // Cache fetched job on req to avoid a duplicate DB query in downstream controller
    req.job = job;
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = { checkJobOwnership };

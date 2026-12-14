// Wired with Auth Middleware & Access Rule (Mandipalli Vinay Eshwar Reddy - 252U1R9094)
const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { checkJobOwnership } = require('../middleware/jobAccessMiddleware');
const {
  validateObjectIdParam,
  validateJobCreation,
  validateStatusUpdate
} = require('../middleware/validateRequest');
const {
  createJob,
  getJobs,
  getMechanicsSummary,
  getJobById,
  updateJob,
  updateJobStatus,
  deleteJob
} = require('../controllers/jobController');

// Every /api/jobs route requires a valid Bearer JWT (401 otherwise)
router.use(protect);

router.post('/', validateJobCreation, createJob);
router.get('/', getJobs);
router.get('/mechanics-summary', authorizeRoles('admin'), getMechanicsSummary);
router.get('/:id', validateObjectIdParam('id'), getJobById);
router.put('/:id', validateObjectIdParam('id'), checkJobOwnership, updateJob);
router.patch(
  '/:id/status',
  validateObjectIdParam('id'),
  validateStatusUpdate,
  checkJobOwnership,
  updateJobStatus
);
router.delete('/:id', validateObjectIdParam('id'), authorizeRoles('admin'), deleteJob);

module.exports = router;

const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  getAllUsers,
  updateUserRole
} = require('../controllers/authController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  validateRegister,
  validateLogin,
  validateObjectIdParam
} = require('../middleware/validateRequest');

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.get('/me', protect, getMe);
router.get('/users', protect, authorizeRoles('admin'), getAllUsers);
router.patch(
  '/users/:id/role',
  protect,
  authorizeRoles('admin'),
  validateObjectIdParam('id'),
  updateUserRole
);

module.exports = router;

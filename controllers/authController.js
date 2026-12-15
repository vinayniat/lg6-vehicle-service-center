// Role 1 (Register) & Role 2 (Login + JWT)
const User = require('../models/User');
const Job = require('../models/Job');
const generateToken = require('../utils/generateToken');

// @desc    Register a new workshop staff member
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'User with this email already exists'
      });
    }

    const adminExists = await User.exists({ role: 'admin' });
    if (adminExists && role && role !== 'mechanic') {
      return res.status(403).json({
        success: false,
        error: 'Only an admin can assign admin or advisor roles'
      });
    }

    const assignedRole = adminExists ? 'mechanic' : role || 'mechanic';

    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: assignedRole
    });

    const token = generateToken(user._id, user.role);

    return res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Authenticate user and return JWT Bearer token
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    const token = generateToken(user._id, user.role);

    return res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get currently authenticated user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    return res.status(200).json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return next(error);
  }
};

const ALLOWED_ROLES = ['mechanic', 'advisor', 'admin'];

const getMainAdmin = () => User.findOne({ role: 'admin' }).sort({ createdAt: 1 });

// @desc    List all workshop staff users
// @route   GET /api/auth/users
// @access  Private (Admin only)
const getAllUsers = async (req, res, next) => {
  try {
    const [users, mainAdmin] = await Promise.all([
      User.find().select('_id name email role createdAt').sort({ createdAt: -1 }).lean(),
      getMainAdmin()
    ]);

    const data = users.map((u) => ({
      ...u,
      isMainAdmin: mainAdmin ? u._id.toString() === mainAdmin._id.toString() : false
    }));

    return res.status(200).json({
      success: true,
      count: data.length,
      data
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Update a staff user's role
// @route   PATCH /api/auth/users/:id/role
// @access  Private (Admin only)
const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!role || !ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        error: `Validation Error: role must be one of [${ALLOWED_ROLES.join(', ')}]`
      });
    }

    const [targetUser, mainAdmin] = await Promise.all([
      User.findById(req.params.id),
      getMainAdmin()
    ]);

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    if (mainAdmin && targetUser._id.toString() === mainAdmin._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Main admin role cannot be changed'
      });
    }

    if (
      targetUser.role === 'admin' &&
      (!mainAdmin || req.user.id !== mainAdmin._id.toString())
    ) {
      return res.status(403).json({
        success: false,
        error: 'Only the main admin can change another admin role'
      });
    }

    targetUser.role = role;
    await targetUser.save();

    return res.status(200).json({
      success: true,
      data: {
        _id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        role: targetUser.role
      }
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Remove a workshop staff account
// @route   DELETE /api/auth/users/:id
// @access  Private (Admin only)
const deleteUser = async (req, res, next) => {
  try {
    const [targetUser, mainAdmin] = await Promise.all([
      User.findById(req.params.id),
      getMainAdmin()
    ]);

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    if (mainAdmin && targetUser._id.toString() === mainAdmin._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Main admin account cannot be removed'
      });
    }

    if (targetUser._id.toString() === req.user.id) {
      return res.status(400).json({
        success: false,
        error: 'You cannot remove your own account'
      });
    }

    if (
      targetUser.role === 'admin' &&
      (!mainAdmin || req.user.id !== mainAdmin._id.toString())
    ) {
      return res.status(403).json({
        success: false,
        error: 'Only the main admin can remove another admin'
      });
    }

    const hasActiveJobs = await Job.exists({
      mechanicId: targetUser._id,
      status: { $in: ['pending', 'in_progress'] }
    });

    if (hasActiveJobs) {
      return res.status(400).json({
        success: false,
        error: 'Reassign or close active jobs for this mechanic before removing'
      });
    }

    await targetUser.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Staff member removed successfully'
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { register, login, getMe, getAllUsers, updateUserRole, deleteUser };

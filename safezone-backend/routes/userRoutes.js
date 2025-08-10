// routes/userRoutes.js
const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../authMiddleware');
const User = require('../models/User');

// @desc    Get all users
// @route   GET /api/users/all
// @access  Private (admins only)
router.get('/all', protect, restrictTo('admin'), async (req, res) => {
  try {
    const users = await User.find({}).select('-password');
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Update a user's role
// @route   POST /api/users/update-role
// @access  Private (admins only)
router.post('/update-role', protect, restrictTo('admin'), async (req, res) => {
  const { userId, role } = req.body;
  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!['user', 'volunteer', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role provided' });
    }

    user.role = role;
    await user.save();

    res.json({ message: 'User role updated successfully', user });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

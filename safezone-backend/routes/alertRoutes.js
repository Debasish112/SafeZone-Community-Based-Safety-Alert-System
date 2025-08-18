const express = require('express');
const router = express.Router();
const Alert = require('../models/Alert');
const User = require('../models/User');
const { protect, restrictTo } = require('../authMiddleware');

/**
 * @desc    Create a new SOS alert
 * @route   POST /api/alerts/create
 * @access  Private (All authenticated users)
 */
router.post('/create', protect, async (req, res) => {
    // ... (This route has no changes)
    const { message, latitude, longitude } = req.body;

  try {
    const alert = await Alert.create({
      user: req.user.id,
      message: message || `SOS from ${req.user.username}`,
      location: {
        type: 'Point',
        coordinates: [longitude, latitude],
      },
    });

    const io = req.app.get('socketio');
    const userSocketMap = req.app.get('userSocketMap');

    const nearbyVolunteers = await User.find({
      role: 'volunteer',
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [longitude, latitude] },
          $maxDistance: 10000,
        },
      },
    });

    const allAdmins = await User.find({ role: 'admin' });
    const recipients = [...new Map([...nearbyVolunteers, ...allAdmins].map(item => [item.id, item])).values()];

    recipients.forEach(recipient => {
      if (userSocketMap.has(recipient._id.toString())) {
        const socketId = userSocketMap.get(recipient._id.toString());
        io.to(socketId).emit('receiveAlert', alert);
      }
    });

    res.status(201).json(alert);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});


/**
 * @desc    Get active alerts based on user role and location
 * @route   GET /api/alerts/all
 * @access  Private (Volunteers and Admins only)
 */
router.get('/all', protect, restrictTo('volunteer', 'admin'), async (req, res) => {
  try {
    const user = req.user;

    // Admins get all active alerts
    if (user.role === 'admin') {
      const allAlerts = await Alert.find({ status: 'active' })
        .populate('user', 'username email')
        .sort({ createdAt: -1 });
      return res.json(allAlerts);
    }

    // --- THIS IS THE FIX ---
    // Determine which location to use for the query.
    let queryLocation;
    const { lat, lng } = req.query;

    // 1. If lat & lng are provided in the query (for volunteer3), use them.
    if (lat && lng) {
        queryLocation = {
            coordinates: [parseFloat(lng), parseFloat(lat)]
        };
    } 
    // 2. Otherwise, fall back to the user's location stored in the database.
    else if (user.location && user.location.coordinates) {
        queryLocation = {
            coordinates: user.location.coordinates
        };
    } 
    // 3. If no location is available anywhere, return no alerts.
    else {
        return res.json([]);
    }

    const nearbyAlerts = await Alert.find({
      status: 'active',
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: queryLocation.coordinates },
          $maxDistance: 10000, // 10km
        },
      },
    }).populate('user', 'username email').sort({ createdAt: -1 });

    res.json(nearbyAlerts);

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

/**
 * @desc    Resolve an alert
 * @route   POST /api/alerts/resolve/:id
 * @access  Private (Volunteers and Admins only)
 */
router.post('/resolve/:id', protect, restrictTo('volunteer', 'admin'), async (req, res) => {
    // ... (This route has no changes)
  try {
    const alert = await Alert.findById(req.params.id);

    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }
    if (alert.status === 'resolved') {
      return res.status(400).json({ message: 'Alert has already been resolved' });
    }

    alert.status = 'resolved';
    alert.resolvedBy = req.user.id;
    alert.resolvedAt = new Date();
    await alert.save();

    const io = req.app.get('socketio');
    io.emit('alertResolved', { alertId: alert._id, resolvedBy: req.user.username });

    res.json(alert);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
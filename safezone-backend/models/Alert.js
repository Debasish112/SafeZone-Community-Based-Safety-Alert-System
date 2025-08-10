const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  // The user who created the alert
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  // Geospatial data for the alert's location
  location: {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
    },
    coordinates: {
      type: [Number], // Stored as [longitude, latitude]
      required: true,
    },
  },
  status: {
    type: String,
    enum: ['active', 'resolved'],
    default: 'active',
  },
  // The user who resolved the alert
  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  resolvedAt: {
    type: Date,
  },
});

// Create a 2dsphere index to enable geospatial queries
alertSchema.index({ location: '2dsphere' });

const Alert = mongoose.model('Alert', alertSchema);
module.exports = Alert;

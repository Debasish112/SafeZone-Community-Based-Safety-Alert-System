const mongoose = require('mongoose');

const hazardReportSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  description: { type: String, required: true },
  location: {
    type: { type: String, enum: ['Point'], required: true },
    coordinates: { type: [Number], required: true }, // [longitude, latitude]
  },
  createdAt: { type: Date, default: Date.now },
});

hazardReportSchema.index({ location: '2dsphere' });

// The line that was causing the error has been removed from this file.

const HazardReport = mongoose.model('HazardReport', hazardReportSchema);
module.exports = HazardReport;
const mongoose = require('mongoose');

const activeHazardSchema = new mongoose.Schema({
  hazardType: { type: String, required: true, default: 'General' },
  hazardColor: { type: String, default: 'gray' },
  location: {
    type: { type: String, enum: ['Point'], required: true },
    coordinates: { type: [Number], required: true },
  },
  intensity: { type: Number, required: true },
  status: { type: String, enum: ['active', 'polling_resolution', 'resolved'], default: 'active' },
  guideline: {
    en: { type: String, default: 'Please exercise caution in this area.' },
    hi: { type: String, default: 'कृपया इस क्षेत्र में सावधानी बरतें।' }
  },
  createdAt: { type: Date, default: Date.now },
  predictedResolutionAt: { type: Date },
  resolutionPolls: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    response: { type: String, enum: ['yes', 'no', 'unknown'] }
  }],
});

activeHazardSchema.index({ location: '2dsphere' });

const ActiveHazard = mongoose.model('ActiveHazard', activeHazardSchema);
module.exports = ActiveHazard;
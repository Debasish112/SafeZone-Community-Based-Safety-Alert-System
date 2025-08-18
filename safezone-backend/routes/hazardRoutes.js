const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../authMiddleware');
const HazardReport = require('../models/HazardReport');
const ActiveHazard = require('../models/ActiveHazard');
const User = require('../models/User');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { scheduleHazardPolling, cancelPolling } = require('../hazardScheduler');

// --- AI MODEL SETUP ---
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// --- CONSTANTS ---
const HAZARD_VISIBILITY_RADIUS_METERS = 20000;
const HAZARD_THRESHOLD = 2;
const TIME_WINDOW_MINUTES = 30;
const AREA_RADIUS_METERS = 500;

// --- analyzeHazard function ---
async function analyzeHazard(reports, latitude, longitude) {
    const descriptions = reports.map(r => r.description).join('\n---\n');
    
    const prompt = `
    You are a location-aware hazard assistant for India. Your primary goal is to provide geographically relevant safety information.

    A hazard has been reported in India at latitude ${latitude} and longitude ${longitude}.

    Analyze the following user reports:
    """
    ${descriptions}
    """

    Your tasks are:
    1.  Classify the hazard into ONE category: 'Fire', 'Electrical', 'Flood', 'Structural Damage', 'Gas Leak', 'Traffic Accident', 'General'.
    2.  Based on the context, create a new, concise safety guideline in English that is specific and relevant to the location in India. You MUST use relevant local emergency numbers (like 112 for general emergencies, 101 for fire). You MUST NOT mention "911".
    3.  Translate that same guideline into Hindi.
    4.  Suggest a single, simple CSS color name that best represents this specific hazard.
    5.  Estimate the time in minutes it might take for this hazard to be resolved. Return this as a number.
    6.  Return ONLY a raw JSON object in the specified format.

    {
      "hazardType": "CATEGORY",
      "hazardColor": "SUGGESTED_COLOR_NAME",
      "guidelineEN": "Your dynamically generated, location-specific English guideline here.",
      "guidelineHI": "Your dynamically generated, location-specific Hindi guideline here.",
      "predictedResolutionMinutes": ESTIMATED_MINUTES
    }
  `;

    const maxRetries = 3;
    let delay = 1000;

    for (let i = 0; i < maxRetries; i++) {
        try {
            const result = await model.generateContent(prompt);
            const rawText = result.response.text();
            const cleanText = rawText.replace(/```json|```/g, '').trim();
            console.log("AI raw text after cleanup:", cleanText);

            let parsedResult = {};
            try {
                parsedResult = JSON.parse(cleanText);
            } catch (err) {
                console.error("AI did not return valid JSON, using fallback:", cleanText);
            }

            //const resolutionMinutes = 1; 
            let resolutionMinutes = parseInt(parsedResult.predictedResolutionMinutes, 10);

            if (isNaN(resolutionMinutes)) {
            resolutionMinutes = 30;
            }

            // enforce minimum of 11 minutes
            resolutionMinutes = Math.max(resolutionMinutes, 11);
            
            const predictedResolutionAt = new Date(Date.now() + resolutionMinutes * 60 * 1000);

            return {
                hazardType: parsedResult.hazardType || 'General',
                hazardColor: parsedResult.hazardColor || 'gray',
                guideline: { en: parsedResult.guidelineEN, hi: parsedResult.guidelineHI },
                predictedResolutionAt: predictedResolutionAt,
            };
        } catch (error) {
            console.error("AI Error:", error);
        }
    }

    return {
        hazardType: 'General',
        hazardColor: 'gray',
        guideline: { en: 'A hazard has been reported. Please contact 112.', hi: 'एक खतरे की सूचना मिली है। कृपया 112 डायल करें।' },
        predictedResolutionAt: new Date(Date.now() + 1 * 60 * 1000),
    };
}

// @desc Report a new hazard
// @desc Report a new hazard
router.post('/report', protect, async (req, res) => {
  const { description, latitude, longitude } = req.body;
  const userId = req.user.id;

  if (!description || !latitude || !longitude) {
    return res.status(400).json({ message: 'Missing required fields.' });
  }

  const thirtyMinutesAgo = new Date(Date.now() - TIME_WINDOW_MINUTES * 60 * 1000);

  // 🚫 Check if this user already reported within 30 min and 500m
  const duplicateReport = await HazardReport.findOne({
    user: userId,
    createdAt: { $gte: thirtyMinutesAgo },
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [longitude, latitude] },
        $maxDistance: AREA_RADIUS_METERS, // 500m
      },
    },
  });

  if (duplicateReport) {
    return res.status(409).json({ message: 'Duplicate hazard report detected. You already reported this hazard recently.' });
  }

  // ✅ Otherwise create new report
  const newReport = await HazardReport.create({
    user: userId,
    description,
    location: { type: 'Point', coordinates: [longitude, latitude] },
  });

  // find nearby reports for aggregation
  const locationQuery = {
    $near: {
      $geometry: { type: 'Point', coordinates: [longitude, latitude] },
      $maxDistance: AREA_RADIUS_METERS,
    },
  };

  const nearbyReports = await HazardReport.find({
    createdAt: { $gte: thirtyMinutesAgo },
    location: locationQuery,
  });

  const existingHazard = await ActiveHazard.findOne({
    status: { $in: ['active', 'polling_resolution'] },
    location: locationQuery
  });

  if (nearbyReports.length >= HAZARD_THRESHOLD && !existingHazard) {
    const analysisResult = await analyzeHazard(nearbyReports, latitude, longitude);

    const { hazardType, hazardColor, guideline, predictedResolutionAt } = analysisResult;

    const newActiveHazard = await ActiveHazard.create({
      hazardType,
      hazardColor,
      guideline,
      predictedResolutionAt,
      location: { type: 'Point', coordinates: [longitude, latitude] },
      intensity: nearbyReports.length,
    });

    const io = req.app.get('socketio');
    const userSocketMap = req.app.get('userSocketMap');

    const nearbyUsers = await User.find({
      location: {
        $geoWithin: {
          $centerSphere: [[longitude, latitude], HAZARD_VISIBILITY_RADIUS_METERS / 6378100]
        }
      }
    });

    nearbyUsers.forEach(user => {
      if (userSocketMap.has(user._id.toString())) {
        const socketId = userSocketMap.get(user._id.toString());
        io.to(socketId).emit('newHazard', newActiveHazard);
      }
    });

    scheduleHazardPolling(newActiveHazard, req.app);
  }

  res.status(201).json({ message: 'Hazard reported successfully.' });
});


// @desc Get active hazards
router.get('/active', protect, async (req, res) => {
    const user = req.user;
    const { lat, lng } = req.query;

    let queryCoordinates;
    if (lat && lng) queryCoordinates = [parseFloat(lng), parseFloat(lat)];
    else if (user.location?.coordinates) queryCoordinates = user.location.coordinates;
    else return res.json([]);

    try {
        const nearbyHazards = await ActiveHazard.find({
            status: { $in: ['active', 'polling_resolution'] },
            location: {
                $near: {
                    $geometry: { type: 'Point', coordinates: queryCoordinates },
                    $maxDistance: HAZARD_VISIBILITY_RADIUS_METERS
                }
            }
        });
        res.json(nearbyHazards);
    } catch (error) {
        console.error("Error fetching active hazards:", error);
        res.status(500).json({ message: "Server error fetching hazards." });
    }
});

// @desc Confirm hazard resolution
router.post('/confirm-resolution', protect, async (req, res) => {
  const { hazardId, response } = req.body;
  const hazard = await ActiveHazard.findById(hazardId);

  if (!hazard || hazard.status !== 'polling_resolution') {
    return res.status(404).json({ message: 'Hazard not found or not in polling state.' });
  }

  const norm = (s) => (s || '').toString().trim().toLowerCase();
  hazard.resolutionPolls.push({ user: req.user.id, response: norm(response) });
  await hazard.save();

  return res.status(200).json({ message: 'Vote recorded' });
});

// @desc Admin resolve hazard
router.post('/resolve/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const hazard = await ActiveHazard.findById(req.params.id);
    if (!hazard) return res.status(404).json({ message: 'Hazard not found' });
    if (hazard.status === 'resolved') return res.status(400).json({ message: 'Hazard already resolved' });

    hazard.status = 'resolved';
    await hazard.save();

    const io = req.app.get('socketio');
    io.emit('hazardResolved', { hazardId: hazard._id });

    // ✅ Cancel polling with the new function
    cancelPolling(hazard._id);
    return res.json({ message: 'Hazard resolved successfully' });
  } catch (err) {
    console.error('Error resolving hazard:', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

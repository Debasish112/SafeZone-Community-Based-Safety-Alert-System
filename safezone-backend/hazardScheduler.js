const ActiveHazard = require('./models/ActiveHazard');
const User = require('./models/User');

let activeTimers = new Map(); // hazardId -> timeout

async function scheduleHazardPolling(hazard, app) {
  const now = new Date();
  const timeUntilPoll = hazard.predictedResolutionAt.getTime() - now.getTime();

  if (timeUntilPoll <= 0) return; // Already passed

  const timer = setTimeout(async () => {
    console.log(`🔔 Starting polling for hazard: ${hazard._id}`);

    hazard.status = 'polling_resolution';
    hazard.resolutionPolls = []; // reset polls each time
    await hazard.save();

    const [lng, lat] = hazard.location.coordinates;
    const io = app.get('socketio');
    const userSocketMap = app.get('userSocketMap');

    const nearbyUsers = await User.find({
      location: {
        $geoWithin: {
          $centerSphere: [[lng, lat], 1000 / 6378100], // 1 km radius
        }
      }
    });

    // Poll duration (1 min)
    const pollDuration = 10*60 * 1000;
    const pollEndAt = new Date(Date.now() + pollDuration);

    const payload = {
      hazardId: hazard._id,
      hazardType: hazard.hazardType,
      guideline: hazard.guideline,
      pollEndAt,
    };

    // Notify nearby users
    nearbyUsers.forEach(user => {
      const socketId = userSocketMap.get(user._id.toString());
      if (socketId) {
        io.to(socketId).emit('hazardPolling', payload);
      }
    });

    // --- End poll after duration ---
    setTimeout(async () => {
      const updated = await ActiveHazard.findById(hazard._id);
      if (!updated || updated.status !== 'polling_resolution') return;

      const yesVotes = updated.resolutionPolls.filter(v => v.response === 'yes').length;
      const noVotes = updated.resolutionPolls.filter(v => v.response === 'no').length;

      console.log(`Poll ended for hazard ${updated._id} | YES: ${yesVotes}, NO: ${noVotes}`);

      if (yesVotes > noVotes) {
        updated.status = 'resolved';
        await updated.save();

        io.emit('hazardResolved', { hazardId: updated._id });
        cancelPolling(updated._id); // stop future polls
      } else {
        if (noVotes > yesVotes) {
          updated.intensity = (updated.intensity || 1) + 1;
        }

        // re-schedule next poll
        updated.status = 'active';
        updated.resolutionPolls = [];
        const duration = updated.predictedResolutionAt.getTime() - updated.createdAt.getTime();
        updated.predictedResolutionAt = new Date(Date.now() + duration);
        await updated.save();

        scheduleHazardPolling(updated, app);
      }
    }, pollDuration);

  }, timeUntilPoll);

  activeTimers.set(hazard._id.toString(), timer);
}

function cancelPolling(hazardId) {
  const timer = activeTimers.get(hazardId.toString());
  if (timer) {
    clearTimeout(timer);
    activeTimers.delete(hazardId.toString());
  }
}

module.exports = {
  scheduleHazardPolling,
  cancelPolling,
};

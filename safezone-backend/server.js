const express = require('express');
const http = require('http');
const socketio = require('socket.io');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');
const User = require('./models/User');
const ActiveHazard = require('./models/ActiveHazard');
const { scheduleHazardPolling } = require('./hazardScheduler');

dotenv.config();
connectDB();

const app = express();
app.use(cors());


const server = http.createServer(app);
const io = socketio(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.json());

app.set('socketio', io);
const userSocketMap = new Map();
app.set('userSocketMap', userSocketMap);

// --- API Routes ---
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/alerts', require('./routes/alertRoutes'));
app.use('/api/hazards', require('./routes/hazardRoutes'));

// --- Socket.IO Connection Handling ---
io.on('connection', (socket) => {
  console.log(`New client connected: ${socket.id}`);

  socket.on('registerUser', (userId) => {
    userSocketMap.set(userId, socket.id);
    console.log(`User registered: ${userId} -> Socket: ${socket.id}`);
  });

  socket.on('updateLocation', async ({ userId, latitude, longitude }) => {
    if (!userId || !latitude || !longitude) return;
    try {
      await User.findByIdAndUpdate(userId, {
        location: {
          type: 'Point',
          coordinates: [longitude, latitude],
        },
      });
    } catch (error) {
      console.error('Error updating location:', error);
    }
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
    for (const [userId, socketId] of userSocketMap.entries()) {
      if (socketId === socket.id) {
        userSocketMap.delete(userId);
        console.log(`User unregistered: ${userId}`);
        break;
      }
    }
  });
});

// --- BACKGROUND JOBS ---
// Reschedule hazards on server startup
(async () => {
  const activeHazards = await ActiveHazard.find({ status: { $in: ['active', 'polling_resolution'] } });
  activeHazards.forEach(hazard => scheduleHazardPolling(hazard, app));
})();

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));

import React, { useState, useEffect, createContext, useContext, useCallback, useRef } from 'react';
import io from 'socket.io-client';
import 'leaflet/dist/leaflet.css';
import AuthPanel from './components/AuthPanel';
import AdminPanel from './components/AdminPanel';
import AlertList from './components/AlertList';
import MapComponent from './components/MapComponent';
import MapController from './components/MapController';
import { MapContainer, TileLayer } from 'react-leaflet';

export const AppContext = createContext();
export const useAppContext = () => useContext(AppContext);

const socket = io('http://localhost:5000');

const App = () => {
  const [user, setUser] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [authForm, setAuthForm] = useState({ username: '', email: '', password: '' });
  const [isLogin, setIsLogin] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [allUsers, setAllUsers] = useState([]);
  const socketRef = useRef(false);

  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation([latitude, longitude]);
        },
        (error) => console.error('Error getting location:', error),
        { enableHighAccuracy: true }
      );
    } else {
      console.error('Geolocation is not supported by this browser.');
    }
  };

  const fetchAllUsers = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (user && user.role === 'admin' && token) {
      try {
        const response = await fetch('http://localhost:5000/api/users/all', {
          headers: { 'Authorization': `Bearer ${token}` },
        });
        if (response.ok) {
          setAllUsers(await response.json());
        }
      } catch (err) {
        console.error('Error fetching users:', err);
      }
    }
  }, [user]);

  // This effect runs only once on initial load to check for a token.
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const decodedToken = JSON.parse(atob(token.split('.')[1]));
        setUser({
          id: decodedToken.id,
          username: decodedToken.username,
          email: decodedToken.email,
          role: decodedToken.role,
        });
      } catch (err) {
        handleLogout();
      }
    }
  }, []);

  // This single effect now handles all location logic based on the user.
  useEffect(() => {
    // Check if the current user is our specific test volunteer
    if (user && user.username === 'volunteer3') {
      // For volunteer3, hardcode the location to Kanpur for testing.
      const kanpurLocation = [26.4499, 80.3319];
      setUserLocation(kanpurLocation);
    } else {
      // For all other users (or if no one is logged in), get the real browser location.
      getUserLocation();
    }
  }, [user]); // This hook runs whenever the user state changes (login/logout).

  useEffect(() => {
    if (user) {
      if (!socketRef.current) {
        socket.emit('registerUser', user.id);
        socketRef.current = true;
      }
      if (user.role === 'admin') {
        fetchAllUsers();
      }
      if (user.role === 'volunteer' || user.role === 'admin') {
        const fetchAlerts = async () => {
          const token = localStorage.getItem('token');
          if (token) {
            try {
              const response = await fetch('http://localhost:5000/api/alerts/all', {
                headers: { 'Authorization': `Bearer ${token}` },
              });
              if (response.ok) {
                setAlerts(await response.json());
              }
            } catch (err) {
              console.error('Error fetching alerts:', err);
            }
          }
        };
        fetchAlerts();
      }
    }
  }, [user, fetchAllUsers]);

  useEffect(() => {
    const locationInterval = setInterval(() => {
      // We check if the logged-in user is our test volunteer.
      const isTestVolunteer = user && user.username === 'volunteer3';

      // Only send location updates if it's NOT the test volunteer.
      if (user && userLocation && !isTestVolunteer) {
        socket.emit('updateLocation', {
          userId: user.id,
          latitude: userLocation[0],
          longitude: userLocation[1],
        });
      }
    }, 10000);

    socket.on('receiveAlert', (newAlert) => {
      setAlerts((prevAlerts) => [newAlert, ...prevAlerts]);
    });

    socket.on('alertResolved', ({ alertId }) => {
      setAlerts((prevAlerts) => prevAlerts.filter(alert => alert._id !== alertId));
    });

    return () => {
      clearInterval(locationInterval);
      socket.off('receiveAlert');
      socket.off('alertResolved');
    };
  }, [user, userLocation]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setError('');
    const url = `http://localhost:5000/api/auth/${isLogin ? 'login' : 'register'}`;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm),
      });
      const data = await response.json();
      if (response.ok) {
        localStorage.setItem('token', data.token);
        const decodedToken = JSON.parse(atob(data.token.split('.')[1]));
        setUser({
          id: decodedToken.id,
          username: decodedToken.username,
          email: decodedToken.email,
          role: decodedToken.role,
        });
        setAuthForm({ username: '', email: '', password: '' });
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('An unexpected error occurred.');
    }
  };

  const handleSOS = async () => {
    if (!userLocation) {
      setError('Cannot get your location. Please enable location services.');
      return;
    }
    const token = localStorage.getItem('token');
    try {
      const response = await fetch('http://localhost:5000/api/alerts/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: message || `SOS from ${user.username}`,
          latitude: userLocation[0],
          longitude: userLocation[1],
        }),
      });
      if (response.ok) {
        setMessage('');
        setError('SOS alert sent successfully!');
      } else {
        setError((await response.json()).message || 'Failed to send SOS.');
      }
    } catch (err) {
      setError('Failed to send SOS. Server error.');
    }
  };

  const resolveAlert = async (alertId) => {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`http://localhost:5000/api/alerts/resolve/${alertId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (!response.ok) {
        setError((await response.json()).message || 'Failed to resolve alert.');
      }
    } catch (err) {
      setError('Server error while resolving alert.');
    }
  };

  const updateRole = async (userId, newRole) => {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch('http://localhost:5000/api/users/update-role', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ userId, role: newRole }),
      });
      if (response.ok) {
        fetchAllUsers();
      } else {
        setError((await response.json()).message || 'Failed to update role.');
      }
    } catch (err) {
      setError('Server error while updating role.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setAlerts([]);
    setAllUsers([]);
    setError('');
    socketRef.current = false;
    window.location.reload();
  };

  const contextValue = {
    user, alerts, userLocation, allUsers, error, isLogin, authForm, message,
    resolveAlert, updateRole, handleLogout, setMessage, setIsLogin, setAuthForm, handleAuth, handleSOS, fetchAllUsers,
  };

  return (
    <AppContext.Provider value={contextValue}>
      <div className="min-h-screen bg-gray-100 flex flex-col font-sans">
        <header className="bg-white shadow-md p-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-red-600">SafeZone</h1>
          {user && (
            <div className="flex items-center space-x-4">
              <span className="text-gray-700 text-right">
                Welcome, <span className="font-semibold">{user.username}</span>!
                <br />
                <span className="text-xs">Role: <span className="font-semibold capitalize">{user.role}</span></span>
              </span>
              <button onClick={handleLogout} className="px-4 py-2 bg-red-500 text-white rounded-lg shadow-md hover:bg-red-600">
                Logout
              </button>
            </div>
          )}
        </header>
        <div className="flex flex-col md:flex-row flex-1 p-4 gap-4">
          <div className="md:w-1/3 bg-white p-6 rounded-lg shadow-lg flex flex-col space-y-6">
            {!user ? (
              <AuthPanel />
            ) : (
              <>
                {user.role === 'admin' && <AdminPanel />}
                <div className="flex flex-col space-y-4">
                  <h2 className="text-xl font-bold text-gray-800">SOS Alert</h2>
                  <textarea
                    placeholder="Optional message..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full p-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-red-500 h-24"
                  ></textarea>
                  <button
                    onClick={handleSOS}
                    className="w-full p-4 bg-red-600 text-white font-bold text-lg rounded-lg shadow-xl hover:bg-red-700 transition-transform hover:scale-105"
                    disabled={!userLocation}
                  >
                    {userLocation ? 'TRIGGER SOS' : 'GETTING LOCATION...'}
                  </button>
                </div>
              </>
            )}
            {error && <div className="p-3 text-sm text-center text-white bg-red-500 rounded-lg">{error}</div>}
            {user && (user.role === 'volunteer' || user.role === 'admin') && <AlertList />}
          </div>
          <div className="md:w-2/3 bg-white rounded-lg shadow-lg overflow-hidden">
            <MapContainer center={userLocation || [26.4499, 80.3319]} zoom={12} className="h-full w-full">
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <MapController />
              <MapComponent />
            </MapContainer>
          </div>
        </div>
      </div>
    </AppContext.Provider>
  );
};

export default App;

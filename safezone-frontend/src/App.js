import React, { useState, useEffect, createContext, useContext, useCallback, useRef } from 'react';
import io from 'socket.io-client';
import 'leaflet/dist/leaflet.css';
import AuthPanel from './components/AuthPanel';
import AdminPanel from './components/AdminPanel';
import AlertList from './components/AlertList';
import MapComponent from './components/MapComponent';
import MapController from './components/MapController';
import { MapContainer, TileLayer } from 'react-leaflet';
import ReportHazardForm from './components/ReportHazardForm';
import HazardConfirmationModal from './components/HazardConfirmationModal';

export const AppContext = createContext();
export const useAppContext = () => useContext(AppContext);

const socket = io('http://localhost:5000');

const App = () => {
    const [user, setUser] = useState(null);
    const [alerts, setAlerts] = useState([]);
    const [activeHazards, setActiveHazards] = useState([]);
    const [allUsers, setAllUsers] = useState([]);
    const [authForm, setAuthForm] = useState({ username: '', email: '', password: '' });
    const [isLogin, setIsLogin] = useState(true);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [realUserLocation, setRealUserLocation] = useState(null);
    const userLocation = user?.username === 'volunteer3' ? [26.4499, 80.3319] : realUserLocation;
    const [earthquakeWarning, setEarthquakeWarning] = useState(null);
    const [hazardToConfirm, setHazardToConfirm] = useState(null);
    const socketRef = useRef(false);

    const handleLogout = useCallback(() => {
        localStorage.removeItem('token');
        setUser(null);
        setAlerts([]);
        setActiveHazards([]);
        setAllUsers([]);
        setError('');
        socketRef.current = false;
    }, []);

    const fetchAllUsers = useCallback(async () => {
        const token = localStorage.getItem('token');
        if (user && user.role === 'admin' && token) {
            try {
                const response = await fetch('http://localhost:5000/api/users/all', {
                    headers: { 'Authorization': `Bearer ${token}` },
                });
                if (response.status === 401) return handleLogout();
                if (response.ok) setAllUsers(await response.json());
            } catch (err) { console.error('Error fetching users:', err); }
        }
    }, [user, handleLogout]);

    useEffect(() => {
        const script = document.createElement('script');
        script.src = "https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js";
        script.async = true;
        document.body.appendChild(script);

        const token = localStorage.getItem('token');
        if (token) {
            try {
                const decodedToken = JSON.parse(atob(token.split('.')[1]));
                if (decodedToken.exp * 1000 < Date.now()) {
                    handleLogout();
                } else {
                    setUser({ id: decodedToken.id, username: decodedToken.username, email: decodedToken.email, role: decodedToken.role });
                }
            } catch (err) {
                handleLogout();
            }
        }
        
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    setRealUserLocation([latitude, longitude]);
                },
                (error) => console.error('Error getting location:', error),
                { enableHighAccuracy: true }
            );
        } else {
            console.error('Geolocation is not supported by this browser.');
        }
        
        return () => {
            document.body.removeChild(script);
        };
    }, [handleLogout]);

    useEffect(() => {
        if (user && userLocation) { 
            if (!socketRef.current) {
                if (!socket.connected) socket.connect();
                socket.emit('registerUser', user.id);
                socketRef.current = true;

                if (user.username === 'volunteer3') {
                    socket.emit('updateLocation', { userId: user.id, latitude: userLocation[0], longitude: userLocation[1] });
                }
            }

            const fetchInitialData = async () => {
                const token = localStorage.getItem('token');
                if (!token) return handleLogout();

                let alertsUrl = 'http://localhost:5000/api/alerts/all';
                if (user.username === 'volunteer3') {
                    const [lat, lng] = userLocation;
                    alertsUrl = `http://localhost:5000/api/alerts/all?lat=${lat}&lng=${lng}`;
                }

                let hazardsUrl = `http://localhost:5000/api/hazards/active?lat=${userLocation[0]}&lng=${userLocation[1]}`;

                try {
                    const headers = { 'Authorization': `Bearer ${token}` };
                    if (user.role === 'volunteer' || user.role === 'admin') {
                        const alertRes = await fetch(alertsUrl, { headers });
                        if (alertRes.status === 401) return handleLogout();
                        if (alertRes.ok) setAlerts(await alertRes.json());
                    }
                    const hazardRes = await fetch(hazardsUrl, { headers });
                    if (hazardRes.status === 401) return handleLogout();
                    if (hazardRes.ok) setActiveHazards(await hazardRes.json());
                } catch (err) {
                    console.error('Error fetching initial data:', err);
                }
            };

            fetchInitialData();
            if (user.role === 'admin') fetchAllUsers();
        }
    }, [user, userLocation, fetchAllUsers, handleLogout]);

    useEffect(() => {
        if (!user) return;

        socket.on('receiveAlert', (newAlert) => setAlerts((prev) => [newAlert, ...prev]));
        socket.on('alertResolved', ({ alertId }) => setAlerts((prev) => prev.filter(a => a._id !== alertId)));
        socket.on('newHazard', (newHazard) => setActiveHazards(prev => [...prev, newHazard]));
        socket.on('hazardResolved', ({ hazardId }) => setActiveHazards(prev => prev.filter(h => h._id !== hazardId)));
        socket.on('hazardPolling', (payload) => setHazardToConfirm(payload));

        const locationInterval = setInterval(() => {
            if (user.username !== 'volunteer3' && realUserLocation) {
                socket.emit('updateLocation', { userId: user.id, latitude: realUserLocation[0], longitude: realUserLocation[1] });
            }
        }, 10000);

        return () => {
            clearInterval(locationInterval);
            socket.off('receiveAlert');
            socket.off('alertResolved');
            socket.off('newHazard');
            socket.off('hazardResolved');
            socket.off('earthquakeWarning');
            socket.off('hazardPolling');
        };
    }, [user, realUserLocation]);
    // --- Auto dismiss hazard polling screen after pollEndAt ---
    useEffect(() => {
      if (!hazardToConfirm) return;

      // Backend must send pollEndAt in payload
      const endTime = new Date(hazardToConfirm.pollEndAt).getTime();
      const now = Date.now();
      const remaining = Math.max(endTime - now, 0);

      const timer = setTimeout(() => {
        setHazardToConfirm(null); // auto-close modal when poll ends
      }, remaining);

      return () => clearTimeout(timer);
    }, [hazardToConfirm]);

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
                setUser({ id: decodedToken.id, username: decodedToken.username, email: decodedToken.email, role: decodedToken.role });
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
        if (!token) return handleLogout();

        try {
            const response = await fetch('http://localhost:5000/api/alerts/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({
                    message: message || `SOS from ${user.username}`,
                    latitude: userLocation[0],
                    longitude: userLocation[1],
                }),
            });
            if (response.status === 401) return handleLogout();
            if (response.ok) {
                setMessage('');
                setError('SOS alert sent successfully!');
            } else {
                const data = await response.json();
                setError(data.message || 'Failed to send SOS.');
            }
        } catch (err) {
            setError('Failed to send SOS. Server error.');
        }
    };

    const resolveAlert = async (alertId) => {
        const token = localStorage.getItem('token');
        if (!token) return handleLogout();
        
        try {
            const response = await fetch(`http://localhost:5000/api/alerts/resolve/${alertId}`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (response.status === 401) return handleLogout();
            if (!response.ok) {
                const data = await response.json();
                setError(data.message || 'Failed to resolve alert.');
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
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ userId, role: newRole }),
            });
            if (response.status === 401) return handleLogout();
            if (response.ok) {
                fetchAllUsers();
            } else {
                setError((await response.json()).message || 'Failed to update role.');
            }
        } catch (err) {
            setError('Server error while updating role.');
        }
    };

    const handleReportHazard = async (description) => {
        if (!userLocation) { setError('Cannot get your location to report a hazard.'); return; }
        const token = localStorage.getItem('token');
        if (!token) return handleLogout();

        try {
            const res = await fetch('http://localhost:5000/api/hazards/report', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ description, latitude: userLocation[0], longitude: userLocation[1] }),
            });
            if (res.status === 401) return handleLogout();
            const data = await res.json();
            setError(data.message);
        } catch (err) { setError('Server error while reporting hazard.'); }
    };

    const handleConfirmResolution = async (response) => {
        if (!hazardToConfirm) return;
        const token = localStorage.getItem('token');
        if (!token) return handleLogout();

        try {
            const res = await fetch('http://localhost:5000/api/hazards/confirm-resolution', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ hazardId: hazardToConfirm.hazardId, response }),
            });
            if (res.status === 401) return handleLogout();
            setHazardToConfirm(null);
        } catch (err) {
            console.error("Failed to confirm resolution", err);
            setError("Could not submit confirmation.");
        }
    };

    // App.js
    const resolveHazard = async (hazardId) => {
        const token = localStorage.getItem('token');
        if (!token) return handleLogout();

        try {
            const response = await fetch(`http://localhost:5000/api/hazards/resolve/${hazardId}`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (response.status === 401) return handleLogout();
            if (!response.ok) {
                const data = await response.json();
                setError(data.message || 'Failed to resolve hazard.');
            }
        } catch (err) {
            setError('Server error while resolving hazard.');
        }
    };


    const contextValue = {
        user, alerts, userLocation, allUsers, error, isLogin, authForm, message, activeHazards,
        resolveAlert,resolveHazard, updateRole, handleLogout, setMessage, setIsLogin, setAuthForm, handleAuth, handleSOS, fetchAllUsers,
        handleReportHazard,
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
                    <div className="md:w-1/3 bg-white p-6 rounded-lg shadow-lg flex flex-col">
                        <div className='flex-1 space-y-6'>
                            {!user ? (
                                <AuthPanel />
                            ) : (
                                <>
                                    {user.role === 'admin' && <AdminPanel />}
                                    <div className="flex flex-col space-y-4">
                                        <h2 className="text-xl font-bold text-gray-800">SOS Alert</h2>
                                        <textarea placeholder="Optional message..." value={message} onChange={(e) => setMessage(e.target.value)}
                                            className="w-full p-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-red-500 h-24"
                                        ></textarea>
                                        <button onClick={handleSOS} disabled={!userLocation}
                                            className="w-full p-4 bg-red-600 text-white font-bold text-lg rounded-lg shadow-xl hover:bg-red-700 transition-transform hover:scale-105"
                                        >{userLocation ? 'TRIGGER SOS' : 'GETTING LOCATION...'}</button>
                                    </div>
                                    <ReportHazardForm handleReportHazard={handleReportHazard} />
                                </>
                            )}
                        </div>
                        {error && <div className="mt-4 p-3 text-sm text-center text-white bg-red-500 rounded-lg">{error}</div>}
                        {user && (user.role === 'volunteer' || user.role === 'admin') && <AlertList />}
                    </div>
                    <div className="md:w-2/3 bg-white rounded-lg shadow-lg">
                        <MapContainer center={userLocation || [20.5937, 78.9629]} zoom={5} className="h-full w-full">
                            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                            <MapController />
                            <MapComponent />
                        </MapContainer>
                    </div>
                </div>
            </div>
            {user?.role !== 'admin' && (
              <HazardConfirmationModal
                hazard={hazardToConfirm}
                onConfirm={handleConfirmResolution}
              />
            )}

            
        </AppContext.Provider>
    );
};

export default App;

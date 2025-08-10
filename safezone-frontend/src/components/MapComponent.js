import React from 'react';
import { Marker, Popup } from 'react-leaflet'; // useMap is no longer needed here
import L from 'leaflet';
import { useAppContext } from '../App';

// Define custom marker icons
const userMarkerIcon = new L.Icon({
    iconUrl: 'https://cdn.rawgit.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

const alertMarkerIcon = new L.Icon({
    iconUrl: 'https://cdn.rawgit.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

const MapComponent = () => {
    // This component now only gets data from the context to render markers
    const { user, userLocation, alerts, resolveAlert } = useAppContext();

    return (
        <>
            {/* Marker for the current user's location */}
            {userLocation && (
                <Marker position={userLocation} icon={userMarkerIcon}>
                    <Popup>Your Current Location</Popup>
                </Marker>
            )}

            {/* Markers for all active alerts */}
            {alerts.filter(a => a.status === 'active').map((alert) => (
                <Marker
                    key={alert._id}
                    position={[alert.location.coordinates[1], alert.location.coordinates[0]]}
                    icon={alertMarkerIcon}
                >
                    <Popup>
                        <div className="font-sans">
                            <strong className="text-red-600">SOS Alert</strong>
                            <br />
                            <strong>From:</strong> {alert.user ? alert.user.username : 'Unknown'}
                            <br />
                            <strong>Message:</strong> {alert.message}
                            <br />
                            {user && (user.role === 'volunteer' || user.role === 'admin') && (
                                <button
                                    onClick={() => resolveAlert(alert._id)}
                                    className="mt-2 px-4 py-1 bg-green-500 text-white rounded-lg shadow-md hover:bg-green-600"
                                >
                                    Settle Issue
                                </button>
                            )}
                        </div>
                    </Popup>
                </Marker>
            ))}
        </>
    );
};

export default MapComponent;

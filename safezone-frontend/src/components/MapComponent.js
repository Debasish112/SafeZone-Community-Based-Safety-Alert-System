import React from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { useAppContext } from '../App';
import { HeatmapLayer } from 'react-leaflet-heatmap-layer-v3';

// Define custom marker icons
const userMarkerIcon = new L.Icon({
    iconUrl: 'https://cdn.jsdelivr.net/gh/pointhi/leaflet-color-markers@master/img/marker-icon-2x-blue.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

const alertMarkerIcon = new L.Icon({
    iconUrl: 'https://cdn.jsdelivr.net/gh/pointhi/leaflet-color-markers@master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

const hazardMarkerIcon = new L.Icon({
    iconUrl: 'https://cdn.jsdelivr.net/gh/pointhi/leaflet-color-markers@master/img/marker-icon-2x-orange.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

// Helper function to create a gradient from a base color
const createGradient = (color = 'gray') => {
    if (color.toLowerCase() === 'red' || color.toLowerCase() === 'orange') {
        return { 0.5: 'yellow', 1.0: color };
    }
    if (color.toLowerCase() === 'blue' || color.toLowerCase() === 'cyan') {
        return { 0.5: 'lightblue', 1.0: color };
    }
    return { 0.5: 'lightgray', 1.0: color };
};

const MapComponent = () => {
    const { user, userLocation, alerts, resolveAlert, activeHazards,resolveHazard } = useAppContext();

    // Group active hazards by their type to render separate layers
    const hazardsByType = activeHazards.reduce((acc, hazard) => {
        const type = hazard.hazardType || 'General';
        if (!acc[type]) {
            acc[type] = {
                points: [],
                color: hazard.hazardColor || 'gray' 
            };
        }
        acc[type].points.push([
            hazard.location.coordinates[1],
            hazard.location.coordinates[0],
            hazard.intensity
        ]);
        return acc;
    }, {});

    return (
        <>
            {/* --- RENDER A SEPARATE HEATMAP FOR EACH HAZARD TYPE --- */}
            {Object.entries(hazardsByType).map(([type, data]) => (
                <HeatmapLayer
                    key={type}
                    points={data.points}
                    longitudeExtractor={(p) => p[1]}
                    latitudeExtractor={(p) => p[0]}
                    intensityExtractor={(p) => p[2]}
                    radius={25}
                    blur={15}
                    max={10}
                    gradient={createGradient(data.color)}
                />
            ))}

            {/* Marker for the current user's location */}
            {userLocation && (
                <Marker position={userLocation} icon={userMarkerIcon}>
                    <Popup>Your Current Location</Popup>
                </Marker>
            )}

            {/* Markers for all active SOS alerts */}
            {alerts.filter(a => a.status === 'active').map((alert) => (
                <Marker key={alert._id} position={[alert.location.coordinates[1], alert.location.coordinates[0]]} icon={alertMarkerIcon}>
                    <Popup>
                        <div className="font-sans">
                            <strong className="text-red-600">SOS Alert</strong><br />
                            <strong>From:</strong> {alert.user ? alert.user.username : 'Unknown'}<br />
                            <strong>Message:</strong> {alert.message}<br />
                            {user && (user.role === 'volunteer' || user.role === 'admin') && (
                                <button onClick={() => resolveAlert(alert._id)}
                                    className="mt-2 px-4 py-1 bg-green-500 text-white rounded-lg shadow-md hover:bg-green-600"
                                >Settle Issue</button>
                            )}
                        </div>
                    </Popup>
                </Marker>
            ))}

            {/* --- MARKERS FOR CONFIRMED HAZARDS --- */}
            {activeHazards.map((hazard) => {
                const learnMorePrompt = `Provide detailed safety precautions and a step-by-step action plan for a "${hazard.hazardType}" hazard in India. The current situation is: "${hazard.guideline.en}". Give advice that is practical for a citizen on the scene.`;
                const encodedPrompt = encodeURIComponent(learnMorePrompt);
                const geminiUrl = `https://gemini.google.com/app?prompt=${encodedPrompt}`;

                return (
                    <Marker key={`hazard-${hazard._id}`} position={[hazard.location.coordinates[1], hazard.location.coordinates[0]]} icon={hazardMarkerIcon}>
                        <Popup>
                            <div className="font-sans">
                                <strong className="text-orange-600 capitalize">{hazard.hazardType} Hazard</strong>
                                <hr className="my-1"/>
                                <p className="font-semibold text-sm">Guidelines:</p>
                                {hazard.guideline && hazard.guideline.en ? (
                                    <>
                                        <p className="text-sm text-gray-700">{hazard.guideline.en}</p>
                                        <p className="text-sm text-gray-700 mt-1">{hazard.guideline.hi}</p>
                                    </>
                                ) : (
                                    <p className="text-sm text-gray-700">{String(hazard.guideline || 'Please proceed with caution.')}</p>
                                )}
                                {user && user.role === 'admin' && (
                                    <button
                                        onClick={() => resolveHazard(hazard._id)}
                                        className="mt-2 px-4 py-1 bg-green-500 text-white rounded-lg shadow-md hover:bg-green-600"
                                    >
                                        Settle Hazard
                                    </button>
                                )}
                                
                                <a 
                                    href={geminiUrl} 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    className="text-blue-600 hover:underline text-sm mt-2 inline-block font-semibold"
                                >
                                    Learn More →
                                </a>
                            </div>
                        </Popup>
                    </Marker>
                )
            })}
        </>
    );
};

export default MapComponent;

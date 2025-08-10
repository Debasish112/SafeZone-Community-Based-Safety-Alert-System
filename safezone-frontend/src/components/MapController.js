import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import { useAppContext } from '../App';

const MapController = () => {
    const map = useMap();
    const { userLocation } = useAppContext();

    // This effect runs when the user's location changes
    useEffect(() => {
        // If a location is available, smoothly move the map to it
        if (userLocation) {
            map.flyTo(userLocation, 14); // 14 is the zoom level
        }
    }, [userLocation, map]);

    // This component doesn't render any visible HTML
    return null;
};

export default MapController;

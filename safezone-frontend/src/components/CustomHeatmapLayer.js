import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';

const CustomHeatmapLayer = ({ points, gradient }) => {
    const map = useMap();
    // Use a ref to store the heatmap layer instance so it persists across re-renders.
    const heatLayerRef = useRef(null);

    // This effect handles the CREATION and DESTRUCTION of the heatmap layer.
    useEffect(() => {
        // Do nothing if the map or the heat layer library isn't ready.
        if (!map || window.L.heatLayer == null) {
            return;
        }

        // Create the heatmap layer instance ONCE and store it in our ref.
        // We initialize it with an empty array of points.
        heatLayerRef.current = window.L.heatLayer([], {
            radius: 25,
            blur: 15,
            maxZoom: 18,
            gradient: gradient
        }).addTo(map);

        // The cleanup function runs when the component is removed from the map.
        return () => {
            if (heatLayerRef.current) {
                map.removeLayer(heatLayerRef.current);
            }
        };
    }, [map, gradient]); // This effect only re-runs if the map instance or gradient changes.

    // This separate effect handles UPDATING the data points on the existing layer.
    useEffect(() => {
        // If the layer has been created and we have points, update its data.
        if (heatLayerRef.current && points) {
            heatLayerRef.current.setLatLngs(points);
        }
    }, [points]); // This effect *only* runs when the points data changes.

    return null; // This component does not render any visible DOM element.
};

export default CustomHeatmapLayer;

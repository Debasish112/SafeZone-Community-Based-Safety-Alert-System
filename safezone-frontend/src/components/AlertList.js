import React from 'react';
import { useAppContext } from '../App';

const AlertList = () => {
    // Get only the data needed for the list from the context.
    const { alerts, resolveAlert, user } = useAppContext();

    // This component should not have any map-related hooks like useMap().
    
    return (
        <div className="flex-1 overflow-y-auto border-t pt-4">
            <h2 className="text-xl font-bold text-gray-800 mb-4">Active Alerts</h2>
            <ul className="space-y-4">
                {alerts.filter(a => a.status === 'active').length > 0 ? (
                    alerts.filter(a => a.status === 'active').map((alert) => (
                        <li key={alert._id} className="p-4 bg-red-50 rounded-lg shadow-sm">
                            <p className="font-semibold text-red-600">
                                {/* The 'user' field is populated from the backend */}
                                Alert from: {alert.user ? alert.user.username : 'Unknown User'}
                            </p>
                            <p className="text-sm text-gray-600">{alert.message}</p>
                            <p className="text-xs text-gray-500 mt-1">
                                Triggered at: {new Date(alert.createdAt).toLocaleString()}
                            </p>
                            
                            {/* The resolve button is only shown to authorized roles */}
                            {(user.role === 'volunteer' || user.role === 'admin') && (
                                <button
                                    onClick={() => resolveAlert(alert._id)}
                                    className="mt-2 px-3 py-1 bg-green-500 text-white text-sm rounded-lg hover:bg-green-600 transition-colors"
                                >
                                    Settle Issue
                                </button>
                            )}
                        </li>
                    ))
                ) : (
                    <li className="text-center text-gray-500">No active alerts.</li>
                )}
            </ul>
        </div>
    );
};

export default AlertList;

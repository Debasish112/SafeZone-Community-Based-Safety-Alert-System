// src/components/AdminPanel.js
import React from 'react';
import { useAppContext } from '../App';

const AdminPanel = () => {
    const { allUsers, updateRole, fetchAllUsers, activeHazards, resolveHazard } = useAppContext();

    return (
        <div className="space-y-6">
            {/* ====== USER MANAGEMENT ====== */}
            <div className="space-y-4">
                <div className="flex justify-between items-center">
                    <h2 className="text-xl font-bold text-gray-800">Manage Users</h2>
                    <button
                        onClick={fetchAllUsers}
                        className="p-1 px-2 text-sm bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors"
                    >
                        Refresh
                    </button>
                </div>
                <ul className="space-y-2 max-h-48 overflow-y-auto">
                    {allUsers.length > 0 ? (
                        allUsers.map((u) => (
                            <li
                                key={u._id}
                                className="p-2 bg-gray-50 rounded-lg flex justify-between items-center text-sm"
                            >
                                <div>
                                    <p className="font-semibold">{u.username}</p>
                                    <p className="text-xs text-gray-500">Role: {u.role}</p>
                                </div>
                                <select
                                    value={u.role}
                                    onChange={(e) => updateRole(u._id, e.target.value)}
                                    className="p-1 rounded border border-gray-300 text-xs"
                                >
                                    <option value="user">User</option>
                                    <option value="volunteer">Volunteer</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </li>
                        ))
                    ) : (
                        <li className="text-center text-gray-500">No users found.</li>
                    )}
                </ul>
            </div>

            {/* ====== HAZARD MANAGEMENT ====== */}
            <div className="space-y-4">
                <h2 className="text-xl font-bold text-gray-800">Active Hazards</h2>
                {activeHazards.length === 0 ? (
                    <p className="text-gray-500">No active hazards.</p>
                ) : (
                    <ul className="space-y-3">
                        {activeHazards.map((h) => (
                            <li
                                key={h._id}
                                className="p-3 rounded-lg shadow border flex flex-col space-y-1"
                            >
                                <div className="font-medium">{h.hazardType || 'Hazard'}</div>
                                <div className="text-sm text-gray-600">{h.description}</div>
                                <div className="text-xs text-gray-500">
                                    Lat: {h.location.coordinates[1]}, Lng: {h.location.coordinates[0]}
                                </div>
                                <button
                                    onClick={() => resolveHazard(h._id)}
                                    className="mt-2 px-3 py-1 rounded bg-green-600 text-white hover:bg-green-700 text-sm"
                                >
                                    Resolve / Settle
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
};

export default AdminPanel;

// src/components/AdminPanel.js
import React from 'react';
import { useAppContext } from '../App';

const AdminPanel = () => {
    const { allUsers, updateRole, fetchAllUsers } = useAppContext();

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-gray-800">Admin Panel: Manage Users</h2>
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
                        <li key={u._id} className="p-2 bg-gray-50 rounded-lg flex justify-between items-center text-sm">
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
    );
};

export default AdminPanel;

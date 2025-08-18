// src/components/ReportHazardForm.js
import React, { useState } from 'react';

const ReportHazardForm = ({ handleReportHazard }) => {
    const [description, setDescription] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!description.trim()) return;
        handleReportHazard(description);
        setDescription('');
    };

    return (
        <div className="space-y-4 border-t pt-6 mt-6">
            <h2 className="text-xl font-bold text-gray-800">Report a Hazard</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
                <textarea
                    placeholder="Describe the hazard (e.g., 'Fallen power line sparking on the road')."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full p-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500 h-24"
                    required
                />
                <button type="submit" className="w-full p-3 bg-orange-500 text-white font-semibold rounded-lg shadow-md hover:bg-orange-600 transition-colors">
                    Report Hazard
                </button>
            </form>
        </div>
    );
};

export default ReportHazardForm;
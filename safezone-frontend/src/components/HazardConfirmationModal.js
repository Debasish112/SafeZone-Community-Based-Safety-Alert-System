import React from 'react';

const HazardConfirmationModal = ({ hazard, onConfirm }) => {
  if (!hazard) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded-lg shadow-xl max-w-sm text-center">
        <h2 className="text-xl font-bold">Hazard Confirmation</h2>
        <p className="mt-4 text-gray-700">
          Is the <strong>{hazard.hazardType}</strong> hazard at this location resolved?
        </p>
        <div className="text-sm mt-2 text-gray-500 bg-gray-50 p-2 rounded">
          <p className="font-semibold">Guideline:</p>
          {hazard.guideline && hazard.guideline.en ? (
            <p>{hazard.guideline.en}</p>
          ) : (
            <p>{String(hazard.guideline || 'N/A')}</p>
          )}
        </div>

        <div className="mt-6 flex justify-around space-x-2">
          <button onClick={() => onConfirm('yes')} className="flex-1 py-2 px-4 bg-green-500 text-white rounded hover:bg-green-600">Yes, it's clear</button>
          <button onClick={() => onConfirm('no')} className="flex-1 py-2 px-4 bg-red-500 text-white rounded hover:bg-red-600">No, it's still there</button>
          <button onClick={() => onConfirm('unknown')} className="flex-1 py-2 px-4 bg-gray-400 text-white rounded hover:bg-gray-500">I don't know</button>
        </div>
      </div>
    </div>
  );
};

export default HazardConfirmationModal;

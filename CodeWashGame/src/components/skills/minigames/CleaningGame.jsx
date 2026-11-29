import React from 'react';

const CleaningGame = ({ onRequestVerification }) => (
    <div className="flex-1 flex flex-col items-center justify-center w-full">
        <button onClick={onRequestVerification} className="w-full bg-green-600 hover:bg-green-500 text-white text-3xl font-bold py-4 rounded shadow-[0_4px_0_#166534] active:shadow-none active:translate-y-[4px] transition-all">
            Complete!
        </button>
    </div>
);

export default CleaningGame;

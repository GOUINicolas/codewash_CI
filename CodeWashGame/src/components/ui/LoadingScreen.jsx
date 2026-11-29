import React from 'react';

/**
 * Startup loading screen with a percentage (DEBT-016).
 * Plain inline styles so it renders before Tailwind or the theme load.
 */
const LoadingScreen = ({ percent }) => (
    <div
        role="progressbar"
        aria-label="Loading the game"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.5rem', background: '#1c1917', color: '#facc15', fontFamily: '"VT323", monospace', zIndex: 200 }}
    >
        <h1 style={{ fontSize: '4rem', margin: 0, textShadow: '4px 4px 0 #000' }}>LEVEL UP!</h1>
        <div style={{ width: 'min(480px, 80vw)', height: '32px', border: '4px solid #facc15', background: '#000', padding: '4px', boxSizing: 'border-box' }}>
            <div style={{ width: `${percent}%`, height: '100%', background: '#22c55e', transition: 'width 150ms linear' }} />
        </div>
        <p style={{ fontSize: '2rem', margin: 0 }}>Loading... {percent}%</p>
    </div>
);

export default LoadingScreen;

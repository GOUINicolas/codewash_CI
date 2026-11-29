import React from 'react';
import { logger } from '../../services/logger';

const log = logger.scope('Render');

/**
 * Last line of defence (DEBT-018): a render crash used to leave a blank
 * page. Now it is logged (so it can be attached to a bug report) and the
 * player sees a message with a reload button. Saves are untouched.
 */
class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        log.error('Render crash', { message: error?.message, stack: error?.stack, componentStack: info?.componentStack });
    }

    render() {
        if (!this.state.hasError) return this.props.children;
        return (
            <div role="alert" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', background: '#111', color: '#fff', fontFamily: '"VT323", monospace', textAlign: 'center', padding: '2rem' }}>
                <h1 style={{ fontSize: '3rem', color: '#f87171' }}>Oops, the game crashed.</h1>
                <p style={{ fontSize: '1.5rem' }}>Your progress is saved. Reload to keep playing.</p>
                <button type="button" onClick={() => window.location.reload()} style={{ fontSize: '1.5rem', padding: '0.5rem 1.5rem', border: '3px solid #facc15', borderRadius: '0.5rem', background: '#000', color: '#facc15', cursor: 'pointer' }}>
                    Reload
                </button>
            </div>
        );
    }
}

export default ErrorBoundary;

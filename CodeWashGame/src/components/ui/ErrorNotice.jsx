import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { logger as defaultLogger } from '../../services/logger';

const DISPLAY_MS = 6000;

/**
 * Shows errors that matter to the player (DEBT-018).
 * Listens to the logger: any entry logged with a user message appears here
 * for a few seconds instead of only reaching the console.
 */
const ErrorNotice = ({ logger = defaultLogger }) => {
    const [notice, setNotice] = useState(null);

    useEffect(() => logger.subscribe((entry) => setNotice(entry)), [logger]);

    useEffect(() => {
        if (!notice) return undefined;
        const timer = setTimeout(() => setNotice(null), DISPLAY_MS);
        return () => clearTimeout(timer);
    }, [notice]);

    if (!notice) return null;

    return (
        <div role="alert" className="fixed top-4 left-1/2 z-[100] w-full max-w-xl -translate-x-1/2 px-4">
            <div className="flex items-start gap-3 rounded-xl border-4 border-red-500 bg-black/90 p-4 text-white shadow-[0_0_20px_rgba(239,68,68,0.6)]">
                <AlertTriangle className="mt-1 shrink-0 text-red-400" size={24} />
                <p className="flex-1 text-xl leading-tight">{notice.userMessage}</p>
                <button type="button" aria-label="Dismiss" onClick={() => setNotice(null)} className="text-stone-400 hover:text-white">
                    <X size={20} />
                </button>
            </div>
        </div>
    );
};

export default ErrorNotice;

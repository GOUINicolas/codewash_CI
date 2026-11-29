/**
 * Central logger and error reporter (DEBT-018).
 *
 * Replaces scattered console.* calls. Every entry is kept in a small ring
 * buffer (the bug report feature, DEBT-014, attaches it), debug output is only
 * printed in development, and errors that matter to the player are pushed to
 * subscribers (the ErrorNotice toast) instead of being silently swallowed.
 */
import { now } from '../utils/clock';

export const LEVELS = ['debug', 'info', 'warn', 'error'];

const serializeError = (value) => {
    if (value instanceof Error) {
        return { name: value.name, message: value.message, stack: value.stack };
    }
    return value;
};

/**
 * @param {object} options
 * @param {Console} [options.sink] - where entries are printed
 * @param {boolean} [options.isDev] - print debug entries
 * @param {number} [options.capacity] - entries kept in memory
 */
export const createLogger = ({ sink = console, isDev = false, capacity = 200 } = {}) => {
    let entries = [];
    const listeners = new Set();
    // Player notice raised before anyone listened (e.g. while the app boots)
    let undelivered = null;

    const record = (level, scope, message, data, userMessage) => {
        const entry = {
            time: new Date(now()).toISOString(),
            level,
            scope,
            message,
            ...(data !== undefined ? { data: serializeError(data) } : {}),
            ...(userMessage ? { userMessage } : {}),
        };
        entries.push(entry);
        if (entries.length > capacity) entries = entries.slice(entries.length - capacity);

        if (level !== 'debug' || isDev) {
            const print = sink[level] || sink.log;
            const args = [`[${scope}] ${message}`];
            if (data !== undefined) args.push(data);
            print.apply(sink, args);
        }
        if (userMessage) {
            if (listeners.size === 0) undelivered = entry;
            listeners.forEach((listener) => listener(entry));
        }
        return entry;
    };

    /** Scoped logger: log.scope('Speech').warn('...') */
    const scope = (name) => ({
        debug: (message, data) => record('debug', name, message, data),
        info: (message, data) => record('info', name, message, data),
        warn: (message, data, userMessage) => record('warn', name, message, data, userMessage),
        error: (message, data, userMessage) => record('error', name, message, data, userMessage),
    });

    return {
        scope,
        /** Copy of the recorded entries, oldest first. */
        getEntries: () => entries.map((e) => ({ ...e })),
        clear: () => { entries = []; },
        /**
         * Called with every entry that carries a message for the player. A notice
         * raised while nobody listened is delivered to the first subscriber.
         * Returns an unsubscribe function.
         */
        subscribe: (listener) => {
            listeners.add(listener);
            if (undelivered) {
                const entry = undelivered;
                undelivered = null;
                listener(entry);
            }
            return () => listeners.delete(listener);
        },
    };
};

/**
 * Record uncaught errors and unhandled promise rejections.
 * @returns {() => void} uninstall
 */
export const installGlobalHandlers = (target, logger) => {
    const log = logger.scope('Global');
    const onError = (event) => {
        log.error(event.message || 'Uncaught error', event.error, 'Something went wrong. You can report it from the menu.');
    };
    const onRejection = (event) => {
        log.error('Unhandled promise rejection', event.reason);
    };
    target.addEventListener('error', onError);
    target.addEventListener('unhandledrejection', onRejection);
    return () => {
        target.removeEventListener('error', onError);
        target.removeEventListener('unhandledrejection', onRejection);
    };
};

const isDevBuild = () => {
    try {
        return Boolean(import.meta.env && import.meta.env.DEV);
    } catch {
        return false;
    }
};

/** Shared instance used by the game. */
export const logger = createLogger({ isDev: isDevBuild() });

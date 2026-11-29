/**
 * Persistence layer (DEBT-006).
 *
 * The only module allowed to touch localStorage. It owns every key name, the
 * legacy-save fallback and JSON parsing. Components call the typed helpers
 * below instead of using raw keys.
 *
 * The backend is injectable (createStorage(fakeBackend)) so the save format
 * can be tested in Node without a browser. Read errors (corrupted JSON,
 * storage disabled, quota exceeded) never throw: they fall back to defaults
 * and are reported through the `onError` hook so they are not silent.
 */
import { logger } from './logger';

export const STORAGE_KEYS = {
    profileSave: (profileId) => `heroSkills_v23_p${profileId}`,
    legacySave: 'heroSkills_v23', // pre-profile save, only ever belonged to profile 1
    currentProfile: 'currentProfile_v1',
    profileNames: 'heroProfileNames_v1',
    parentStatus: 'heroParentStatus_v1',
    borderEffect: (profileId) => `borderEffect_p${profileId}`,
    borderColor: (profileId) => `borderColor_p${profileId}`,
    phantomLastSpawn: 'phantomEvent_lastSpawn_v1',
};

export const PROFILE_IDS = [1, 2, 3];
export const DEFAULT_PROFILE_NAMES = { 1: 'Player 1', 2: 'Player 2', 3: 'Player 3' };
export const DEFAULT_PARENT_STATUS = { 1: false, 2: false, 3: false };
export const DEFAULT_BORDER_EFFECT = 'solid';
export const DEFAULT_BORDER_COLOR = '#FFD700';

const storageLog = logger.scope('Storage');

// Default error handler: log, and tell the player when progress is at risk.
const defaultOnError = (message, error) => {
    let userMessage;
    if (message.startsWith('Could not write')) userMessage = 'Your progress could not be saved. Check that storage is not full or disabled.';
    if (message.startsWith('Corrupted')) userMessage = 'Some saved data was damaged and has been reset.';
    storageLog.error(message, error, userMessage);
};

/**
 * @param {Storage} backend - object with getItem/setItem/removeItem
 * @param {{ onError?: (message: string, error: unknown) => void }} options
 */
export const createStorage = (backend, { onError = defaultOnError } = {}) => {
    const getRaw = (key) => {
        try {
            return backend.getItem(key);
        } catch (e) {
            onError(`Could not read "${key}"`, e);
            return null;
        }
    };

    const setRaw = (key, value) => {
        try {
            backend.setItem(key, String(value));
            return true;
        } catch (e) {
            onError(`Could not write "${key}"`, e);
            return false;
        }
    };

    const remove = (key) => {
        try {
            backend.removeItem(key);
        } catch (e) {
            onError(`Could not remove "${key}"`, e);
        }
    };

    const getJSON = (key, fallback) => {
        const raw = getRaw(key);
        if (raw === null || raw === undefined) return fallback;
        try {
            return JSON.parse(raw);
        } catch (e) {
            onError(`Corrupted data in "${key}"`, e);
            return fallback;
        }
    };

    const setJSON = (key, value) => setRaw(key, JSON.stringify(value));

    // --- Profile save (skills + theme + stats) ---------------------------

    /** Parsed save for a profile, falling back to the legacy key for profile 1. */
    const readProfileSave = (profileId) => {
        let key = STORAGE_KEYS.profileSave(profileId);
        if (getRaw(key) === null && profileId === 1) key = STORAGE_KEYS.legacySave;
        return getJSON(key, null);
    };

    const writeProfileSave = (profileId, { skills, theme, stats }) =>
        setJSON(STORAGE_KEYS.profileSave(profileId), { skills, theme, stats });

    const removeProfileSave = (profileId) => {
        remove(STORAGE_KEYS.profileSave(profileId));
        if (profileId === 1) remove(STORAGE_KEYS.legacySave);
    };

    // --- Profiles ----------------------------------------------------------

    const readCurrentProfile = () => {
        const raw = getRaw(STORAGE_KEYS.currentProfile);
        return raw ? parseInt(raw, 10) : 1;
    };

    const writeCurrentProfile = (profileId) => setRaw(STORAGE_KEYS.currentProfile, profileId);

    const readProfileNames = () => getJSON(STORAGE_KEYS.profileNames, { ...DEFAULT_PROFILE_NAMES });
    const writeProfileNames = (names) => setJSON(STORAGE_KEYS.profileNames, names);

    const readParentStatus = () => getJSON(STORAGE_KEYS.parentStatus, { ...DEFAULT_PARENT_STATUS });
    const writeParentStatus = (status) => setJSON(STORAGE_KEYS.parentStatus, status);

    /** Reset a profile: delete its save, clear parent status, restore its default name. */
    const resetProfile = (profileId) => {
        removeProfileSave(profileId);
        writeParentStatus({ ...readParentStatus(), [profileId]: false });
        writeProfileNames({ ...readProfileNames(), [profileId]: `Player ${profileId}` });
    };

    // --- Cosmetics ---------------------------------------------------------

    const readBorderEffect = (profileId) =>
        getRaw(STORAGE_KEYS.borderEffect(profileId)) || DEFAULT_BORDER_EFFECT;
    const readBorderColor = (profileId) =>
        getRaw(STORAGE_KEYS.borderColor(profileId)) || DEFAULT_BORDER_COLOR;
    const writeCosmetics = (profileId, { borderEffect, borderColor }) => {
        setRaw(STORAGE_KEYS.borderEffect(profileId), borderEffect);
        setRaw(STORAGE_KEYS.borderColor(profileId), borderColor);
    };

    // --- Phantom event -----------------------------------------------------

    const readPhantomLastSpawn = () => parseInt(getRaw(STORAGE_KEYS.phantomLastSpawn) || '0', 10);
    const writePhantomLastSpawn = (timestamp) => setRaw(STORAGE_KEYS.phantomLastSpawn, timestamp);

    /** Every known game key and its raw value (for bug reports). */
    const exportAll = () => {
        const keys = [
            STORAGE_KEYS.legacySave,
            STORAGE_KEYS.currentProfile,
            STORAGE_KEYS.profileNames,
            STORAGE_KEYS.parentStatus,
            STORAGE_KEYS.phantomLastSpawn,
            ...PROFILE_IDS.flatMap((id) => [
                STORAGE_KEYS.profileSave(id),
                STORAGE_KEYS.borderEffect(id),
                STORAGE_KEYS.borderColor(id),
            ]),
        ];
        const out = {};
        keys.forEach((key) => {
            const value = getRaw(key);
            if (value !== null && value !== undefined) out[key] = value;
        });
        return out;
    };

    return {
        exportAll,
        getRaw,
        setRaw,
        remove,
        getJSON,
        setJSON,
        readProfileSave,
        writeProfileSave,
        removeProfileSave,
        readCurrentProfile,
        writeCurrentProfile,
        readProfileNames,
        writeProfileNames,
        readParentStatus,
        writeParentStatus,
        resetProfile,
        readBorderEffect,
        readBorderColor,
        writeCosmetics,
        readPhantomLastSpawn,
        writePhantomLastSpawn,
    };
};

/** In-memory backend: used when localStorage is unavailable, and in tests. */
export const createMemoryBackend = (initial = {}) => {
    const data = new Map(Object.entries(initial));
    return {
        getItem: (key) => (data.has(key) ? data.get(key) : null),
        setItem: (key, value) => { data.set(key, String(value)); },
        removeItem: (key) => { data.delete(key); },
        dump: () => Object.fromEntries(data),
    };
};

const browserBackend = () => {
    try {
        if (typeof localStorage !== 'undefined') return localStorage;
    } catch {
        // Access to localStorage can throw (privacy mode, sandboxed iframe).
    }
    return createMemoryBackend();
};

/** Shared instance used by the game. */
export const storage = createStorage(browserBackend());

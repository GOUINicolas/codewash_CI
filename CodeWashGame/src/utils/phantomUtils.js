/**
 * Pure scheduling logic for the phantom event (DEBT-007).
 * Extracted from PhantomEvent.jsx so it can be tested without React,
 * timers, localStorage or real randomness.
 */

export const MIN_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Delay in ms before the next phantom may spawn.
 * @param {number} lastSpawn - timestamp of the last spawn (0 if never)
 * @param {number} now - current timestamp
 * @param {number} r - random float in [0, 1)
 */
export const computeSpawnDelay = (lastSpawn, now, r) => {
    const timeSinceLastSpawn = now - lastSpawn;
    const jitter = r * (MAX_COOLDOWN_MS - MIN_COOLDOWN_MS);
    if (timeSinceLastSpawn >= MIN_COOLDOWN_MS) {
        // Cooldown has passed: spawn after a random delay (0 to 5 minutes)
        return jitter;
    }
    // Wait for the rest of the minimum cooldown plus some random extra time
    return (MIN_COOLDOWN_MS - timeSinceLastSpawn) + jitter;
};

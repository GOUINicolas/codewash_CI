/**
 * Injectable random source (DEBT-007).
 *
 * Every piece of game code draws randomness through this module instead of
 * calling Math.random directly. Tests (or a future "seeded run" feature) swap
 * the source with setRandomSource(), so results become reproducible.
 *
 * The helpers keep the exact formulas the game used before
 * (Math.floor(r * n)), so behaviour is unchanged for a given random value.
 */

// Wrapped (not a direct reference) so spies on Math.random keep working.
const defaultSource = () => Math.random();
let source = defaultSource;

/** Replace the random source. `fn` must return a float in [0, 1). */
export const setRandomSource = (fn) => {
    if (typeof fn !== 'function') throw new TypeError('random source must be a function');
    source = fn;
};

/** Restore Math.random as the source. */
export const resetRandomSource = () => {
    source = defaultSource;
};

/** Float in [0, 1). */
export const random = () => source();

/** Integer in [0, n). */
export const randomIndex = (n) => Math.floor(source() * n);

/** Integer in [min, max] (both inclusive). */
export const randomInt = (min, max) => Math.floor(source() * (max - min + 1)) + min;

/** Random element of a non-empty array. */
export const pick = (items) => items[randomIndex(items.length)];

/**
 * Shuffle a copy of `items` with the same comparator trick the game used
 * (sort with random() - 0.5). Kept as is to preserve current behaviour; it is
 * biased, which is acceptable for card decks.
 */
export const shuffle = (items) => [...items].sort(() => source() - 0.5);

/**
 * Deterministic generator (mulberry32). Use with setRandomSource() in tests:
 * setRandomSource(createSeededRandom(42)).
 */
export const createSeededRandom = (seed) => {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

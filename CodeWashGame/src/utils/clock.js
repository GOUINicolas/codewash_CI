/**
 * Injectable clock (DEBT-007).
 *
 * Game code reads the time through now() / todayISO() instead of Date.now()
 * and new Date(), so tests can freeze it with setClock().
 */

let clock = () => Date.now();

/** Replace the clock. `fn` returns a timestamp in milliseconds. */
export const setClock = (fn) => {
    if (typeof fn !== 'function') throw new TypeError('clock must be a function');
    clock = fn;
};

/** Restore the real clock. */
export const resetClock = () => {
    clock = () => Date.now();
};

/** Current timestamp in milliseconds. */
export const now = () => clock();

/** Current UTC date as YYYY-MM-DD (same format the save data uses). */
export const todayISO = () => new Date(clock()).toISOString().split('T')[0];

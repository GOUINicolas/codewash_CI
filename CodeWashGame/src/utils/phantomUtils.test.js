import { describe, expect, it } from 'vitest';
import { computeSpawnDelay, MAX_COOLDOWN_MS, MIN_COOLDOWN_MS } from './phantomUtils';

const JITTER = MAX_COOLDOWN_MS - MIN_COOLDOWN_MS;

describe('computeSpawnDelay', () => {
  it('first spawn ever: only the random jitter', () => {
    expect(computeSpawnDelay(0, 10 * MAX_COOLDOWN_MS, 0)).toBe(0);
    expect(computeSpawnDelay(0, 10 * MAX_COOLDOWN_MS, 0.5)).toBe(JITTER / 2);
  });

  it('cooldown exactly over: only the jitter', () => {
    expect(computeSpawnDelay(1000, 1000 + MIN_COOLDOWN_MS, 0.25)).toBe(JITTER / 4);
  });

  it('cooldown still running: remaining time plus jitter', () => {
    const last = 1_000_000;
    expect(computeSpawnDelay(last, last + 60_000, 0)).toBe(MIN_COOLDOWN_MS - 60_000);
    expect(computeSpawnDelay(last, last + 60_000, 0.5)).toBe(MIN_COOLDOWN_MS - 60_000 + JITTER / 2);
  });
});

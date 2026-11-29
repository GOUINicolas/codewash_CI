import { afterEach, describe, expect, it, vi } from 'vitest';
import { now, resetClock, setClock, todayISO } from './clock';

afterEach(() => {
  resetClock();
  vi.useRealTimers();
});

describe('clock', () => {
  it('reads Date.now by default (works with fake timers)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-02T03:04:05Z'));
    expect(now()).toBe(Date.parse('2026-01-02T03:04:05Z'));
    expect(todayISO()).toBe('2026-01-02');
  });

  it('can be replaced and reset', () => {
    setClock(() => Date.parse('2030-12-31T23:59:59Z'));
    expect(todayISO()).toBe('2030-12-31');
    expect(now()).toBe(Date.parse('2030-12-31T23:59:59Z'));
    resetClock();
    expect(Math.abs(now() - Date.now())).toBeLessThan(1000);
  });

  it('rejects a non-function clock', () => {
    expect(() => setClock('noon')).toThrow(TypeError);
  });
});

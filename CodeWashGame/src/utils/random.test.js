import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createSeededRandom,
  pick,
  random,
  randomIndex,
  randomInt,
  resetRandomSource,
  setRandomSource,
  shuffle,
} from './random';

afterEach(() => {
  resetRandomSource();
  vi.restoreAllMocks();
});

const fixed = (value) => setRandomSource(() => value);

describe('random source', () => {
  it('uses Math.random by default (and honours spies on it)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.42);
    expect(random()).toBe(0.42);
  });

  it('can be replaced and reset', () => {
    fixed(0.3);
    expect(random()).toBe(0.3);
    resetRandomSource();
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    expect(random()).toBe(0.9);
  });

  it('rejects a non-function source', () => {
    expect(() => setRandomSource(42)).toThrow(TypeError);
  });
});

describe('helpers', () => {
  it('randomIndex maps [0,1) onto [0,n)', () => {
    fixed(0);
    expect(randomIndex(5)).toBe(0);
    fixed(0.999999);
    expect(randomIndex(5)).toBe(4);
  });

  it('randomInt is inclusive on both ends', () => {
    fixed(0);
    expect(randomInt(3, 7)).toBe(3);
    fixed(0.999999);
    expect(randomInt(3, 7)).toBe(7);
  });

  it('pick returns an element of the array', () => {
    fixed(0.5);
    expect(pick(['a', 'b', 'c', 'd'])).toBe('c');
  });

  it('shuffle returns a new array with the same elements', () => {
    setRandomSource(createSeededRandom(1));
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input);
    expect(out).not.toBe(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(input);
  });
});

describe('createSeededRandom', () => {
  it('is deterministic for a seed', () => {
    const a = createSeededRandom(42);
    const b = createSeededRandom(42);
    const seqA = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(seqA);
  });

  it('differs between seeds and stays in [0, 1)', () => {
    const a = createSeededRandom(1);
    const b = createSeededRandom(2);
    expect(a()).not.toBe(b());
    for (let i = 0; i < 1000; i += 1) {
      const v = a();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('makes game helpers reproducible', () => {
    setRandomSource(createSeededRandom(7));
    const first = [randomInt(1, 100), randomInt(1, 100)];
    setRandomSource(createSeededRandom(7));
    expect([randomInt(1, 100), randomInt(1, 100)]).toEqual(first);
  });
});

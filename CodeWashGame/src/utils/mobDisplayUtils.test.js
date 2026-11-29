import { afterEach, describe, expect, it, vi } from 'vitest';
import { AURA_ADJECTIVES, generateMobWithAura, getRandomAura } from './mobDisplayUtils';

/**
 * Characterization tests for mobDisplayUtils.js (DEBT-002).
 * Aura order: rainbow, frost, shadow, lava, gradient, sparkle, plasma, nature.
 */

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getRandomAura', () => {
  it.each([
    [0, 'rainbow'],
    [0.125, 'frost'],
    [0.5, 'gradient'],
    [0.999999, 'nature'],
  ])('Math.random() = %s gives %s', (value, aura) => {
    vi.spyOn(Math, 'random').mockReturnValue(value);
    expect(getRandomAura()).toBe(aura);
  });

  it('always returns an aura that has an adjective', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(Object.keys(AURA_ADJECTIVES)).toContain(getRandomAura());
    }
  });
});

describe('generateMobWithAura', () => {
  it('prefixes the display name with the aura adjective', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.125);
    expect(generateMobWithAura('Zombie', 'zombie.png')).toEqual({
      mobName: 'Zombie',
      mobSrc: 'zombie.png',
      aura: 'frost',
      displayName: 'Frozen Zombie',
    });
  });
});

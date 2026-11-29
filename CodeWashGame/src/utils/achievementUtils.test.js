import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACHIEVEMENTS } from '../constants/achievements';
import {
  addUniqueToArray,
  getAchievementDisplayName,
  getCurrentTier,
  getDefaultStats,
  getNewlyUnlockedAchievements,
  getNewTierAchievements,
  getNextTier,
  getTierProgress,
  isAchievementUnlocked,
  recordLoginDate,
} from './achievementUtils';

/**
 * Characterization tests for achievementUtils.js (DEBT-002).
 * Expected values come from running the code. See gameUtils.test.js.
 */

const stats = (overrides = {}) => ({ ...getDefaultStats(), ...overrides });
const skills = { reading: { level: 50 }, math: { level: 60 }, writing: { level: 30 } };

afterEach(() => {
  vi.useRealTimers();
});

describe('getDefaultStats', () => {
  it('returns a zeroed stats object', () => {
    expect(getDefaultStats()).toEqual({
      phantomsCaught: 0,
      totalMobsDefeated: 0,
      totalBossesDefeated: 0,
      totalMinibossesDefeated: 0,
      totalDeaths: 0,
      uniqueMobsDefeated: [],
      uniqueBossesDefeated: [],
      uniqueMinibossesDefeated: [],
      themeChanges: 0,
      borderChanges: 0,
      battlesThisSession: 0,
      loginDates: [],
      perfectMemoryGames: 0,
      achievementsUnlocked: [],
    });
  });

  it('returns a fresh object on every call', () => {
    const first = getDefaultStats();
    first.uniqueMobsDefeated.push('Zombie');
    expect(getDefaultStats().uniqueMobsDefeated).toEqual([]);
  });
});

describe('ACHIEVEMENTS catalogue', () => {
  it('contains 19 achievements', () => {
    expect(Object.keys(ACHIEVEMENTS)).toHaveLength(19);
  });
});

describe('isAchievementUnlocked', () => {
  it('is false for an unknown achievement', () => {
    expect(isAchievementUnlocked('nope', stats(), skills)).toBe(false);
  });

  it('tiered: unlocked once the first tier level is reached', () => {
    expect(isAchievementUnlocked('phantom_hunter', stats({ phantomsCaught: 4 }), {})).toBe(false);
    expect(isAchievementUnlocked('phantom_hunter', stats({ phantomsCaught: 5 }), {})).toBe(true);
  });

  it('tiered: combined levels sum all skill levels', () => {
    expect(isAchievementUnlocked('combined_levels', stats(), skills)).toBe(true);
    expect(
      isAchievementUnlocked('combined_levels', stats(), { reading: { level: 1 }, math: { level: 1 } }),
    ).toBe(false);
  });

  it('one-time: first_steps needs one mob defeated', () => {
    expect(isAchievementUnlocked('first_steps', stats(), skills)).toBe(false);
    expect(isAchievementUnlocked('first_steps', stats({ totalMobsDefeated: 1 }), skills)).toBe(true);
  });

  it('one-time: speed_demon needs 10 battles in the session', () => {
    expect(isAchievementUnlocked('speed_demon', stats({ battlesThisSession: 9 }), skills)).toBe(false);
    expect(isAchievementUnlocked('speed_demon', stats({ battlesThisSession: 10 }), skills)).toBe(true);
  });

  it('one-time: ouch needs one death', () => {
    expect(isAchievementUnlocked('ouch', stats(), skills)).toBe(false);
    expect(isAchievementUnlocked('ouch', stats({ totalDeaths: 1 }), skills)).toBe(true);
  });

  // KNOWN BUG, frozen on purpose: Math.min() of an empty list is Infinity, so a
  // player with no skills object unlocks the top "Jack of All Trades" tier.
  // Fix it in a dedicated PR and flip these expectations at the same time.
  it('BUG: skill_mastery is unlocked when there are no skills at all', () => {
    expect(isAchievementUnlocked('skill_mastery', stats(), {})).toBe(true);
    expect(getCurrentTier('skill_mastery', stats(), {})).toBe(7);
    expect(getTierProgress('skill_mastery', stats(), {})).toBe(100);
  });

  it('with default stats and low skills, nothing is unlocked', () => {
    const lowSkills = { reading: { level: 1 }, math: { level: 1 } };
    const unlocked = Object.keys(ACHIEVEMENTS).filter((id) =>
      isAchievementUnlocked(id, stats(), lowSkills),
    );
    expect(unlocked).toEqual([]);
  });
});

describe('getCurrentTier', () => {
  it.each([
    [0, -1],
    [4, -1],
    [5, 0],
    [9, 0],
    [10, 1],
    [100, 7],
    [500, 7],
  ])('phantoms caught %i gives tier index %i', (phantomsCaught, expected) => {
    expect(getCurrentTier('phantom_hunter', stats({ phantomsCaught }), {})).toBe(expected);
  });

  it('is -1 for a one-time achievement', () => {
    expect(getCurrentTier('first_steps', stats(), {})).toBe(-1);
  });

  it('is -1 for an unknown achievement', () => {
    expect(getCurrentTier('nope', stats(), {})).toBe(-1);
  });

  it.each([
    [99, -1],
    [100, 0],
    [250, 1],
  ])('combined level %i gives tier index %i', (level, expected) => {
    expect(getCurrentTier('combined_levels', stats(), { only: { level } })).toBe(expected);
  });
});

describe('getNextTier', () => {
  it('returns the first tier when none is reached', () => {
    expect(getNextTier('phantom_hunter', stats(), {})).toEqual({
      level: 5,
      tierName: 'Bronze Ghost Buster',
    });
  });

  it('returns the following tier', () => {
    expect(getNextTier('phantom_hunter', stats({ phantomsCaught: 5 }), {})).toEqual({
      level: 10,
      tierName: 'Silver Ghost Buster',
    });
  });

  it('returns null at the maximum tier', () => {
    expect(getNextTier('phantom_hunter', stats({ phantomsCaught: 100 }), {})).toBeNull();
  });

  it('returns null for a one-time achievement', () => {
    expect(getNextTier('first_steps', stats(), {})).toBeNull();
  });
});

describe('getTierProgress', () => {
  it.each([
    [0, 0],
    [2, 40],
    [5, 0],
    [7, 40],
    [10, 0],
    [12, 40],
    [100, 100],
  ])('phantoms caught %i gives %i%%', (phantomsCaught, expected) => {
    expect(getTierProgress('phantom_hunter', stats({ phantomsCaught }), {})).toBe(expected);
  });

  it('is 0 for a one-time or unknown achievement', () => {
    expect(getTierProgress('first_steps', stats(), {})).toBe(0);
    expect(getTierProgress('nope', stats(), {})).toBe(0);
  });
});

describe('getNewlyUnlockedAchievements', () => {
  it('lists what changed from locked to unlocked', () => {
    const before = stats();
    const after = stats({ totalMobsDefeated: 1, themeChanges: 1 });
    expect(getNewlyUnlockedAchievements(before, after, skills, skills)).toEqual([
      'first_steps',
      'fashion_forward',
    ]);
  });

  it('is empty when nothing changed', () => {
    expect(getNewlyUnlockedAchievements(stats(), stats(), skills, skills)).toEqual([]);
  });
});

describe('getNewTierAchievements', () => {
  it('reports a tiered achievement that moved up', () => {
    const before = stats({ phantomsCaught: 4 });
    const after = stats({ phantomsCaught: 5 });
    expect(getNewTierAchievements(before, after, skills, skills)).toEqual([
      { achievementId: 'phantom_hunter', tierIndex: 0 },
    ]);
  });

  it('is empty when no tier changed', () => {
    const same = stats({ phantomsCaught: 6 });
    expect(getNewTierAchievements(same, same, skills, skills)).toEqual([]);
  });
});

describe('addUniqueToArray', () => {
  it('appends a new value without mutating the input', () => {
    const input = ['a'];
    expect(addUniqueToArray(input, 'b')).toEqual(['a', 'b']);
    expect(input).toEqual(['a']);
  });

  it('returns the same array when the value exists', () => {
    const input = ['a'];
    expect(addUniqueToArray(input, 'a')).toBe(input);
  });
});

describe('recordLoginDate', () => {
  it('adds today (UTC date) to an empty list', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T10:00:00Z'));
    expect(recordLoginDate([])).toEqual(['2026-01-15']);
  });

  it('does not add the same day twice', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T10:00:00Z'));
    const dates = ['2026-01-15'];
    expect(recordLoginDate(dates)).toBe(dates);
  });

  it('appends a new day after earlier ones', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T10:00:00Z'));
    expect(recordLoginDate(['2026-01-14'])).toEqual(['2026-01-14', '2026-01-15']);
  });

  // Frozen on purpose: the date comes from toISOString(), i.e. UTC, not from the
  // player's local day. A login at 00:30 in Paris (UTC+1) is recorded as the
  // previous day. Fix together with the clock injection (DEBT-007).
  it('uses the UTC day, not the local day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T23:30:00Z'));
    expect(recordLoginDate([])).toEqual(['2026-01-15']);
  });
});

describe('getAchievementDisplayName', () => {
  it('shows the base name before the first tier', () => {
    expect(getAchievementDisplayName('phantom_hunter', stats(), {})).toBe('Ghost Buster');
  });

  it('shows the current tier name once reached', () => {
    expect(getAchievementDisplayName('phantom_hunter', stats({ phantomsCaught: 10 }), {})).toBe(
      'Silver Ghost Buster',
    );
  });

  it('shows the name of a one-time achievement', () => {
    expect(getAchievementDisplayName('first_steps', stats(), {})).toBe('First Steps');
  });

  it('is an empty string for an unknown achievement', () => {
    expect(getAchievementDisplayName('zzz', stats(), {})).toBe('');
  });
});


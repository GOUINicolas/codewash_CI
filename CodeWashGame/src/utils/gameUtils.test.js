import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BOSS_MOBS,
  FRIENDLY_MOBS,
  HOSTILE_MOBS,
  MINIBOSS_MOBS,
} from '../constants/gameData';
import {
  calculateDamage,
  calculateMobHealth,
  calculateXPReward,
  calculateXPToLevel,
  generateMathProblem,
  getDifficultyMultiplier,
  getEncounterType,
  getExpectedDifficulty,
  getItemsForLength,
  getMobForSkill,
  getRandomBoss,
  getRandomFriendlyMob,
  getRandomMiniboss,
  getRandomMob,
  getReadingWord,
  getWordForDifficulty,
} from './gameUtils';

/**
 * Characterization tests for gameUtils.js (DEBT-002).
 *
 * They freeze what the code does TODAY. The expected values were produced by
 * running the functions, not by reading a specification. If a test fails after
 * a refactor, behaviour changed: fix the refactor, or update the test on
 * purpose and say why in the PR.
 *
 * Randomness is controlled by mocking Math.random (DEBT-007 will replace this
 * with an injectable random source).
 */

const mockRandom = (value) => vi.spyOn(Math, 'random').mockReturnValue(value);
const FIRST = 0;
const LAST = 0.999999;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getEncounterType', () => {
  it.each([
    [1, 'hostile'],
    [9, 'hostile'],
    [10, 'miniboss'],
    [11, 'hostile'],
    [19, 'hostile'],
    [20, 'boss'],
    [21, 'hostile'],
    [30, 'miniboss'],
    [40, 'boss'],
    [41, 'hostile'],
  ])('level %i is %s', (level, expected) => {
    expect(getEncounterType(level)).toBe(expected);
  });
});

describe('difficulty maths', () => {
  it('multiplier is 3^(difficulty - 1)', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(getDifficultyMultiplier)).toEqual([
      1, 3, 9, 27, 81, 243, 729,
    ]);
  });

  it('damage ignores the player level', () => {
    expect(calculateDamage(1, 1)).toBe(12);
    expect(calculateDamage(50, 1)).toBe(12);
    expect(calculateDamage(1, 3)).toBe(108);
  });

  it('mob health is 5 hits of damage', () => {
    expect([1, 2, 3, 7].map(calculateMobHealth)).toEqual([60, 180, 540, 43740]);
  });

  it.each([
    [1, 1],
    [20, 1],
    [21, 2],
    [40, 2],
    [41, 3],
    [121, 7],
    [500, 7],
  ])('expected difficulty at level %i is %i (capped at 7)', (level, expected) => {
    expect(getExpectedDifficulty(level)).toBe(expected);
  });
});

describe('XP', () => {
  it('reward without player level is 100 x multiplier', () => {
    expect([1, 2, 3].map((d) => calculateXPReward(d))).toEqual([100, 300, 900]);
  });

  it.each([
    [1, 1, 100],
    [1, 10, 136],
    [2, 1, 300],
    [1, 21, 59], // below expected difficulty: penalty applied
    [1, 41, 35],
    [2, 41, 356],
    [3, 41, 3563], // at expected difficulty: full reward
    [2, 60, 684],
    [7, 500, 2079515084365],
  ])('reward for difficulty %i at level %i is %i', (difficulty, level, expected) => {
    expect(calculateXPReward(difficulty, level)).toBe(expected);
  });

  it('XP to level without player level is 100 x multiplier', () => {
    expect([1, 2, 3].map((d) => calculateXPToLevel(d))).toEqual([100, 300, 900]);
  });

  it.each([
    [1, 1, 100],
    [1, 10, 136],
    [1, 21, 596],
    [3, 41, 3563],
    [1, 500, 2079515084365],
  ])('XP to level for difficulty %i at level %i is %i', (difficulty, level, expected) => {
    expect(calculateXPToLevel(difficulty, level)).toBe(expected);
  });

  it('XP to level ignores the played difficulty once a level is given', () => {
    expect(calculateXPToLevel(1, 41)).toBe(calculateXPToLevel(7, 41));
  });
});

describe('random mob pickers', () => {
  it('pick the first key when Math.random returns 0', () => {
    mockRandom(FIRST);
    expect(getRandomMob(null)).toBe(Object.keys(HOSTILE_MOBS)[0]);
    expect(getRandomFriendlyMob()).toBe(Object.keys(FRIENDLY_MOBS)[0]);
    expect(getRandomMiniboss()).toBe(Object.keys(MINIBOSS_MOBS)[0]);
    expect(getRandomBoss()).toBe(Object.keys(BOSS_MOBS)[0]);
  });

  it('pick the last key when Math.random is just below 1', () => {
    mockRandom(LAST);
    expect(getRandomMob(null)).toBe(Object.keys(HOSTILE_MOBS).at(-1));
    expect(getRandomFriendlyMob()).toBe(Object.keys(FRIENDLY_MOBS).at(-1));
    expect(getRandomMiniboss()).toBe(Object.keys(MINIBOSS_MOBS).at(-1));
    expect(getRandomBoss()).toBe(Object.keys(BOSS_MOBS).at(-1));
  });

  it('getRandomMob never returns the excluded mob', () => {
    const [first, second] = Object.keys(HOSTILE_MOBS);
    mockRandom(FIRST);
    expect(getRandomMob(first)).toBe(second);
  });
});

describe('getMobForSkill', () => {
  describe('cleaning skill (chests)', () => {
    it.each([
      [1, 'Chest'],
      [2, 'Trapped Chest'],
      [3, 'Barrel'],
      [4, 'Bundle'],
      [5, 'Shulker Box'],
      [6, 'Trapped Chest'],
      [10, 'Shulker Box'],
      [20, 'Ender Chest'],
      [25, 'Shulker Box'],
      [40, 'Ender Chest'],
    ])('level %i gives %s', (level, expected) => {
      expect(getMobForSkill({ id: 'cleaning' }, { level })).toBe(expected);
    });
  });

  it('returns the stored memory mob', () => {
    expect(getMobForSkill({ id: 'memory' }, { level: 3, memoryMob: 'Cat' })).toBe('Cat');
  });

  it('draws a friendly mob when no memory mob is stored', () => {
    mockRandom(FIRST);
    expect(getMobForSkill({ id: 'memory' }, { level: 3 })).toBe(
      Object.keys(FRIENDLY_MOBS)[0],
    );
  });

  it('returns the stored boss at level 20', () => {
    expect(getMobForSkill({ id: 'math' }, { level: 20, currentBoss: 'Wither' })).toBe('Wither');
  });

  it('draws a boss at level 20 when none is stored', () => {
    mockRandom(FIRST);
    expect(getMobForSkill({ id: 'math' }, { level: 20 })).toBe(Object.keys(BOSS_MOBS)[0]);
  });

  it('returns the stored miniboss at level 10', () => {
    expect(getMobForSkill({ id: 'math' }, { level: 10, currentMiniboss: 'Warden' })).toBe(
      'Warden',
    );
  });

  it('draws a miniboss at level 10 when none is stored', () => {
    mockRandom(FIRST);
    expect(getMobForSkill({ id: 'math' }, { level: 10 })).toBe(
      Object.keys(MINIBOSS_MOBS)[0],
    );
  });

  it('returns the stored hostile mob of each combat skill', () => {
    expect(getMobForSkill({ id: 'reading' }, { level: 3, readingMob: 'Creeper' })).toBe('Creeper');
    expect(getMobForSkill({ id: 'math' }, { level: 3, mathMob: 'Spider' })).toBe('Spider');
    expect(getMobForSkill({ id: 'writing' }, { level: 3, writingMob: 'Husk' })).toBe('Husk');
    expect(getMobForSkill({ id: 'patterns' }, { level: 3, patternMob: 'Blaze' })).toBe('Blaze');
  });

  it('draws a hostile mob when a combat skill has none stored', () => {
    mockRandom(FIRST);
    expect(getMobForSkill({ id: 'reading' }, { level: 3 })).toBe(Object.keys(HOSTILE_MOBS)[0]);
  });

  it('other skills keep a valid current mob', () => {
    const valid = Object.keys(HOSTILE_MOBS)[1];
    expect(getMobForSkill({ id: 'other' }, { level: 3, currentMob: valid })).toBe(valid);
  });

  it('other skills replace an invalid current mob with a random hostile one', () => {
    mockRandom(FIRST);
    expect(getMobForSkill({ id: 'other' }, { level: 3, currentMob: 'NotAMob' })).toBe(
      Object.keys(HOSTILE_MOBS)[0],
    );
  });
});

describe('getReadingWord', () => {
  it('picks the first word of each pool when Math.random returns 0', () => {
    mockRandom(FIRST);
    expect([1, 2, 3].map(getReadingWord)).toEqual(['CAT', 'BOOK', 'APPLE']);
  });

  it('difficulty 7 uses the funny long words', () => {
    mockRandom(FIRST);
    expect(getReadingWord(7)).toBe('ANTIDISESTABLISHMENTARIANISM');
  });

  it('falls back to difficulty 1 for an unknown difficulty', () => {
    mockRandom(FIRST);
    expect(getReadingWord(99)).toBe('CAT');
  });
});

describe('generateMathProblem', () => {
  it('easy problems are built from Math.random', () => {
    mockRandom(FIRST);
    expect(generateMathProblem(1)).toEqual({
      type: 'math',
      question: '0 + 0 = ?',
      answer: '0',
    });
  });

  it('difficulty 7 picks a fixed nightmare expression', () => {
    mockRandom(FIRST);
    expect(generateMathProblem(7)).toEqual({
      type: 'math',
      question: '((25 - 10) × 4 + 18) ÷ 2 - 7 = ?',
      answer: '32',
      isNightmare: true,
    });
  });

  it('falls back to difficulty 1 for an unknown difficulty', () => {
    mockRandom(FIRST);
    expect(generateMathProblem(99)).toEqual(generateMathProblem(1));
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    'difficulty %i always returns a well-formed problem',
    (difficulty) => {
      for (let i = 0; i < 100; i += 1) {
        const problem = generateMathProblem(difficulty);
        expect(problem.type).toBe('math');
        expect(problem.question.endsWith(' = ?')).toBe(true);
        expect(typeof problem.answer).toBe('string');
        expect(problem.answer).not.toBe('');
      }
    },
  );
});

describe('getWordForDifficulty', () => {
  it('returns the first word of the pool for difficulty 1', () => {
    mockRandom(FIRST);
    expect(getWordForDifficulty(1)).toEqual({
      word: 'ALLAY',
      displayName: 'Allay',
      image: 'assets/mobs/friendly/allay.gif',
    });
  });

  it('returns the first word of the pool for difficulty 3', () => {
    mockRandom(FIRST);
    expect(getWordForDifficulty(3)).toEqual({
      word: 'CHICKEN',
      displayName: 'Chicken',
      image: 'assets/mobs/friendly/chicken.png',
    });
  });

  it.each([5, 6, 7, 10])('difficulty %i uses the hardest pool', (difficulty) => {
    mockRandom(FIRST);
    expect(getWordForDifficulty(difficulty).word).toBe('ARMADILLO');
  });
});

describe('getItemsForLength', () => {
  it.each([
    [5, 'ALLAY'],
    [8, 'NAUTILUS'],
    [12, 'COPPERGOLEM'],
  ])('returns a single word of length %i', (length, expected) => {
    mockRandom(FIRST);
    const result = getItemsForLength(length);
    expect(result.combinedAnswer).toBe(expected);
    expect(result.items).toEqual([{ word: expected, length }]);
    expect(result.images).toHaveLength(1);
  });

  it.each([1, 2, 3])('falls back to the closest word (CAT) for length %i', (length) => {
    mockRandom(FIRST);
    expect(getItemsForLength(length).combinedAnswer).toBe('CAT');
  });

  it('falls back to the longest word for a very large length', () => {
    mockRandom(FIRST);
    const result = getItemsForLength(40);
    expect(result.combinedAnswer).toBe('WITHERSKELETON');
    expect(result.items[0].length).toBe(15);
  });
});


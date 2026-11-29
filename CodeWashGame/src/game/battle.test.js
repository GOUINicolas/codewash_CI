import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SKILL_DATA } from '../constants/gameData';
import { getDefaultStats } from '../utils/achievementUtils';
import { createSeededRandom, resetRandomSource, setRandomSource } from '../utils/random';
import {
  applyDeathPenalty,
  applyParentPrivileges,
  computeHit,
  generateChallenge,
  getAuraForSkill,
  getBattleDifficulty,
  getCarouselItems,
  getUnlockedBadges,
  healBoss,
  incrementStat,
  recordDefeat,
  resolveHit,
  withDifficulty,
} from './battle';

/**
 * Tests for the battle rules extracted from App.jsx (DEBT-004).
 * Reference numbers (from gameUtils): at level 1 / difficulty 1 a mob has
 * 60 HP, a hit deals 12, a mob is worth 100 XP and a level needs 100 XP.
 */

beforeEach(() => setRandomSource(createSeededRandom(3)));
afterEach(() => resetRandomSource());

const baseSkill = (overrides = {}) => ({
  level: 1,
  xp: 0,
  difficulty: 1,
  earnedBadges: [],
  mobHealth: 60,
  mobMaxHealth: 60,
  lostLevel: false,
  recoveryDifficulty: null,
  currentMob: 'Zombie',
  currentMiniboss: 'Ravager',
  currentBoss: 'Wither',
  mathMob: 'Zombie',
  mathMobAura: 'frost',
  currentMinibossAura: 'lava',
  currentBossAura: 'shadow',
  ...overrides,
});

describe('generateChallenge', () => {
  it('math delegates to the math generator', () => {
    const c = generateChallenge('math', 1);
    expect(c).toHaveProperty('question');
    expect(c).toHaveProperty('answer');
  });

  it('reading asks to read a word, answer is the word', () => {
    const c = generateChallenge('reading', 1);
    expect(c.type).toBe('reading');
    expect(c.answer).toBe(c.question);
  });

  it('writing answer is the upper-cased display name', () => {
    const c = generateChallenge('writing', 1);
    expect(c.question).toBe('Spell it!');
    expect(c.answer).toBe(c.displayName.toUpperCase());
    expect(c.images).toHaveLength(1);
  });

  it.each([
    ['patterns', { type: 'patterns', question: 'Simon Says!', answer: 'WIN' }],
    ['memory', { type: 'memory', question: 'Find Pairs!', answer: 'WIN' }],
    ['manual', { type: 'manual', question: 'Task Complete?', answer: 'yes' }],
    [undefined, { type: 'manual', question: 'Task Complete?', answer: 'yes' }],
  ])('%s gives a fixed challenge', (type, expected) => {
    expect(generateChallenge(type, 1)).toEqual(expected);
  });
});

describe('getBattleDifficulty', () => {
  it('is the skill difficulty for normal mobs and bosses', () => {
    expect(getBattleDifficulty(1, 3)).toBe(3);
    expect(getBattleDifficulty(20, 3)).toBe(3);
  });

  it('is difficulty + 1 (max 7) for minibosses', () => {
    expect(getBattleDifficulty(10, 3)).toBe(4);
    expect(getBattleDifficulty(10, 7)).toBe(7);
  });
});

describe('getAuraForSkill', () => {
  it('memory and cleaning have no aura', () => {
    expect(getAuraForSkill('memory', baseSkill())).toBeNull();
    expect(getAuraForSkill('cleaning', baseSkill())).toBeNull();
  });

  it('boss and miniboss auras win over the skill aura', () => {
    expect(getAuraForSkill('math', baseSkill({ level: 20 }))).toBe('shadow');
    expect(getAuraForSkill('math', baseSkill({ level: 10 }))).toBe('lava');
  });

  it('normal mobs use the skill aura', () => {
    expect(getAuraForSkill('math', baseSkill())).toBe('frost');
    expect(getAuraForSkill('reading', baseSkill())).toBeNull();
    expect(getAuraForSkill('unknown', baseSkill())).toBeNull();
  });
});

describe('getUnlockedBadges', () => {
  it('maps tiers to badge names, deduplicated, with Star at level 180', () => {
    const skills = {
      a: { level: 1, earnedBadges: [1, 2] },
      b: { level: 180, earnedBadges: [2, 8, 9, 0] },
      c: { level: 5 },
    };
    expect(getUnlockedBadges(skills)).toEqual(['Wood', 'Stone', 'Obsidian', 'Star']);
  });
});

describe('getCarouselItems', () => {
  it('returns 7 items around the selection and wraps both ways', () => {
    const data = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const items = getCarouselItems(0, data);
    expect(items.map((i) => i.offset)).toEqual([-3, -2, -1, 0, 1, 2, 3]);
    expect(items.map((i) => i.id)).toEqual(['a', 'b', 'c', 'a', 'b', 'c', 'a']);
    expect(items.map((i) => i.key)).toEqual([-3, -2, -1, 0, 1, 2, 3]);
  });

  it('works with the real skill list', () => {
    expect(getCarouselItems(5, SKILL_DATA)[3].id).toBe(SKILL_DATA[5 % SKILL_DATA.length].id);
  });
});

describe('simple transitions', () => {
  it('withDifficulty spawns a full-health mob', () => {
    expect(withDifficulty(baseSkill({ mobHealth: 3 }), 2)).toMatchObject({ difficulty: 2, mobHealth: 180, mobMaxHealth: 180 });
  });

  it('healBoss restores full health', () => {
    expect(healBoss(baseSkill({ mobHealth: 1 })).mobHealth).toBe(60);
  });

  it('applyDeathPenalty loses a level and lowers the suggested difficulty', () => {
    expect(applyDeathPenalty(baseSkill({ level: 5, difficulty: 3 }))).toMatchObject({ level: 4, lostLevel: true, recoveryDifficulty: 2 });
  });

  it('applyDeathPenalty never goes below level 1', () => {
    expect(applyDeathPenalty(baseSkill({ difficulty: undefined }))).toMatchObject({ level: 1, lostLevel: false, recoveryDifficulty: 1 });
  });

  it('applyParentPrivileges maxes every skill', () => {
    const out = applyParentPrivileges({ a: baseSkill(), b: baseSkill() }, { level: 200, difficulty: 7, badges: [1, 2] });
    expect(Object.keys(out)).toEqual(['a', 'b']);
    expect(out.a).toMatchObject({ level: 200, difficulty: 7, earnedBadges: [1, 2] });
    expect(out.a.mobHealth).toBe(out.a.mobMaxHealth);
  });
});

describe('stats', () => {
  it('incrementStat treats missing values as 0', () => {
    expect(incrementStat({}, 'x')).toEqual({ x: 1 });
    expect(incrementStat({ x: 4 }, 'x')).toEqual({ x: 5 });
  });

  it.each([
    ['hostile', 'totalMobsDefeated', 'uniqueMobsDefeated', 'Zombie'],
    ['miniboss', 'totalMinibossesDefeated', 'uniqueMinibossesDefeated', 'Ravager'],
    ['boss', 'totalBossesDefeated', 'uniqueBossesDefeated', 'Wither'],
  ])('recordDefeat for a %s', (type, total, unique, name) => {
    const first = recordDefeat(getDefaultStats(), type, baseSkill());
    const second = recordDefeat(first, type, baseSkill());
    expect(second[total]).toBe(2);
    expect(second[unique]).toEqual([name]);
    expect(second.battlesThisSession).toBe(2);
  });

  it('recordDefeat tolerates stats missing fields', () => {
    expect(recordDefeat({}, 'hostile', baseSkill())).toEqual({
      battlesThisSession: 1, totalMobsDefeated: 1, uniqueMobsDefeated: ['Zombie'],
    });
  });
});

describe('computeHit', () => {
  it('normal hit', () => {
    expect(computeHit('math', baseSkill())).toEqual({
      damage: 12, actualDamage: 12, isInstantDefeat: false, willDefeat: false, totalXPReward: 100,
    });
  });

  it('cleaning, memory and minibosses die in one hit', () => {
    expect(computeHit('cleaning', baseSkill()).actualDamage).toBe(60);
    expect(computeHit('memory', baseSkill()).willDefeat).toBe(true);
    expect(computeHit('math', baseSkill({ level: 10 })).isInstantDefeat).toBe(true);
  });

  it('cleaning is never a miniboss fight but still dies instantly', () => {
    expect(computeHit('cleaning', baseSkill({ level: 10 })).isInstantDefeat).toBe(true);
  });
});

describe('resolveHit', () => {
  it('non-lethal hit: damage and a share of the XP', () => {
    const skill = baseSkill();
    const { skill: next, events } = resolveHit('math', skill, computeHit('math', skill));
    expect(next).toMatchObject({ mobHealth: 48, xp: 20, level: 1 });
    expect(events).toEqual({ defeated: false, encounterType: 'hostile', levelRestored: false, leveledUp: false, badgeLevels: [] });
    expect(skill.mobHealth).toBe(60); // input not mutated
  });

  it('lethal hit: full XP, level up, fresh mob', () => {
    const skill = baseSkill({ mobHealth: 12, xp: 80 });
    const { skill: next, events } = resolveHit('math', skill, computeHit('math', skill));
    expect(events).toMatchObject({ defeated: true, leveledUp: true });
    expect(next.level).toBe(2);
    expect(next.xp).toBe(0);
    expect(next.mobHealth).toBe(60);
    expect(next.mobMaxHealth).toBe(60);
    expect(next.mathMob).toBeTruthy();
  });

  it('a full fight gives exactly the mob XP', () => {
    let skill = baseSkill({ xp: 0 });
    let events;
    for (let i = 0; i < 5; i += 1) {
      ({ skill, events } = resolveHit('math', skill, computeHit('math', skill)));
    }
    expect(events.defeated).toBe(true);
    expect(skill.level).toBe(2);
    expect(skill.xp).toBe(0);
  });

  it('victory restores a level lost on death', () => {
    const skill = baseSkill({ level: 3, lostLevel: true, recoveryDifficulty: 1, mobHealth: 1 });
    const { skill: next, events } = resolveHit('math', skill, computeHit('math', skill));
    expect(events.levelRestored).toBe(true);
    expect(next.level).toBeGreaterThanOrEqual(4);
    expect(next).toMatchObject({ lostLevel: false, recoveryDifficulty: null });
  });

  it('leaving a boss level raises difficulty and awards the badge once', () => {
    const skill = baseSkill({ level: 20, xp: 1000, mobHealth: 1 });
    const { skill: next, events } = resolveHit('math', skill, computeHit('math', skill));
    expect(events.encounterType).toBe('boss');
    expect(events.badgeLevels).toEqual([20]);
    expect(next.difficulty).toBe(2);
    expect(next.earnedBadges).toEqual([1]);
    expect(next.currentBoss).toBeTruthy();

    const again = resolveHit('math', { ...skill, earnedBadges: [1] }, computeHit('math', skill));
    expect(again.events.badgeLevels).toEqual([]);
  });

  it('difficulty is capped at 7', () => {
    const skill = baseSkill({ level: 20, difficulty: 7, xp: 1e9, mobHealth: 1 });
    expect(resolveHit('math', skill, computeHit('math', skill)).skill.difficulty).toBe(7);
  });

  it('cleaning never gains difficulty or badges', () => {
    const skill = baseSkill({ level: 20, xp: 1e9, mobHealth: 1 });
    const { skill: next, events } = resolveHit('cleaning', skill, computeHit('cleaning', skill));
    expect(next.difficulty).toBe(1);
    expect(events.badgeLevels).toEqual([]);
  });

  it('miniboss defeat re-rolls the miniboss', () => {
    const skill = baseSkill({ level: 10 });
    const { skill: next, events } = resolveHit('reading', skill, computeHit('reading', skill));
    expect(events).toMatchObject({ defeated: true, encounterType: 'miniboss' });
    expect(next.currentMinibossAura).toBeTruthy();
    expect(next.readingMob).toBeTruthy();
  });

  it('memory and patterns get new display mobs on victory', () => {
    const memory = resolveHit('memory', baseSkill(), computeHit('memory', baseSkill())).skill;
    expect(memory.memoryMob).toBeTruthy();
    const patterns = resolveHit('patterns', baseSkill({ mobHealth: 1 }), computeHit('patterns', baseSkill({ mobHealth: 1 }))).skill;
    expect(patterns.patternMob).toBeTruthy();
    expect(patterns.patternMobAura).toBeTruthy();
  });

  it('defaults a missing difficulty to 1', () => {
    const skill = baseSkill({ difficulty: undefined, earnedBadges: undefined });
    const { skill: next } = resolveHit('math', skill, computeHit('math', skill));
    expect(next.difficulty).toBe(1);
    expect(next.earnedBadges).toEqual([]);
  });

  it('is reproducible with a seed', () => {
    const skill = baseSkill({ mobHealth: 1 });
    setRandomSource(createSeededRandom(9));
    const a = resolveHit('math', skill, computeHit('math', skill));
    setRandomSource(createSeededRandom(9));
    expect(resolveHit('math', skill, computeHit('math', skill))).toEqual(a);
  });
});

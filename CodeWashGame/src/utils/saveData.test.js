import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SKILL_DATA } from '../constants/gameData';
import { getDefaultStats } from './achievementUtils';
import { createSeededRandom, resetRandomSource, setRandomSource } from './random';
import {
  createDefaultSkills,
  DEFAULT_THEME,
  migrateSkill,
  profileSummaryFromSave,
  skillsFromSave,
  statsFromSave,
  summarizeLevels,
  themeFromSave,
} from './saveData';

beforeEach(() => setRandomSource(createSeededRandom(1)));
afterEach(() => resetRandomSource());

const ids = SKILL_DATA.map((s) => s.id);

describe('createDefaultSkills', () => {
  it('creates one level-1 entry per skill', () => {
    const skills = createDefaultSkills();
    expect(Object.keys(skills)).toEqual(ids);
    Object.values(skills).forEach((s) => {
      expect(s).toMatchObject({ level: 1, xp: 0, difficulty: 1, earnedBadges: [], lostLevel: false, recoveryDifficulty: null });
      expect(s.mobHealth).toBe(s.mobMaxHealth);
    });
  });

  it('only gives skill-specific mobs to their skill', () => {
    const skills = createDefaultSkills();
    expect(skills.memory.memoryMob).toBeTruthy();
    expect(skills.reading.memoryMob).toBeNull();
    expect(skills.reading.readingMob).toBeTruthy();
    expect(skills.reading.readingMobAura).toBeTruthy();
    expect(skills.math.readingMob).toBeNull();
  });

  it('is reproducible with a seeded random source', () => {
    const a = createDefaultSkills();
    setRandomSource(createSeededRandom(1));
    expect(createDefaultSkills()).toEqual(a);
  });
});

describe('migrateSkill (old saves)', () => {
  it('fills every missing field of a bare old save', () => {
    const s = migrateSkill('reading', { level: 12, xp: 3 });
    expect(s).toMatchObject({ level: 12, xp: 3, difficulty: 1, earnedBadges: [], lostLevel: false, recoveryDifficulty: null });
    expect(typeof s.mobHealth).toBe('number');
    expect(s.readingMob).toBeTruthy();
    expect(s.readingMobAura).toBeTruthy();
    expect(s.currentMiniboss).toBeTruthy();
    expect(s.currentBoss).toBeTruthy();
    expect(s.currentMinibossAura).toBeTruthy();
    expect(s.currentBossAura).toBeTruthy();
  });

  it('keeps existing values', () => {
    const existing = {
      difficulty: 4, earnedBadges: [1], mobHealth: 7, mobMaxHealth: 9, lostLevel: true,
      recoveryDifficulty: 2, mathMob: 'Zombie', mathMobAura: 'frost',
      currentMiniboss: 'Ravager', currentBoss: 'Wither', currentMinibossAura: 'lava', currentBossAura: 'plasma',
    };
    expect(migrateSkill('math', { ...existing })).toEqual(existing);
  });

  it('computes missing mob health from the saved difficulty', () => {
    const a = migrateSkill('math', { difficulty: 5 });
    const b = migrateSkill('math', { difficulty: 1 });
    expect(a.mobHealth).toBeGreaterThan(b.mobHealth);
  });

  it('does not add bosses to cleaning and memory', () => {
    expect(migrateSkill('cleaning', {}).currentBoss).toBeUndefined();
    const memory = migrateSkill('memory', {});
    expect(memory.currentMiniboss).toBeUndefined();
    expect(memory.memoryMob).toBeTruthy();
  });

  it('adds patterns mob and aura', () => {
    const s = migrateSkill('patterns', {});
    expect(s.patternMob).toBeTruthy();
    expect(s.patternMobAura).toBeTruthy();
  });

  it('adds writing mob and aura', () => {
    const s = migrateSkill('writing', {});
    expect(s.writingMob).toBeTruthy();
    expect(s.writingMobAura).toBeTruthy();
  });
});

describe('skillsFromSave', () => {
  it('returns defaults when there is no save', () => {
    expect(Object.keys(skillsFromSave(null))).toEqual(ids);
    expect(Object.keys(skillsFromSave('garbage'))).toEqual(ids);
  });

  it('reads the current format { skills, theme, stats }', () => {
    const skills = skillsFromSave({ skills: { math: { level: 9 } }, theme: 'x' });
    expect(skills.math.level).toBe(9);
    expect(skills.reading.level).toBe(1);
  });

  it('reads the oldest format (bare skills map)', () => {
    expect(skillsFromSave({ math: { level: 4 } }).math.level).toBe(4);
  });
});

describe('theme, stats, summaries', () => {
  it('theme defaults to minecraft', () => {
    expect(DEFAULT_THEME).toBe('minecraft');
    expect(themeFromSave(null)).toBe('minecraft');
    expect(themeFromSave({})).toBe('minecraft');
    expect(themeFromSave({ theme: 'kpop' })).toBe('kpop');
  });

  it('stats are merged over defaults', () => {
    expect(statsFromSave(null)).toEqual(getDefaultStats());
    expect(statsFromSave({ stats: { totalDeaths: 3 } })).toEqual({ ...getDefaultStats(), totalDeaths: 3 });
  });

  it('summarizeLevels ignores entries without a numeric level', () => {
    expect(summarizeLevels({ a: { level: 3 }, b: { level: 10 }, c: null, d: {} })).toEqual({ totalLevel: 13, highestLevel: 10 });
    expect(summarizeLevels(undefined)).toEqual({ totalLevel: 0, highestLevel: 0 });
  });

  it('profileSummaryFromSave', () => {
    expect(profileSummaryFromSave(null)).toBeNull();
    expect(profileSummaryFromSave({ skills: { a: { level: 2 } }, theme: 'spy' })).toEqual({
      totalLevel: 2, highestLevel: 2, skills: { a: { level: 2 } }, theme: 'spy',
    });
    expect(profileSummaryFromSave({ a: { level: 5 } }).theme).toBe('minecraft');
  });
});

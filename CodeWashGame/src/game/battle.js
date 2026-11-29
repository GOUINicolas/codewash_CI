/**
 * Pure battle and progression rules (DEBT-004).
 *
 * Extracted from App.jsx. These functions take state and return new state
 * plus a description of what happened (`events`); they never call React,
 * sounds or timers. App.jsx turns the events into sounds, toasts and
 * animations. Randomness goes through utils/random (DEBT-007), so results
 * are reproducible in tests.
 *
 * The order of random draws matches the original code, so a seeded run gives
 * the same mobs as before the extraction.
 */
import {
    calculateDamage,
    calculateMobHealth,
    calculateXPReward,
    calculateXPToLevel,
    generateMathProblem,
    getEncounterType,
    getRandomBoss,
    getRandomFriendlyMob,
    getRandomMiniboss,
    getRandomMob,
    getReadingWord,
    getWordForDifficulty,
} from '../utils/gameUtils';
import { getRandomAura } from '../utils/mobDisplayUtils';
import { addUniqueToArray } from '../utils/achievementUtils';

export const MAX_DIFFICULTY = 7;
export const BOSS_LEVEL_INTERVAL = 20;
export const PLAYER_MAX_HEALTH = 10;

// Badge names by tier (tier 1 = Wood)
export const BADGE_TIERS = ['Wood', 'Stone', 'Gold', 'Iron', 'Emerald', 'Diamond', 'Netherite', 'Obsidian'];
export const STAR_BADGE_LEVEL = 180;

// ---------------------------------------------------------------------------
// Challenges
// ---------------------------------------------------------------------------

/** Challenge shown to the player for a skill type at a difficulty. */
export const generateChallenge = (type, diff) => {
    if (type === 'math') return generateMathProblem(diff);
    // Patterns: Simon Says, handled in SkillCard
    if (type === 'patterns') return { type: 'patterns', question: 'Simon Says!', answer: 'WIN' };
    if (type === 'reading') {
        const word = getReadingWord(diff);
        return { type, question: word, answer: word };
    }
    if (type === 'writing') {
        const wordData = getWordForDifficulty(diff);
        // displayName in uppercase handles multi-word items with spaces
        return {
            type,
            question: 'Spell it!',
            answer: wordData.displayName.toUpperCase(),
            images: [wordData.image],
            displayName: wordData.displayName,
        };
    }
    if (type === 'memory') return { type: 'memory', question: 'Find Pairs!', answer: 'WIN' };
    // Cleaning: manual task
    return { type: 'manual', question: 'Task Complete?', answer: 'yes' };
};

/** Content difficulty for a battle: minibosses use difficulty + 1 (capped). */
export const getBattleDifficulty = (level, difficulty) =>
    (getEncounterType(level) === 'miniboss' ? Math.min(MAX_DIFFICULTY, difficulty + 1) : difficulty);

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------

const SKILL_AURA_FIELD = {
    reading: 'readingMobAura',
    math: 'mathMobAura',
    writing: 'writingMobAura',
    patterns: 'patternMobAura',
};

/** Aura of the mob the player currently faces for a skill (null if none). */
export const getAuraForSkill = (skillId, skill) => {
    if (skillId === 'memory' || skillId === 'cleaning') return null;
    const encounterType = getEncounterType(skill.level);
    if (encounterType === 'boss') return skill.currentBossAura;
    if (encounterType === 'miniboss') return skill.currentMinibossAura;
    const field = SKILL_AURA_FIELD[skillId];
    return (field && skill[field]) || null;
};

/** Badge names unlocked across all skills (drives the border cosmetics). */
export const getUnlockedBadges = (skills) => {
    const unlocked = new Set();
    Object.values(skills).forEach((skill) => {
        if (Array.isArray(skill.earnedBadges)) {
            skill.earnedBadges.forEach((tier) => {
                if (tier >= 1 && tier <= BADGE_TIERS.length) unlocked.add(BADGE_TIERS[tier - 1]);
            });
        }
        if (skill.level >= STAR_BADGE_LEVEL) unlocked.add('Star');
    });
    return Array.from(unlocked);
};

/**
 * Carousel items around the selected index: 5 visible cards (offsets -2..+2)
 * plus 2 hidden ones (+-3) for the entry/exit animation. Wraps around.
 */
export const getCarouselItems = (selectedIndex, skillData) => {
    const items = [];
    for (let i = -3; i <= 3; i += 1) {
        const idx = selectedIndex + i;
        let dataIndex = idx % skillData.length;
        if (dataIndex < 0) dataIndex += skillData.length;
        items.push({ ...skillData[dataIndex], offset: i, key: idx });
    }
    return items;
};

// ---------------------------------------------------------------------------
// Skill state transitions
// ---------------------------------------------------------------------------

/** Change a skill's difficulty and spawn a fresh mob for it. */
export const withDifficulty = (skill, difficulty) => {
    const health = calculateMobHealth(difficulty);
    return { ...skill, difficulty, mobHealth: health, mobMaxHealth: health };
};

/** Wrong answer against a boss: the boss heals fully. */
export const healBoss = (skill) => ({ ...skill, mobHealth: skill.mobMaxHealth });

/** Player died: lose one level (min 1) and suggest an easier difficulty. */
export const applyDeathPenalty = (skill) => {
    const difficulty = skill.difficulty || 1;
    return {
        ...skill,
        level: Math.max(1, skill.level - 1),
        lostLevel: skill.level > 1, // only true if a level was actually lost
        recoveryDifficulty: Math.max(1, difficulty - 1),
    };
};

/** Parent verification grants max level, difficulty and badges on every skill. */
export const applyParentPrivileges = (skills, { level, difficulty, badges }) => {
    const health = calculateMobHealth(difficulty, level);
    const updated = {};
    Object.keys(skills).forEach((id) => {
        updated[id] = {
            ...skills[id],
            level,
            difficulty,
            earnedBadges: [...badges],
            mobHealth: health,
            mobMaxHealth: health,
        };
    });
    return updated;
};

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------

/** Increment a numeric stat (missing counts as 0). */
export const incrementStat = (stats, key) => ({ ...stats, [key]: (stats[key] || 0) + 1 });

/** Stats after defeating the current enemy of `skill` in an encounter type. */
export const recordDefeat = (stats, encounterType, skill) => {
    const next = incrementStat(stats, 'battlesThisSession');
    if (encounterType === 'boss') {
        next.totalBossesDefeated = (next.totalBossesDefeated || 0) + 1;
        next.uniqueBossesDefeated = addUniqueToArray(next.uniqueBossesDefeated || [], skill.currentBoss);
    } else if (encounterType === 'miniboss') {
        next.totalMinibossesDefeated = (next.totalMinibossesDefeated || 0) + 1;
        next.uniqueMinibossesDefeated = addUniqueToArray(next.uniqueMinibossesDefeated || [], skill.currentMiniboss);
    } else {
        next.totalMobsDefeated = (next.totalMobsDefeated || 0) + 1;
        next.uniqueMobsDefeated = addUniqueToArray(next.uniqueMobsDefeated || [], skill.currentMob);
    }
    return next;
};

// ---------------------------------------------------------------------------
// Hits
// ---------------------------------------------------------------------------

/**
 * Damage dealt by a correct answer.
 * Cleaning, memory and minibosses (except for cleaning) die in one hit.
 */
export const computeHit = (skillId, skill) => {
    const difficulty = skill.difficulty || 1;
    const damage = calculateDamage(skill.level, difficulty);
    const isMiniboss = getEncounterType(skill.level) === 'miniboss' && skillId !== 'cleaning';
    const isInstantDefeat = skillId === 'cleaning' || skillId === 'memory' || isMiniboss;
    const actualDamage = isInstantDefeat ? skill.mobHealth : damage;
    return {
        damage,
        actualDamage,
        isInstantDefeat,
        willDefeat: skill.mobHealth - actualDamage <= 0,
        totalXPReward: calculateXPReward(difficulty, skill.level),
    };
};

// Mobs re-rolled for a skill when its enemy is defeated: [field, auraField]
const SKILL_STABLE_MOB = {
    reading: ['readingMob', 'readingMobAura'],
    math: ['mathMob', 'mathMobAura'],
    writing: ['writingMob', 'writingMobAura'],
};

/** New random mobs after a defeat (same draw order as the original code). */
const rerollDefeatedMobs = (skillId, skill, encounterType) => {
    const next = {};
    if (skillId === 'memory') next.memoryMob = getRandomFriendlyMob();
    if (skillId === 'patterns') {
        next.patternMob = getRandomMob(skill.currentMob);
        next.patternMobAura = getRandomAura();
    }
    const stable = SKILL_STABLE_MOB[skillId];
    if (stable) {
        const [mobField, auraField] = stable;
        next[mobField] = getRandomMob(skill[mobField]);
        next[auraField] = getRandomAura();
    }
    if (encounterType === 'miniboss') {
        next.currentMiniboss = getRandomMiniboss();
        next.currentMinibossAura = getRandomAura();
    }
    if (encounterType === 'boss') {
        next.currentBoss = getRandomBoss();
        next.currentBossAura = getRandomAura();
    }
    return next;
};

/** XP per hit and XP still owed when the mob dies (accounts for rounding). */
const splitXP = (skill, hit) => {
    const effectiveDamage = hit.isInstantDefeat ? skill.mobMaxHealth : hit.damage;
    const xpPerHit = Math.floor(hit.totalXPReward / Math.ceil(skill.mobMaxHealth / effectiveDamage));
    const hitsDealt = Math.ceil((skill.mobMaxHealth - skill.mobHealth) / effectiveDamage);
    return { xpPerHit, remainingXP: hit.totalXPReward - hitsDealt * xpPerHit };
};

/** A level lost on death comes back with the next victory. Mutates `next`. */
const restoreLostLevel = (next, events) => {
    if (!next.lostLevel) return;
    next.level += 1;
    next.lostLevel = false;
    next.recoveryDifficulty = null;
    events.levelRestored = true;
};

/**
 * Leaving a boss level (e.g. 20 -> 21) raises difficulty and awards a badge.
 * Cleaning is exempt. Mutates `next`.
 */
const awardBossBadges = (skillId, next, oldLevel, events) => {
    if (skillId === 'cleaning') return;
    for (let lvl = oldLevel; lvl < next.level; lvl += 1) {
        if (lvl % BOSS_LEVEL_INTERVAL !== 0 || lvl <= 0) continue;
        const tier = Math.floor(lvl / BOSS_LEVEL_INTERVAL);
        if (next.difficulty < MAX_DIFFICULTY) next.difficulty += 1;
        if (next.earnedBadges.includes(tier) || tier > MAX_DIFFICULTY) continue;
        next.earnedBadges.push(tier);
        events.badgeLevels.push(lvl);
    }
};

/** Level up when enough XP was gathered. Mutates `next`. */
const applyLevelUp = (skillId, skill, next, events) => {
    const xpToLevel = calculateXPToLevel(next.difficulty, next.level);
    if (next.xp < xpToLevel) return;
    const oldLevel = next.level;
    next.level += Math.floor(next.xp / xpToLevel);
    next.xp %= xpToLevel;
    events.leveledUp = true;
    awardBossBadges(skillId, next, oldLevel, events);
    // New mob unless at (or just after) a boss level
    if (next.level % BOSS_LEVEL_INTERVAL !== 0 && (next.level - 1) % BOSS_LEVEL_INTERVAL !== 0) {
        next.currentMob = getRandomMob(skill.currentMob);
    }
};

/**
 * Apply a correct answer to a skill.
 *
 * @param {string} skillId
 * @param {object} skill - current skill state
 * @param {object} hit - result of computeHit()
 * @returns {{ skill: object, events: {
 *   defeated: boolean, encounterType: string, levelRestored: boolean,
 *   leveledUp: boolean, badgeLevels: number[] } }}
 *   badgeLevels lists the boss levels whose badge was earned by this hit.
 */
export const resolveHit = (skillId, skill, hit) => {
    const encounterType = getEncounterType(skill.level);
    const events = { defeated: false, encounterType, levelRestored: false, leveledUp: false, badgeLevels: [] };
    const { xpPerHit, remainingXP } = splitXP(skill, hit);
    const next = {
        ...skill,
        mobHealth: skill.mobHealth - hit.actualDamage,
        difficulty: skill.difficulty || 1,
        earnedBadges: [...(skill.earnedBadges || [])],
    };

    if (next.mobHealth > 0) {
        next.xp = skill.xp + xpPerHit;
        return { skill: next, events };
    }

    events.defeated = true;
    next.xp = skill.xp + remainingXP;
    Object.assign(next, rerollDefeatedMobs(skillId, skill, encounterType));
    restoreLostLevel(next, events);
    applyLevelUp(skillId, skill, next, events);

    // Spawn the next mob with fresh health
    next.mobMaxHealth = calculateMobHealth(next.difficulty);
    next.mobHealth = next.mobMaxHealth;
    if (next.level % BOSS_LEVEL_INTERVAL !== 0) next.currentMob = getRandomMob(skill.currentMob);
    return { skill: next, events };
};

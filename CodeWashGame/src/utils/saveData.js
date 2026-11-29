/**
 * Pure save-data logic (DEBT-006): default state and migration of old saves.
 * Extracted from App.jsx `loadSkills` / `loadTheme` / `loadStats` /
 * `getProfileStats`. No I/O here: storage.js reads, these functions shape.
 */
import { SKILL_DATA } from '../constants/gameData';
import { getDefaultStats } from './achievementUtils';
import { calculateMobHealth, getRandomBoss, getRandomFriendlyMob, getRandomMiniboss, getRandomMob } from './gameUtils';
import { getRandomAura } from './mobDisplayUtils';

export const DEFAULT_THEME = 'minecraft';

/** Fresh state for one skill. */
export const createDefaultSkill = (skillId) => {
    const initialDifficulty = 1;
    return {
        level: 1,
        xp: 0,
        currentMob: getRandomMob(null),
        difficulty: initialDifficulty, // Per-skill difficulty (1-7)
        earnedBadges: [], // Earned badge tiers (1-7)
        mobHealth: calculateMobHealth(initialDifficulty),
        mobMaxHealth: calculateMobHealth(initialDifficulty),
        lostLevel: false, // True if the player died and lost a level
        recoveryDifficulty: null, // Difficulty suggested for recovery
        memoryMob: skillId === 'memory' ? getRandomFriendlyMob() : null,
        patternMob: skillId === 'patterns' ? getRandomMob(null) : null,
        currentMiniboss: getRandomMiniboss(),
        currentBoss: getRandomBoss(),
        readingMob: skillId === 'reading' ? getRandomMob(null) : null,
        mathMob: skillId === 'math' ? getRandomMob(null) : null,
        writingMob: skillId === 'writing' ? getRandomMob(null) : null,
        readingMobAura: skillId === 'reading' ? getRandomAura() : null,
        mathMobAura: skillId === 'math' ? getRandomAura() : null,
        writingMobAura: skillId === 'writing' ? getRandomAura() : null,
        patternMobAura: skillId === 'patterns' ? getRandomAura() : null,
        currentMinibossAura: getRandomAura(),
        currentBossAura: getRandomAura(),
    };
};

/** Fresh state for every skill in SKILL_DATA. */
export const createDefaultSkills = (skillData = SKILL_DATA) => {
    const skills = {};
    skillData.forEach((skill) => { skills[skill.id] = createDefaultSkill(skill.id); });
    return skills;
};

// Per-skill mob fields that older saves may lack: [skillId, field, generator]
const SKILL_MOB_FIELDS = [
    ['memory', 'memoryMob', getRandomFriendlyMob],
    ['patterns', 'patternMob', () => getRandomMob(null)],
    ['reading', 'readingMob', () => getRandomMob(null)],
    ['math', 'mathMob', () => getRandomMob(null)],
    ['writing', 'writingMob', () => getRandomMob(null)],
    ['reading', 'readingMobAura', getRandomAura],
    ['math', 'mathMobAura', getRandomAura],
    ['writing', 'writingMobAura', getRandomAura],
    ['patterns', 'patternMobAura', getRandomAura],
];

// Skills that do not use the miniboss/boss encounter system
const NO_ENCOUNTER_SKILLS = ['cleaning', 'memory'];

const migrateCoreFields = (skill) => {
    if (typeof skill.difficulty !== 'number') skill.difficulty = 1;
    if (!Array.isArray(skill.earnedBadges)) skill.earnedBadges = [];
    if (typeof skill.mobHealth !== 'number') {
        const diff = skill.difficulty || 1;
        skill.mobHealth = calculateMobHealth(diff);
        skill.mobMaxHealth = calculateMobHealth(diff);
    }
    if (typeof skill.lostLevel !== 'boolean') skill.lostLevel = false;
    if (skill.recoveryDifficulty === undefined) skill.recoveryDifficulty = null;
};

const migrateEncounterFields = (skill) => {
    if (!skill.currentMiniboss) skill.currentMiniboss = getRandomMiniboss();
    if (!skill.currentBoss) skill.currentBoss = getRandomBoss();
    if (!skill.currentMinibossAura) skill.currentMinibossAura = getRandomAura();
    if (!skill.currentBossAura) skill.currentBossAura = getRandomAura();
};

/** Fill in the fields an older save of one skill may be missing. Mutates `skill`. */
export const migrateSkill = (key, skill) => {
    migrateCoreFields(skill);
    SKILL_MOB_FIELDS.forEach(([skillId, field, generate]) => {
        if (key === skillId && !skill[field]) skill[field] = generate();
    });
    if (!NO_ENCOUNTER_SKILLS.includes(key)) migrateEncounterFields(skill);
    return skill;
};

/**
 * Skills from a parsed save (or null), merged over defaults and migrated.
 * Accepts both the current format ({ skills, theme, stats }) and the oldest
 * one, where the save object was the skills map itself.
 */
export const skillsFromSave = (save, skillData = SKILL_DATA) => {
    const skills = createDefaultSkills(skillData);
    if (!save || typeof save !== 'object') return skills;
    const data = save.skills || save;
    Object.keys(data).forEach((key) => {
        skills[key] = migrateSkill(key, { ...skills[key], ...data[key] });
    });
    return skills;
};

export const themeFromSave = (save) => (save && save.theme) || DEFAULT_THEME;

export const statsFromSave = (save) =>
    (save && save.stats ? { ...getDefaultStats(), ...save.stats } : getDefaultStats());

/** Total and highest level across a skills map. */
export const summarizeLevels = (skillsData) => {
    let totalLevel = 0;
    let highestLevel = 0;
    Object.values(skillsData || {}).forEach((s) => {
        if (s && typeof s.level === 'number') {
            totalLevel += s.level;
            if (s.level > highestLevel) highestLevel = s.level;
        }
    });
    return { totalLevel, highestLevel };
};

/** Profile summary shown in the profile picker, or null when there is no save. */
export const profileSummaryFromSave = (save) => {
    if (!save || typeof save !== 'object') return null;
    const skillsData = save.skills || save;
    return { ...summarizeLevels(skillsData), skills: skillsData, theme: themeFromSave(save) };
};

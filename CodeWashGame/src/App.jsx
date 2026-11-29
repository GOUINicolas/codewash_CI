import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
    Menu, Sparkles, Gift, Maximize, Minimize, Settings, Bug
} from 'lucide-react';

// Modules
import GlobalStyles from './components/ui/GlobalStyles';
import SafeImage from './components/ui/SafeImage';
import PixelHeart from './components/ui/PixelHeart';
import ResetModal from './components/modals/ResetModal';
import BugReportModal from './components/modals/BugReportModal';
import SettingsDrawer from './components/drawers/SettingsDrawer';
import CosmeticsDrawer from './components/drawers/CosmeticsDrawer';
import MenuDrawer from './components/drawers/MenuDrawer';
import SkillCard from './components/skills/SkillCard';
import PhantomEvent from './components/PhantomEvent';
import AchievementToast from './components/ui/AchievementToast';

// Utils & Constants
import { getRandomMob, getRandomFriendlyMob, getRandomMiniboss, getRandomBoss, getMobForSkill, getEncounterType, generateMathProblem, getReadingWord, getWordForDifficulty, calculateDamage, calculateMobHealth, calculateXPReward, calculateXPToLevel } from './utils/gameUtils';
import { getRandomAura } from './utils/mobDisplayUtils';
import { random } from './utils/random';
import { todayISO } from './utils/clock';
import { 
    BASE_ASSETS, THEME_CONFIG, SKILL_DATA, 
    HOMOPHONES, DIFFICULTY_CONTENT, HOSTILE_MOBS, BOSS_MOBS, MINIBOSS_MOBS
} from './constants/gameData';
import { 
    getBGMManager, setSfxVolume, 
    playActionCardLeft, playActionCardRight, playClick, 
    playDeath, playFail, playLevelUp, playNotification, playSuccessfulHit,
    playMobHurt, playMobDeath, playAchievement
} from './utils/soundManager';
import { 
    getDefaultStats, getNewlyUnlockedAchievements, getNewTierAchievements,
    addUniqueToArray, isAchievementUnlocked
} from './utils/achievementUtils';

// Parent verification privilege constants
const PARENT_PRIVILEGE_LEVEL = 200;
const PARENT_PRIVILEGE_DIFFICULTY = 7;
const PARENT_PRIVILEGE_BADGES = [1, 2, 3, 4, 5, 6, 7, 8];

// Voice recognition constants
const MIN_SPOKEN_TEXT_LENGTH = 2;
const MIC_OFF_TEXT = "Mic Off";

// Boss healing animation duration (ms)
const BOSS_HEALING_ANIMATION_DURATION = 600;

const getStorageKey = (profileId) => `heroSkills_v23_p${profileId}`;

const createInitialSkillState = (skill) => {
    const initialDifficulty = 1;
    return {
        level: 1,
        xp: 0,
        currentMob: getRandomMob(null),
        difficulty: initialDifficulty,
        earnedBadges: [],
        mobHealth: calculateMobHealth(initialDifficulty),
        mobMaxHealth: calculateMobHealth(initialDifficulty),
        lostLevel: false,
        recoveryDifficulty: null,
        memoryMob: skill.id === 'memory' ? getRandomFriendlyMob() : null,
        patternMob: skill.id === 'patterns' ? getRandomMob(null) : null,
        currentMiniboss: getRandomMiniboss(),
        currentBoss: getRandomBoss(),
        readingMob: skill.id === 'reading' ? getRandomMob(null) : null,
        mathMob: skill.id === 'math' ? getRandomMob(null) : null,
        writingMob: skill.id === 'writing' ? getRandomMob(null) : null,
        readingMobAura: skill.id === 'reading' ? getRandomAura() : null,
        mathMobAura: skill.id === 'math' ? getRandomAura() : null,
        writingMobAura: skill.id === 'writing' ? getRandomAura() : null,
        patternMobAura: skill.id === 'patterns' ? getRandomAura() : null,
        currentMinibossAura: getRandomAura(),
        currentBossAura: getRandomAura()
    };
};

const ensureBossEncounterFields = (skill) => {
    if (!skill.currentMiniboss) skill.currentMiniboss = getRandomMiniboss();
    if (!skill.currentBoss) skill.currentBoss = getRandomBoss();
    if (!skill.currentMinibossAura) skill.currentMinibossAura = getRandomAura();
    if (!skill.currentBossAura) skill.currentBossAura = getRandomAura();
};

const ensureSavedSkillFields = (skill, key) => {
    if (typeof skill.difficulty !== 'number') skill.difficulty = 1;
    if (!Array.isArray(skill.earnedBadges)) skill.earnedBadges = [];
    if (typeof skill.mobHealth !== 'number') {
        const difficulty = skill.difficulty || 1;
        skill.mobHealth = calculateMobHealth(difficulty);
        skill.mobMaxHealth = calculateMobHealth(difficulty);
    }
    if (typeof skill.lostLevel !== 'boolean') skill.lostLevel = false;
    if (skill.recoveryDifficulty === undefined) skill.recoveryDifficulty = null;

    const skillFields = {
        memory: [['memoryMob', getRandomFriendlyMob]],
        patterns: [['patternMob', () => getRandomMob(null)], ['patternMobAura', getRandomAura]],
        reading: [['readingMob', () => getRandomMob(null)], ['readingMobAura', getRandomAura]],
        math: [['mathMob', () => getRandomMob(null)], ['mathMobAura', getRandomAura]],
        writing: [['writingMob', () => getRandomMob(null)], ['writingMobAura', getRandomAura]]
    };
    (skillFields[key] || []).forEach(([field, createValue]) => {
        if (!skill[field]) skill[field] = createValue();
    });

    if (key !== 'cleaning' && key !== 'memory') ensureBossEncounterFields(skill);
};

const loadSkillsForProfile = (profileId) => {
    const initial = {};
    SKILL_DATA.forEach(skill => { initial[skill.id] = createInitialSkillState(skill); });

    let saved = localStorage.getItem(getStorageKey(profileId));
    if (!saved && profileId === 1) saved = localStorage.getItem('heroSkills_v23');
    try {
        if (saved) {
            const parsed = JSON.parse(saved);
            const data = parsed.skills || parsed;
            Object.keys(data).forEach(key => {
                initial[key] = { ...initial[key], ...data[key] };
                ensureSavedSkillFields(initial[key], key);
            });
            return initial;
        }
    } catch (e) {
        console.warn('Failed to parse saved skills:', e);
    }
    return initial;
};

const getSkillHitProgress = (current, actualDamage, damage, skillDifficulty, playerLevel, isInstantDefeat) => {
    const mobHealth = current.mobHealth - actualDamage;
    const totalXPReward = calculateXPReward(skillDifficulty, playerLevel);
    const effectiveDamage = isInstantDefeat ? current.mobMaxHealth : damage;
    const hitsToKill = Math.ceil(current.mobMaxHealth / effectiveDamage);
    const xpPerHit = Math.floor(totalXPReward / hitsToKill);
    let xp = current.xp;

    if (mobHealth <= 0) {
        const hitsDealt = Math.ceil((current.mobMaxHealth - current.mobHealth) / effectiveDamage);
        xp += totalXPReward - hitsDealt * xpPerHit;
    } else {
        xp += xpPerHit;
    }

    return { mobHealth, xp };
};

const updateDefeatedMobStats = (setStats, checkAchievements, prev, current, skillId, newLevel) => {
    setStats(prevStats => {
        const newStats = { ...prevStats };
        newStats.battlesThisSession = (newStats.battlesThisSession || 0) + 1;
        const encounterType = getEncounterType(current.level);

        if (encounterType === 'boss') {
            newStats.totalBossesDefeated = (newStats.totalBossesDefeated || 0) + 1;
            newStats.uniqueBossesDefeated = addUniqueToArray(newStats.uniqueBossesDefeated || [], current.currentBoss);
        } else if (encounterType === 'miniboss') {
            newStats.totalMinibossesDefeated = (newStats.totalMinibossesDefeated || 0) + 1;
            newStats.uniqueMinibossesDefeated = addUniqueToArray(newStats.uniqueMinibossesDefeated || [], current.currentMiniboss);
        } else {
            newStats.totalMobsDefeated = (newStats.totalMobsDefeated || 0) + 1;
            newStats.uniqueMobsDefeated = addUniqueToArray(newStats.uniqueMobsDefeated || [], current.currentMob);
        }

        setTimeout(() => {
            checkAchievements(prevStats, newStats, prev, { ...prev, [skillId]: { ...current, level: newLevel } });
        }, 100);
        return newStats;
    });
};

const refreshDefeatedEncounterMobs = (next, current, skillId) => {
    const mobUpdates = {
        reading: ['readingMob', 'readingMobAura'],
        math: ['mathMob', 'mathMobAura'],
        writing: ['writingMob', 'writingMobAura']
    };

    if (skillId === 'memory') next.memoryMob = getRandomFriendlyMob();
    if (skillId === 'patterns') {
        next.patternMob = getRandomMob(current.currentMob);
        next.patternMobAura = getRandomAura();
    }
    if (mobUpdates[skillId]) {
        const [mobField, auraField] = mobUpdates[skillId];
        next[mobField] = getRandomMob(current[mobField]);
        next[auraField] = getRandomAura();
    }
    if (getEncounterType(current.level) === 'miniboss') {
        next.currentMiniboss = getRandomMiniboss();
        next.currentMinibossAura = getRandomAura();
    }
    if (getEncounterType(current.level) === 'boss') {
        next.currentBoss = getRandomBoss();
        next.currentBossAura = getRandomAura();
    }
};

const awardBossBadges = (next, skillConfig, oldLevel, setLootBox) => {
    if (skillConfig.id === 'cleaning') return;

    for (let level = oldLevel; level < next.level; level++) {
        if (level % 20 !== 0 || level <= 0) continue;

        const newTier = Math.floor(level / 20);
        if (next.difficulty < 7) next.difficulty++;
        if (next.earnedBadges.includes(newTier) || newTier > 7) continue;

        next.earnedBadges.push(newTier);
        setLootBox({ level, skillName: skillConfig.fantasyName, item: 'New Rank!', img: BASE_ASSETS.badges.Wood });
        playNotification();
    }
};

const processSkillLevelUp = (next, skillConfig, current, setLootBox) => {
    const xpToLevel = calculateXPToLevel(next.difficulty, next.level);
    if (next.xp < xpToLevel) return;

    const levelsGained = Math.floor(next.xp / xpToLevel);
    const oldLevel = next.level;
    next.level += levelsGained;
    next.xp %= xpToLevel;
    awardBossBadges(next, skillConfig, oldLevel, setLootBox);

    if (next.level % 20 !== 0 && (next.level - 1) % 20 !== 0) {
        next.currentMob = getRandomMob(current.currentMob);
    }
    playLevelUp();
};

const restoreLostSkillLevel = (next, setShowLevelRestored) => {
    if (!next.lostLevel) return;
    next.level += 1;
    next.lostLevel = false;
    next.recoveryDifficulty = null;
    setShowLevelRestored(true);
    setTimeout(() => setShowLevelRestored(false), 2000);
    playNotification();
};

const getSkillLevelSummary = (skills) => Object.values(skills).reduce((summary, skill) => {
    if (skill && typeof skill.level === 'number') {
        summary.totalLevel += skill.level;
        if (skill.level > summary.highestLevel) summary.highestLevel = skill.level;
    }
    return summary;
}, { totalLevel: 0, highestLevel: 0 });

const getCarouselVerticalOffset = (offset) => {
    if (offset === 0) return -55;
    if (Math.abs(offset) === 1) return -30;
    if (Math.abs(offset) === 2) return 20;
    return 75;
};

const getCarouselRotation = (offset) => {
    const distance = Math.abs(offset);
    if (distance === 3) return -12;
    if (distance === 2) return -8;
    if (distance === 1) return -4;
    return 0;
};

const getCarouselOpacity = (offset) => {
    if (offset === 0) return 1;
    if (Math.abs(offset) === 3) return 0;
    if (Math.abs(offset) === 2) return 0.3;
    return 0.6;
};

const getCarouselCardStyle = (item, battlingSkillId) => {
    const isCenter = item.offset === 0;
    const isItemBattling = isCenter && battlingSkillId === item.id;
    return {
        transform: `translateX(${item.offset * 320}px) translateY(${getCarouselVerticalOffset(item.offset)}px) rotateX(${getCarouselRotation(item.offset)}deg) scale(${isCenter ? 1.1 : 0.85})`,
        opacity: getCarouselOpacity(item.offset),
        zIndex: isItemBattling ? 50 : (isCenter ? 20 : 10 - Math.abs(item.offset)),
        filter: isCenter ? 'none' : 'brightness(0.5) blur(1px)',
        cursor: !isCenter && !battlingSkillId ? 'pointer' : 'default',
        transitionTimingFunction: 'cubic-bezier(0.4, 0.0, 0.2, 1)'
    };
};

const applySkillHit = (prev, skillId, hit, effects) => {
    const current = prev[skillId];
    const progress = getSkillHitProgress(
        current,
        hit.actualDamage,
        hit.damage,
        hit.skillDifficulty,
        hit.playerLevel,
        hit.isInstantDefeat
    );
    const next = {
        ...current,
        mobHealth: progress.mobHealth,
        xp: progress.xp,
        level: current.level,
        difficulty: current.difficulty || 1,
        earnedBadges: [...(current.earnedBadges || [])],
        lostLevel: current.lostLevel,
        recoveryDifficulty: current.recoveryDifficulty
    };

    if (progress.mobHealth <= 0) {
        updateDefeatedMobStats(effects.setStats, effects.checkAchievements, prev, current, skillId, next.level);
        refreshDefeatedEncounterMobs(next, current, skillId);
        restoreLostSkillLevel(next, effects.setShowLevelRestored);
        processSkillLevelUp(next, effects.skillConfig, current, effects.setLootBox);
        next.mobMaxHealth = calculateMobHealth(next.difficulty);
        next.mobHealth = next.mobMaxHealth;
        if (next.level % 20 !== 0) next.currentMob = getRandomMob(current.currentMob);
    }

    return { ...prev, [skillId]: next };
};

const DrawerBackdrop = ({ isOpen, onClick }) => isOpen && (
    <div className="fixed inset-0 bg-black/50 z-40" onClick={onClick} />
);

const BattleBackdrop = ({ isOpen, onClick }) => isOpen && (
    <div
        className="fixed inset-0 bg-black/50 z-40"
        style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', minWidth: '100vw', minHeight: '100vh' }}
        onClick={onClick}
    />
);

const FullscreenToggle = ({ isFullscreen, onClick }) => (
    <button
        onClick={onClick}
        className="absolute z-40 bg-stone-800/90 text-white p-3 rounded-lg border-2 border-stone-600 hover:bg-stone-700 transition-all shadow-lg"
        style={{ top: '24px', right: 'calc(24px + 76px + 12px)' }}
        aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
    >
        {isFullscreen ? <Minimize size={48} /> : <Maximize size={48} />}
    </button>
);

const AppOverlays = ({ lootBox, achievementToast, showDeathOverlay, showLevelRestored, battlingSkillId, onAwardLevel, onPhantomCaught }) => (
    <>
        {lootBox && <div className="fixed bottom-8 left-1/2 z-50 animate-toast w-full max-w-2xl pointer-events-none transform -translate-x-1/2"><div className="bg-black/80 border-4 border-yellow-500 rounded-full p-4 px-12 flex items-center justify-between shadow-[0_0_30px_rgba(255,215,0,0.6)] backdrop-blur-md mx-4"><div className="flex items-center gap-4"><div className="bg-yellow-500/20 p-3 rounded-full border-2 border-yellow-400"><Gift size={32} className="text-yellow-300 animate-bounce" /></div><div className="text-left"><h2 className="text-2xl text-yellow-400 font-bold leading-none mb-1">LEVEL {lootBox.level} REACHED!</h2><p className="text-stone-300 text-sm">{lootBox.skillName}</p></div></div><div className="text-right pl-8 border-l-2 border-stone-600 flex items-center gap-4"><SafeImage src={lootBox.img} alt="Badge" className="w-12 h-12 object-contain" /><div><p className="text-stone-400 text-xs uppercase tracking-wider">Unlocked</p><p className="text-2xl text-green-400 font-bold">{lootBox.item}</p></div></div></div></div>}
        {achievementToast && <AchievementToast achievementId={achievementToast.achievementId} tierIndex={achievementToast.tierIndex} />}
        {showDeathOverlay && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-red-900/60 animate-pulse pointer-events-none">
                <div className="text-center">
                    <h1 className="text-8xl font-bold text-red-500 drop-shadow-[0_0_20px_rgba(255,0,0,0.8)]" style={{ textShadow: '4px 4px 0 #000, -2px -2px 0 #000' }}>YOU DIED</h1>
                    <p className="text-2xl text-red-300 mt-4">Level -1</p>
                    <p className="text-lg text-stone-400 mt-2">Take a moment to rest...</p>
                </div>
            </div>
        )}
        {showLevelRestored && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none">
                <div className="text-center animate-bounce">
                    <h1 className="text-6xl font-bold text-green-400 drop-shadow-[0_0_20px_rgba(0,255,0,0.8)]" style={{ textShadow: '4px 4px 0 #000' }}>LEVEL RESTORED!</h1>
                    <p className="text-2xl text-yellow-400 mt-4">Welcome back, hero!</p>
                </div>
            </div>
        )}
        <PhantomEvent battlingSkillId={battlingSkillId} onAwardLevel={onAwardLevel} onPhantomCaught={onPhantomCaught} />
    </>
);

const getCarouselContainerClass = (battlingSkillId) => `relative w-full flex items-center justify-center perspective-1000 h-[650px] mb-12 ${battlingSkillId ? 'z-50' : ''}`;
const getCarouselCursor = (battlingSkillId, isDragging) => battlingSkillId ? 'default' : (isDragging ? 'grabbing' : 'grab');

const App = () => {
    const [currentProfile, setCurrentProfile] = useState(() => localStorage.getItem('currentProfile_v1') ? parseInt(localStorage.getItem('currentProfile_v1')) : 1);
    const [profileNames, setProfileNames] = useState(() => localStorage.getItem('heroProfileNames_v1') ? JSON.parse(localStorage.getItem('heroProfileNames_v1')) : { 1: "Player 1", 2: "Player 2", 3: "Player 3" });
    const [parentStatus, setParentStatus] = useState(() => localStorage.getItem('heroParentStatus_v1') ? JSON.parse(localStorage.getItem('heroParentStatus_v1')) : { 1: false, 2: false, 3: false });
    const [playerHealth, setPlayerHealth] = useState(10);
    
    const loadSkills = loadSkillsForProfile;
    const loadTheme = (profileId) => {
        let saved = localStorage.getItem(getStorageKey(profileId));
        if (!saved && profileId === 1) {
            saved = localStorage.getItem('heroSkills_v23');
        }
        try {
            return JSON.parse(saved).theme || 'minecraft';
        } catch (e) {
            console.warn('Failed to parse theme:', e);
        }
        return 'minecraft';
    };
    
    const loadStats = (profileId) => {
        let saved = localStorage.getItem(getStorageKey(profileId));
        if (!saved && profileId === 1) {
            saved = localStorage.getItem('heroSkills_v23');
        }
        try {
            const data = JSON.parse(saved);
            if (data.stats) {
                // Merge with default stats to ensure all fields exist
                return { ...getDefaultStats(), ...data.stats };
            }
        } catch (e) {
            console.warn('Failed to parse stats:', e);
        }
        return getDefaultStats();
    };
    
    const getProfileStats = (id, liveSkills = null) => {
        const initial = {};
        SKILL_DATA.forEach(skill => { initial[skill.id] = { level: 1 }; });
        
        // Use live skills if provided (for current profile with pending state changes)
        if (liveSkills) {
            return { ...getSkillLevelSummary(liveSkills), skills: liveSkills, theme: activeTheme };
        }
        
        const key = getStorageKey(id);
        let saved = localStorage.getItem(key);
        if (!saved && id === 1) saved = localStorage.getItem('heroSkills_v23');
        if (!saved) return null;
        try {
            const data = JSON.parse(saved);
            const skillsData = data.skills || data;
            const theme = data.theme || 'minecraft';
            return { ...getSkillLevelSummary(skillsData), skills: skillsData, theme };
        } catch (e) {
            console.warn('Failed to parse profile stats:', e);
            return null;
        }
    };

    const [skills, setSkills] = useState(() => loadSkills(currentProfile));
    const [activeTheme, setActiveTheme] = useState(() => loadTheme(currentProfile));
    const [stats, setStats] = useState(() => {
        const loaded = loadStats(currentProfile);
        const today = todayISO();
        const dates = loaded.loginDates || [];
        return dates.includes(today)
            ? loaded
            : { ...loaded, loginDates: [...dates, today] };
    });
    const [achievementToast, setAchievementToast] = useState(null);
    const [battlingSkillId, setBattlingSkillId] = useState(null);
    const [battleDifficulty, setBattleDifficulty] = useState(null); // Track battle's starting difficulty for consistent challenge generation
    const [challengeData, setChallengeData] = useState(null);
    const [lootBox, setLootBox] = useState(null); 
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isCosmeticsOpen, setIsCosmeticsOpen] = useState(false);
    const [isResetOpen, setIsResetOpen] = useState(false);
    const [isBugReportOpen, setIsBugReportOpen] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [spokenText, setSpokenText] = useState("");
    const [damageNumbers, setDamageNumbers] = useState([]);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [dragStartX, setDragStartX] = useState(0);
    const [showDeathOverlay, setShowDeathOverlay] = useState(false);
    const [showLevelRestored, setShowLevelRestored] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [bossHealing, setBossHealing] = useState(null); // skillId of boss being healed
    const recognitionRef = useRef(null);
    const challengeDataRef = useRef(null);
    const damageIdRef = useRef(0); // Counter for generating unique damage number IDs
    const [bgmVol, setBgmVol] = useState(0.3);
    const [sfxVol, setSfxVolState] = useState(0.5);
    const bgmManager = useRef(getBGMManager());
    
    // Cosmetics state
    const [selectedBorder, setSelectedBorder] = useState(() => {
        const saved = localStorage.getItem(`borderEffect_p${currentProfile}`);
        return saved || 'solid';
    });
    const [borderColor, setBorderColor] = useState(() => {
        const saved = localStorage.getItem(`borderColor_p${currentProfile}`);
        return saved || '#FFD700';
    });

    useEffect(() => { 
        const dataToSave = { skills: skills, theme: activeTheme, stats: stats };
        localStorage.setItem(getStorageKey(currentProfile), JSON.stringify(dataToSave)); 
        localStorage.setItem('currentProfile_v1', currentProfile);
        localStorage.setItem('heroProfileNames_v1', JSON.stringify(profileNames));
        localStorage.setItem('heroParentStatus_v1', JSON.stringify(parentStatus));
    }, [skills, currentProfile, activeTheme, profileNames, parentStatus, stats]);
    
    // Save cosmetics preferences
    useEffect(() => {
        localStorage.setItem(`borderEffect_p${currentProfile}`, selectedBorder);
        localStorage.setItem(`borderColor_p${currentProfile}`, borderColor);
    }, [selectedBorder, borderColor, currentProfile]);
    
    // Calculate unlocked borders based on earned badges (memoized)
    const unlockedBorders = React.useMemo(() => {
        const unlockedBadges = new Set();
        // Tier to badge name mapping
        const tierToBadge = ['Wood', 'Stone', 'Gold', 'Iron', 'Emerald', 'Diamond', 'Netherite', 'Obsidian'];
        
        Object.values(skills).forEach(skill => {
            if (skill.earnedBadges && Array.isArray(skill.earnedBadges)) {
                skill.earnedBadges.forEach(tier => {
                    // Convert tier number to badge name (tier 1 = Wood = index 0)
                    if (tier >= 1 && tier <= 8) {
                        unlockedBadges.add(tierToBadge[tier - 1]);
                    }
                });
            }
            // Check for Star badge (level 180+) - this is awarded separately
            if (skill.level >= 180) {
                unlockedBadges.add('Star');
            }
        });
        return Array.from(unlockedBadges);
    }, [skills]);
    
    // Calculate unlocked achievements (memoized)
    const unlockedAchievements = React.useMemo(() => {
        const unlocked = [];
        const achievementIds = ['speed_demon', 'world_ender', 'monster_manual', 'perfectionist', 'full_set'];
        
        achievementIds.forEach(id => {
            if (isAchievementUnlocked(id, stats, skills)) {
                unlocked.push(id);
            }
        });
        
        return unlocked;
    }, [stats, skills]);

    // Update BGM volume
    useEffect(() => { 
        bgmManager.current.setVolume(bgmVol); 
    }, [bgmVol]);
    
    // Update SFX volume in sound manager
    useEffect(() => {
        setSfxVolume(sfxVol);
    }, [sfxVol]);
    
    // Keep challengeDataRef in sync with challengeData state for voice listener
    useEffect(() => {
        challengeDataRef.current = challengeData;
    }, [challengeData]);
    
    // Listen for fullscreen changes
    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        
        return () => {
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
        };
    }, []);
    
    // Start BGM on first user interaction
    const startBGM = useCallback(() => {
        if (!bgmManager.current.isPlaying) {
            bgmManager.current.play();
        }
    }, []);

    // Toggle fullscreen mode
    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => {
                console.warn('Failed to enter fullscreen:', err);
            });
        } else {
            document.exitFullscreen().catch(err => {
                console.warn('Failed to exit fullscreen:', err);
            });
        }
        playClick();
    };

    const generateChallenge = (type, diff) => {
        // Math: Use difficulty-based problem generation
        if (type === 'math') {
            return generateMathProblem(diff);
        }
        // Patterns: Simon Says - no challenge data needed, handled in SkillCard
        if (type === 'patterns') {
            return { type: 'patterns', question: "Simon Says!", answer: "WIN" };
        }
        // Reading: Use difficulty-based word selection
        if (type === 'reading') {
            const word = getReadingWord(diff);
            return { type, question: word, answer: word };
        }
        // Writing: Use difficulty-based word selection from comprehensive index
        if (type === 'writing') {
            const wordData = getWordForDifficulty(diff);
            // Use displayName in uppercase for the answer (handles multi-word items with spaces)
            const answer = wordData.displayName.toUpperCase();
            return { 
                type, 
                question: "Spell it!", 
                answer, 
                images: [wordData.image],
                displayName: wordData.displayName
            };
        }
        // Memory: No specific challenge data, handled in SkillCard
        if (type === 'memory') return { type: 'memory', question: "Find Pairs!", answer: "WIN" };
        // Cleaning: Manual task
        return { type: 'manual', question: "Task Complete?", answer: "yes" };
    };

    // Regenerate challenge when difficulty or level changes during active battle
    // This fixes the issue where challenges use stale difficulty after leveling up
    // Removed problematic useEffect that was causing infinite loop
    // The startBattle function already sets battleDifficulty correctly

    // Check for achievement unlocks
    const checkAchievements = useCallback((oldStats, newStats, oldSkills, newSkills) => {
        // Check for newly unlocked one-time achievements
        const newlyUnlocked = getNewlyUnlockedAchievements(oldStats, newStats, oldSkills, newSkills);
        
        // Check for tiered achievement progress
        const newTiers = getNewTierAchievements(oldStats, newStats, oldSkills, newSkills);
        
        // Show toast for the first achievement/tier unlocked
        if (newlyUnlocked.length > 0) {
            // Show first newly unlocked achievement
            setAchievementToast({ achievementId: newlyUnlocked[0], tierIndex: null });
            playAchievement();
        } else if (newTiers.length > 0) {
            // Show first new tier
            setAchievementToast({ 
                achievementId: newTiers[0].achievementId, 
                tierIndex: newTiers[0].tierIndex 
            });
            playAchievement();
        }
    }, []);

    const handleWrongAnswer = () => {
        if (battlingSkillId) {
            const currentSkillState = skills[battlingSkillId];
            const encounterType = getEncounterType(currentSkillState.level);
            if (encounterType === 'boss') {
                setSkills(prev => {
                    const current = prev[battlingSkillId];
                    return {
                        ...prev,
                        [battlingSkillId]: {
                            ...current,
                            mobHealth: current.mobMaxHealth
                        }
                    };
                });
                setBossHealing(battlingSkillId);
                setTimeout(() => setBossHealing(null), BOSS_HEALING_ANIMATION_DURATION);
                playFail();
                return;
            }
        }

        setPlayerHealth(h => {
            const newH = h - 1;
            if (newH <= 0) {
                playDeath();
                setShowDeathOverlay(true);
                setStats(prevStats => {
                    const newStats = {
                        ...prevStats,
                        totalDeaths: (prevStats.totalDeaths || 0) + 1
                    };
                    setTimeout(() => {
                        checkAchievements(prevStats, newStats, skills, skills);
                    }, 100);
                    return newStats;
                });

                if (battlingSkillId) {
                    setSkills(prev => {
                        const current = prev[battlingSkillId];
                        const newLevel = Math.max(1, current.level - 1);
                        const currentDiff = current.difficulty || 1;
                        return {
                            ...prev,
                            [battlingSkillId]: {
                                ...current,
                                level: newLevel,
                                lostLevel: current.level > 1,
                                recoveryDifficulty: Math.max(1, currentDiff - 1)
                            }
                        };
                    });
                }

                setTimeout(() => {
                    setBattlingSkillId(null);
                    setShowDeathOverlay(false);
                }, 2000);
                return 10;
            }
            playFail();
            return newH;
        });
    };

    const showSkillHitFeedback = (skillId, skillConfig, currentMobName, actualDamage, willDefeatMob) => {
        if (skillConfig.id === 'memory') return;

        const id = ++damageIdRef.current;
        setDamageNumbers(prev => [...prev, { id, skillId, val: actualDamage, x: random() * 100 - 50, y: random() * 50 - 25 }]);
        setTimeout(() => setDamageNumbers(prev => prev.filter(n => n.id !== id)), 800);
        if (willDefeatMob) {
            playMobDeath(currentMobName);
        } else {
            playMobHurt(currentMobName);
        }
        playSuccessfulHit();
    };

    const prepareNextChallenge = (skillConfig, skillDifficulty) => {
        if (skillConfig.hasChallenge && skillConfig.id !== 'memory') {
            const challengeDiff = battleDifficulty || skillDifficulty;
            setChallengeData(generateChallenge(skillConfig.challengeType, challengeDiff));
            if (skillConfig.challengeType === 'reading') setSpokenText('');
        } else if (skillConfig.id === 'memory') {
            setBattlingSkillId(null);
            setBattleDifficulty(null);
        }
    };

    const handleSuccessHit = (skillId, isWrong) => {
        if (isWrong === 'WRONG') {
            handleWrongAnswer();
            return;
        }
        
        if (!skillId) return;
        const skillConfig = SKILL_DATA.find(s => s.id === skillId);
        const currentSkillState = skills[skillId];
        const skillDifficulty = currentSkillState.difficulty || 1;
        const playerLevel = currentSkillState.level;
        const currentMobName = currentSkillState.currentMob;
        
        // Calculate damage using new RPG formulas
        const damage = calculateDamage(playerLevel, skillDifficulty);
        
        // Get encounter type for current level
        const encounterType = getEncounterType(playerLevel);
        
        // Cleaning/memory/miniboss are defeated in single hit
        const isMiniboss = encounterType === 'miniboss' && skillConfig.id !== 'cleaning';
        const isInstantDefeat = skillConfig.id === 'cleaning' || skillConfig.id === 'memory' || isMiniboss;
        const actualDamage = isInstantDefeat ? currentSkillState.mobHealth : damage;
        
        // Determine if this hit will defeat the mob
        const willDefeatMob = (currentSkillState.mobHealth - actualDamage) <= 0;
        
        showSkillHitFeedback(skillId, skillConfig, currentMobName, actualDamage, willDefeatMob);
        
        setSkills(prev => applySkillHit(prev, skillId, {
            actualDamage,
            damage,
            skillDifficulty,
            playerLevel,
            isInstantDefeat
        }, {
            setStats,
            checkAchievements,
            setShowLevelRestored,
            setLootBox,
            skillConfig
        }));
        
        prepareNextChallenge(skillConfig, skillDifficulty);
    };

    // Helper function to set difficulty for a specific skill
    const setSkillDifficulty = (skillId, newDiff) => {
        setSkills(prev => {
            const current = prev[skillId];
            const newMobMaxHealth = calculateMobHealth(newDiff);
            return {
                ...prev,
                [skillId]: {
                    ...current,
                    difficulty: newDiff,
                    mobHealth: newMobMaxHealth,
                    mobMaxHealth: newMobMaxHealth
                }
            };
        });
    };
    
    // Wrapper for setActiveTheme to track theme changes
    const handleThemeChange = (newTheme) => {
        if (newTheme !== activeTheme) {
            setActiveTheme(newTheme);
            setStats(prevStats => {
                const newStats = {
                    ...prevStats,
                    themeChanges: (prevStats.themeChanges || 0) + 1
                };
                
                // Check achievements
                setTimeout(() => {
                    checkAchievements(prevStats, newStats, skills, skills);
                }, 100);
                
                return newStats;
            });
        }
    };
    
    // Wrapper for setSelectedBorder to track border changes
    const handleBorderChange = useCallback((newBorder) => {
        if (newBorder !== selectedBorder) {
            setSelectedBorder(newBorder);
            setStats(prevStats => {
                const newStats = {
                    ...prevStats,
                    borderChanges: (prevStats.borderChanges || 0) + 1
                };
                
                // Check achievements
                setTimeout(() => {
                    checkAchievements(prevStats, newStats, skills, skills);
                }, 100);
                
                return newStats;
            });
        }
    }, [selectedBorder, skills, checkAchievements]);

    // Award a free level from phantom click
    const handlePhantomLevelAward = (skillId) => {
        if (!skillId) return;
        
        // Play level up sound
        playLevelUp();
        
        setSkills(prev => {
            const current = prev[skillId];
            return {
                ...prev,
                [skillId]: {
                    ...current,
                    level: current.level + 1
                }
            };
        });
        
        // Show celebration notification
        const skillConfig = SKILL_DATA.find(s => s.id === skillId);
        if (skillConfig) {
            setLootBox({ 
                level: skills[skillId].level + 1, 
                skillName: skillConfig.fantasyName, 
                item: "Phantom Bonus!", 
                img: HOSTILE_MOBS['Phantom']
            });
            playNotification();
        }
    };

    const startBattle = (id) => {
        const skill = SKILL_DATA.find(s => s.id === id); 
        setBattlingSkillId(id);
        // Use the skill's current difficulty setting
        const currentDiff = skills[id].difficulty || 1;
        const playerLevel = skills[id].level;
        
        // For miniboss encounters, use difficulty+1 for content (capped at 7)
        const encounterType = getEncounterType(playerLevel);
        const challengeDiff = encounterType === 'miniboss' 
            ? Math.min(7, currentDiff + 1) 
            : currentDiff;
        
        // Store the battle's challenge difficulty so it remains consistent throughout the battle
        setBattleDifficulty(challengeDiff);
        
        setChallengeData(generateChallenge(skill.challengeType, challengeDiff));
        playClick();
        startBGM(); // Start BGM on first battle (user interaction)
        if (skill.challengeType === 'reading' && window.webkitSpeechRecognition) startVoiceListener(id);
    };

    const endBattle = () => {
        console.log('[Battle] Ending battle, cleaning up speech recognition');
        setBattlingSkillId(null);
        setBattleDifficulty(null);
        setChallengeData(null);
        stopVoiceRecognition();
        playClick();
    };

    const handleSwitchProfile = (newId) => {
        if (newId === currentProfile) return;
        playClick();
        const newSkills = loadSkills(newId);
        const newTheme = loadTheme(newId);
        setSkills(newSkills);
        setActiveTheme(newTheme);
        setCurrentProfile(newId);
    };
    const handleRenameProfile = (id, newName) => {
        setProfileNames(prev => ({ ...prev, [id]: newName }));
    };
    const handleParentVerified = (profileId, verified) => {
        setParentStatus(prev => ({ ...prev, [profileId]: verified }));
        
        if (verified && profileId === currentProfile) {
            // When parent verification passes, apply parent privileges to all skills
            setSkills(prev => {
                const updated = {};
                Object.keys(prev).forEach(skillId => {
                    const current = prev[skillId];
                    updated[skillId] = {
                        ...current,
                        level: PARENT_PRIVILEGE_LEVEL,
                        difficulty: PARENT_PRIVILEGE_DIFFICULTY,
                        earnedBadges: [...PARENT_PRIVILEGE_BADGES],
                        mobHealth: calculateMobHealth(PARENT_PRIVILEGE_DIFFICULTY, PARENT_PRIVILEGE_LEVEL),
                        mobMaxHealth: calculateMobHealth(PARENT_PRIVILEGE_DIFFICULTY, PARENT_PRIVILEGE_LEVEL)
                    };
                });
                return updated;
            });
            
            // Force a re-render to ensure UI immediately reflects the new levels
            setTimeout(() => {
                setSkills(current => ({ ...current }));
            }, 0);
        }
    };
    const handleReset = () => {
        // Remove skills data for current profile
        localStorage.removeItem(getStorageKey(currentProfile));
        if (currentProfile === 1) localStorage.removeItem('heroSkills_v23');
        
        // Update parent status in localStorage directly
        const currentParentStatus = localStorage.getItem('heroParentStatus_v1');
        const parentStatusObj = currentParentStatus ? JSON.parse(currentParentStatus) : { 1: false, 2: false, 3: false };
        parentStatusObj[currentProfile] = false;
        localStorage.setItem('heroParentStatus_v1', JSON.stringify(parentStatusObj));
        
        // Update profile name in localStorage directly
        const currentProfileNames = localStorage.getItem('heroProfileNames_v1');
        const profileNamesObj = currentProfileNames ? JSON.parse(currentProfileNames) : { 1: "Player 1", 2: "Player 2", 3: "Player 3" };
        profileNamesObj[currentProfile] = `Player ${currentProfile}`;
        localStorage.setItem('heroProfileNames_v1', JSON.stringify(profileNamesObj));
        
        window.location.reload();
    };

    // Helper function to stop and cleanup speech recognition
    const stopVoiceRecognition = () => {
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop();
                console.log('[Speech Recognition] Stopped');
            } catch (error) {
                console.warn('[Speech Recognition] Error stopping:', error);
            }
            recognitionRef.current = null;
        }
        setIsListening(false);
        setSpokenText(MIC_OFF_TEXT);
    };

    const startVoiceListener = (targetId) => {
        if (!window.webkitSpeechRecognition) {
            console.warn('[Speech Recognition] Web Speech API not available');
            return;
        }
        
        // If recognition already exists and is active, don't reinitialize
        if (recognitionRef.current) {
            console.log('[Speech Recognition] Already initialized, skipping');
            return;
        }
        
        console.log('[Speech Recognition] Initializing for skill:', targetId);
        recognitionRef.current = new window.webkitSpeechRecognition();
        recognitionRef.current.lang = 'en-US';
        recognitionRef.current.continuous = true;
        
        recognitionRef.current.onstart = () => { 
            console.log('[Speech Recognition] Started listening');
            setIsListening(true); 
            setSpokenText("Listening..."); 
        };
        
        recognitionRef.current.onend = () => {
            console.log('[Speech Recognition] Ended');
            setIsListening(false);
            // Auto-restart if still in Reading challenge
            // Note: battlingSkillId is intentionally checked from closure - if battle has ended
            // by the time this timeout fires, we don't want to restart (which is the desired behavior)
            if (battlingSkillId === 'reading' || targetId === 'reading') {
                // Small delay before restarting to avoid rapid restarts
                setTimeout(() => {
                    // Double-check that we're still in reading challenge
                    if (battlingSkillId === 'reading') {
                        console.log('[Speech Recognition] Auto-restarting');
                        recognitionRef.current = null; // Clear ref to allow restart
                        startVoiceListener(targetId);
                    }
                }, 100);
            } else {
                setSpokenText(MIC_OFF_TEXT);
            }
        };
        
        recognitionRef.current.onerror = (event) => {
            console.error('[Speech Recognition] Error:', event.error);
            if (event.error === 'no-speech') {
                console.log('[Speech Recognition] No speech detected, continuing...');
            } else if (event.error === 'not-allowed') {
                console.error('[Speech Recognition] Microphone permission denied');
                setSpokenText("Mic permission denied");
                setIsListening(false);
            } else {
                console.error('[Speech Recognition] Error type:', event.error);
            }
        };
        
        recognitionRef.current.onresult = (e) => { 
            const t = e.results[e.results.length - 1][0].transcript.toUpperCase().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ""); 
            console.log('[Speech Recognition] Recognized text:', t);
            setSpokenText(t); 
            // Use the ref to get the CURRENT challenge data
            const currentChallenge = challengeDataRef.current;
            if (currentChallenge && currentChallenge.type === 'reading') {
                if (t === currentChallenge.answer || HOMOPHONES[currentChallenge.answer]?.includes(t)) {
                    console.log('[Speech Recognition] Correct answer!');
                    handleSuccessHit(targetId || battlingSkillId);
                } else if (t && t.length >= MIN_SPOKEN_TEXT_LENGTH) {
                    // Wrong answer - trigger error feedback
                    console.log('[Speech Recognition] Wrong answer');
                    handleSuccessHit(targetId || battlingSkillId, 'WRONG');
                }
            }
        };
        
        try {
            recognitionRef.current.start();
            console.log('[Speech Recognition] Start command issued');
        } catch (error) {
            console.error('[Speech Recognition] Failed to start:', error);
        }
    };

    // Toggle mic on/off when mic button is clicked
    const toggleMicListener = (targetId) => {
        console.log('[Mic Toggle] isListening:', isListening);
        
        if (!window.webkitSpeechRecognition) {
            console.warn('[Mic Toggle] Web Speech API not available');
            setSpokenText("Mic not available");
            return;
        }
        
        // If currently listening, stop it
        if (recognitionRef.current && isListening) {
            console.log('[Mic Toggle] Stopping recognition');
            stopVoiceRecognition();
        } else {
            // If not listening, start it
            console.log('[Mic Toggle] Starting recognition');
            startVoiceListener(targetId);
        }
    };

    useEffect(() => { if(lootBox) setTimeout(() => setLootBox(null), 4000); }, [lootBox]);
    
    // Achievement toast auto-dismiss
    useEffect(() => { 
        if(achievementToast) {
            setTimeout(() => setAchievementToast(null), 6000); 
        }
    }, [achievementToast]);
    
    // Login date is recorded during initial stats state initialization
    
    const getVisibleItems = () => {
        const items = [];
        // Generate 7 items: 5 visible cards (offsets -2 to +2) + 2 hidden positions (±3) for smooth entry/exit animation
        for (let i = -3; i <= 3; i++) {
            let idx = selectedIndex + i;
            let dataIndex = idx % SKILL_DATA.length;
            if (dataIndex < 0) dataIndex += SKILL_DATA.length;
            items.push({ ...SKILL_DATA[dataIndex], offset: i, key: idx });
        }
        return items;
    };
    const currentThemeData = THEME_CONFIG[activeTheme] || THEME_CONFIG.minecraft;
    const containerStyle = { ...currentThemeData.style, fontFamily: '"VT323", monospace' };

    // Drag handlers for carousel navigation
    const handleDragStart = (clientX) => {
        if (battlingSkillId) return;
        setIsDragging(true);
        setDragStartX(clientX);
    };
    const handleDragMove = (clientX) => {
        if (!isDragging || battlingSkillId) return;
        const diff = dragStartX - clientX;
        if (Math.abs(diff) >= 100) {
            if (diff > 0) {
                setSelectedIndex(p => p + 1);
                playActionCardRight();
            } else {
                setSelectedIndex(p => p - 1);
                playActionCardLeft();
            }
            setIsDragging(false);
        }
    };
    const handleDragEnd = () => {
        setIsDragging(false);
    };
    const handleCardClick = (offset) => {
        if (battlingSkillId || offset === 0) return;
        setSelectedIndex(p => p + offset);
        if (offset > 0) {
            playActionCardRight();
        } else {
            playActionCardLeft();
        }
    };

    // Helper to get the aura for the current mob encounter
    const getAuraForSkill = (skillConfig, userSkill) => {
        // Memory and Cleaning don't use auras
        if (skillConfig.id === 'memory' || skillConfig.id === 'cleaning') {
            return null;
        }
        
        const encounterType = getEncounterType(userSkill.level);
        
        if (encounterType === 'boss') {
            return userSkill.currentBossAura;
        }
        
        if (encounterType === 'miniboss') {
            return userSkill.currentMinibossAura;
        }
        
        // Combat skills have their own auras
        const combatSkillAuras = {
            'reading': userSkill.readingMobAura,
            'math': userSkill.mathMobAura,
            'writing': userSkill.writingMobAura,
            'patterns': userSkill.patternMobAura
        };
        
        return combatSkillAuras[skillConfig.id] || null;
    };

    return (
        <div className="min-h-screen overflow-hidden relative flex flex-col bg-cover bg-center bg-no-repeat font-sans text-stone-100" style={containerStyle}>
            <GlobalStyles />
            <div className="absolute inset-0 bg-black/30 pointer-events-none z-0"></div>
            
            {/* Top Left Buttons */}
            {/* Button dimensions: p-3 (12px) + icon(48px) + p-3 (12px) + border-2*2 (4px) = 76px + 8px gap = 84px spacing */}
            <button 
                onClick={() => { setIsMenuOpen(false); setIsCosmeticsOpen(false); setIsSettingsOpen(true); playClick(); }} 
                className="absolute z-40 bg-stone-800/90 text-white p-3 rounded-lg border-2 border-stone-600 hover:bg-stone-700 transition-all shadow-lg" 
                style={{ top: '24px', left: '24px' }}
            >
                <Settings size={48} className="text-slate-400" />
            </button>
            <button 
                onClick={() => { setIsMenuOpen(false); setIsSettingsOpen(false); setIsCosmeticsOpen(true); playClick(); }} 
                className="absolute z-40 bg-stone-800/90 text-white p-3 rounded-lg border-2 border-stone-600 hover:bg-stone-700 transition-all shadow-lg" 
                style={{ top: '24px', left: 'calc(24px + 76px + 12px)' }}
            >
                <Sparkles size={48} className="text-purple-400" />
            </button>
            
            {/* Player Health Display - Centered */}
            <div className="absolute z-40 flex gap-1.5" style={{ bottom: '20px', left: '50%', transform: 'translateX(-50%)' }}>{Array(10).fill(0).map((_, i) => (<PixelHeart key={i} size={48} filled={i < playerHealth} />))}</div>
            
            {/* Cosmetics drawer overlay - click to close */}
            <DrawerBackdrop isOpen={isCosmeticsOpen} onClick={() => { setIsCosmeticsOpen(false); playClick(); }} />
            <CosmeticsDrawer 
                isOpen={isCosmeticsOpen} 
                activeTheme={activeTheme} 
                setActiveTheme={handleThemeChange}
                selectedBorder={selectedBorder}
                setSelectedBorder={handleBorderChange}
                borderColor={borderColor}
                setBorderColor={setBorderColor}
                unlockedBorders={unlockedBorders}
                unlockedAchievements={unlockedAchievements}
            />
            
            {/* Settings drawer overlay - click to close */}
            <DrawerBackdrop isOpen={isSettingsOpen} onClick={() => { setIsSettingsOpen(false); playClick(); }} />
            <SettingsDrawer 
                isOpen={isSettingsOpen} 
                onReset={() => setIsResetOpen(true)} 
                bgmVol={bgmVol} 
                setBgmVol={setBgmVol} 
                sfxVol={sfxVol} 
                setSfxVol={setSfxVolState} 
                currentProfile={currentProfile} 
                onSwitchProfile={handleSwitchProfile} 
                profileNames={profileNames} 
                onRenameProfile={handleRenameProfile} 
                getProfileStats={getProfileStats} 
                parentStatus={parentStatus} 
                onParentVerified={handleParentVerified} 
                currentSkills={skills} 
            />
            <ResetModal isOpen={isResetOpen} onClose={() => setIsResetOpen(false)} onConfirm={handleReset} />
            <BugReportModal isOpen={isBugReportOpen} onClose={() => setIsBugReportOpen(false)} />
            
            {/* Top Right Buttons */}
            {/* Button dimensions: p-3 (12px) + icon(48px) + p-3 (12px) + border-2*2 (4px) = 76px + 8px gap = 84px spacing */}
            <FullscreenToggle isFullscreen={isFullscreen} onClick={toggleFullscreen} />
            <button 
                onClick={() => { setIsSettingsOpen(false); setIsCosmeticsOpen(false); setIsMenuOpen(true); playClick(); }} 
                className="absolute z-40 bg-stone-800/90 text-white p-3 rounded-lg border-2 border-stone-600 hover:bg-stone-700 transition-all shadow-lg" 
                style={{ top: '24px', right: '24px' }}
            >
                <Menu size={48} />
            </button>
            
            {/* Achievement drawer overlay - click to close */}
            <DrawerBackdrop isOpen={isMenuOpen} onClick={() => { setIsMenuOpen(false); playClick(); }} />
            <MenuDrawer isOpen={isMenuOpen} skills={skills} stats={stats} />
            
            {/* Bottom Right Bug Report Button */}
            <button 
                onClick={() => { setIsMenuOpen(false); setIsCosmeticsOpen(false); setIsSettingsOpen(false); setIsBugReportOpen(true); playClick(); }} 
                className="absolute z-40 bg-stone-800/90 text-white p-3 rounded-lg border-2 border-stone-600 hover:bg-stone-700 transition-all shadow-lg" 
                style={{ bottom: '24px', right: '24px' }}
            >
                <Bug size={48} className="text-red-400" />
            </button>
            
            {/* Backdrop overlay when battling - click to exit */}
            <BattleBackdrop isOpen={Boolean(battlingSkillId)} onClick={endBattle} />
            <main className="flex-1 relative flex flex-col items-center justify-center w-full">
                <div className="z-10 relative mb-[-30px] md:mb-[-50px] pointer-events-none opacity-90"><SafeImage src={currentThemeData.assets.logo} fallbackSrc="https://placehold.co/800x300/333/FFD700?text=LOGO+PLACEHOLDER&font=monsterrat" alt="Game Logo" className="w-[480px] md:w-[720px] lg:w-[960px] object-contain drop-shadow-2xl" /></div>
                <h1 className="text-9xl text-yellow-400 tracking-widest uppercase mt-[-20px] mb-[95px] z-20 relative drop-shadow-[4px_4px_0_#000]" style={{ textShadow: '6px 6px 0 #000' }}>Level Up!</h1>
                
                {/* Left Chevron - Parenthesis style with gradient fade */}
                <button 
                    onClick={() => {setSelectedIndex(p => p - 1); playActionCardLeft();}} 
                    className="flex absolute left-0 z-30 items-center justify-center h-full"
                    style={{ 
                        background: 'linear-gradient(to right, rgba(100, 100, 100, 0.6), transparent)',
                        width: '80px',
                        padding: '0'
                    }}
                >
                    <svg 
                        width="60" 
                        height="450" 
                        viewBox="0 0 60 450" 
                        className="animate-chevron-left"
                        style={{ opacity: 0.8 }}
                    >
                        <path 
                            d="M 50 25 Q 15 225 50 425" 
                            stroke="rgba(150, 150, 150, 0.9)" 
                            strokeWidth="8" 
                            fill="none" 
                            strokeLinecap="round"
                        />
                    </svg>
                </button>
                
                {/* Right Chevron - Parenthesis style with gradient fade */}
                <button 
                    onClick={() => {setSelectedIndex(p => p + 1); playActionCardRight();}} 
                    className="flex absolute right-0 z-30 items-center justify-center h-full"
                    style={{ 
                        background: 'linear-gradient(to left, rgba(100, 100, 100, 0.6), transparent)',
                        width: '80px',
                        padding: '0'
                    }}
                >
                    <svg 
                        width="60" 
                        height="450" 
                        viewBox="0 0 60 450" 
                        className="animate-chevron-right"
                        style={{ opacity: 0.8 }}
                    >
                        <path 
                            d="M 10 25 Q 45 225 10 425" 
                            stroke="rgba(150, 150, 150, 0.9)" 
                            strokeWidth="8" 
                            fill="none" 
                            strokeLinecap="round"
                        />
                    </svg>
                </button>
                <div 
                    className={getCarouselContainerClass(battlingSkillId)}
                    style={{ cursor: getCarouselCursor(battlingSkillId, isDragging) }}
                    onMouseDown={(e) => handleDragStart(e.clientX)}
                    onMouseMove={(e) => handleDragMove(e.clientX)}
                    onMouseUp={handleDragEnd}
                    onMouseLeave={handleDragEnd}
                    onTouchStart={(e) => handleDragStart(e.touches[0].clientX)}
                    onTouchMove={(e) => { e.preventDefault(); handleDragMove(e.touches[0].clientX); }}
                    onTouchEnd={handleDragEnd}
                >
                    {getVisibleItems().map(item => (
                        <div 
                            key={item.key} 
                            className="absolute transition-all duration-500 ease-out" 
                            style={getCarouselCardStyle(item, battlingSkillId)}
                            onClick={() => handleCardClick(item.offset)}
                        >
                            <SkillCard 
                                config={item} data={skills[item.id]} themeData={currentThemeData} isCenter={item.offset === 0} isBattling={item.offset === 0 && battlingSkillId === item.id}
                                mobName={getMobForSkill(item, skills[item.id])} 
                                mobAura={getAuraForSkill(item, skills[item.id])}
                                challenge={challengeData} isListening={isListening} spokenText={spokenText} damageNumbers={damageNumbers.filter(d => d.skillId === item.id)}
                                onStartBattle={() => startBattle(item.id)} onEndBattle={endBattle}
                                onMathSubmit={(val) => handleSuccessHit(item.id, val)} onMicClick={() => toggleMicListener(item.id)}
                                difficulty={skills[item.id].difficulty || 1} 
                                setDifficulty={(newDiff) => setSkillDifficulty(item.id, newDiff)} 
                                unlockedDifficulty={Math.min(7, Math.floor(skills[item.id].level / 20) + 1)}
                                selectedBorder={selectedBorder}
                                borderColor={borderColor}
                                bossHealing={bossHealing === item.id}
                            />
                        </div>
                    ))}
                </div>
            </main>
            <AppOverlays
                lootBox={lootBox}
                achievementToast={achievementToast}
                showDeathOverlay={showDeathOverlay}
                showLevelRestored={showLevelRestored}
                battlingSkillId={battlingSkillId}
                onAwardLevel={handlePhantomLevelAward}
                onPhantomCaught={() => {
                    setStats(prevStats => {
                        const newStats = {
                            ...prevStats,
                            phantomsCaught: (prevStats.phantomsCaught || 0) + 1
                        };
                        setTimeout(() => {
                            checkAchievements(prevStats, newStats, skills, skills);
                        }, 100);
                        return newStats;
                    });
                }}
            />
        </div>
    );
};

export default App;
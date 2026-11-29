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
import { getMobForSkill, getEncounterType } from './utils/gameUtils';
import { random } from './utils/random';
import { todayISO } from './utils/clock';
import { storage } from './services/storage';
import { logger } from './services/logger';
import ErrorNotice from './components/ui/ErrorNotice';
import LoadingScreen from './components/ui/LoadingScreen';
import { useLazyMount } from './hooks/useLazyMount';
import { useStartupAssets } from './hooks/useStartupAssets';
import {
    generateChallenge, getBattleDifficulty, getAuraForSkill as getBattleAura, getUnlockedBadges, getCarouselItems,
    withDifficulty, healBoss, applyDeathPenalty, applyParentPrivileges, incrementStat, recordDefeat,
    computeHit, resolveHit, PLAYER_MAX_HEALTH
} from './game/battle';
import { skillsFromSave, themeFromSave, statsFromSave, profileSummaryFromSave } from './utils/saveData';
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
    getNewlyUnlockedAchievements, getNewTierAchievements, isAchievementUnlocked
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


const speechLog = logger.scope('Speech');
const battleLog = logger.scope('Battle');
const fullscreenLog = logger.scope('Fullscreen');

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
        {/* Player-facing error messages (DEBT-018) */}
        <ErrorNotice />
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
    const [currentProfile, setCurrentProfile] = useState(() => storage.readCurrentProfile());
    const [profileNames, setProfileNames] = useState(() => storage.readProfileNames());
    const [parentStatus, setParentStatus] = useState(() => storage.readParentStatus());
    const [playerHealth, setPlayerHealth] = useState(10);
    
    // Save loading and migration live in utils/saveData.js, I/O in services/storage.js (DEBT-006)
    const loadSkills = (profileId) => skillsFromSave(storage.readProfileSave(profileId));
    const loadTheme = (profileId) => themeFromSave(storage.readProfileSave(profileId));
    const loadStats = (profileId) => statsFromSave(storage.readProfileSave(profileId));

    const getProfileStats = (id, liveSkills = null) => {
        // Use live skills if provided (for current profile with pending state changes)
        if (liveSkills) {
            return { ...getSkillLevelSummary(liveSkills), skills: liveSkills, theme: activeTheme };
        }
        return profileSummaryFromSave(storage.readProfileSave(id));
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
    const isMenuMounted = useLazyMount(isMenuOpen);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const isSettingsMounted = useLazyMount(isSettingsOpen);
    const [isCosmeticsOpen, setIsCosmeticsOpen] = useState(false);
    // Drawers are mounted on first open, not at startup (DEBT-016)
    const isCosmeticsMounted = useLazyMount(isCosmeticsOpen);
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
    const [selectedBorder, setSelectedBorder] = useState(() => storage.readBorderEffect(currentProfile));
    const [borderColor, setBorderColor] = useState(() => storage.readBorderColor(currentProfile));

    useEffect(() => { 
        storage.writeProfileSave(currentProfile, { skills, theme: activeTheme, stats });
        storage.writeCurrentProfile(currentProfile);
        storage.writeProfileNames(profileNames);
        storage.writeParentStatus(parentStatus);
    }, [skills, currentProfile, activeTheme, profileNames, parentStatus, stats]);
    
    // Save cosmetics preferences
    useEffect(() => {
        storage.writeCosmetics(currentProfile, { borderEffect: selectedBorder, borderColor });
    }, [selectedBorder, borderColor, currentProfile]);
    
    // Calculate unlocked borders based on earned badges (memoized)
    const unlockedBorders = React.useMemo(() => getUnlockedBadges(skills), [skills]);
    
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
                fullscreenLog.warn('Failed to enter fullscreen', err, 'Fullscreen is not available here.');
            });
        } else {
            document.exitFullscreen().catch(err => {
                fullscreenLog.warn('Failed to exit fullscreen', err);
            });
        }
        playClick();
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
                setSkills(prev => ({ ...prev, [battlingSkillId]: healBoss(prev[battlingSkillId]) }));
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
                    const newStats = incrementStat(prevStats, 'totalDeaths');
                    setTimeout(() => {
                        checkAchievements(prevStats, newStats, skills, skills);
                    }, 100);
                    return newStats;
                });

                if (battlingSkillId) {
                    setSkills(prev => ({ ...prev, [battlingSkillId]: applyDeathPenalty(prev[battlingSkillId]) }));
                }

                setTimeout(() => {
                    setBattlingSkillId(null);
                    setShowDeathOverlay(false);
                }, 2000);
                return PLAYER_MAX_HEALTH;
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

    // Turn the events returned by resolveHit() into stats, sounds and toasts
    const playHitEvents = (events, skillConfig, defeatedSkill, newSkills) => {
        if (events.defeated) {
            setStats(prevStats => {
                const newStats = recordDefeat(prevStats, events.encounterType, defeatedSkill);
                setTimeout(() => checkAchievements(prevStats, newStats, skills, newSkills), 100);
                return newStats;
            });
        }
        if (events.levelRestored) {
            setShowLevelRestored(true);
            setTimeout(() => setShowLevelRestored(false), 2000);
            playNotification();
        }
        events.badgeLevels.forEach(level => {
            setLootBox({ level, skillName: skillConfig.fantasyName, item: 'New Rank!', img: BASE_ASSETS.badges.Wood });
            playNotification();
        });
        if (events.leveledUp) playLevelUp();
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

        // Damage, XP and level-up rules live in game/battle.js (DEBT-004)
        const hit = computeHit(skillId, currentSkillState);
        showSkillHitFeedback(skillId, skillConfig, currentSkillState.currentMob, hit.actualDamage, hit.willDefeat);

        const { skill: nextSkill, events } = resolveHit(skillId, currentSkillState, hit);
        setSkills(prev => ({ ...prev, [skillId]: nextSkill }));
        playHitEvents(events, skillConfig, currentSkillState, { ...skills, [skillId]: nextSkill });

        prepareNextChallenge(skillConfig, skillDifficulty);
    };

    // Helper function to set difficulty for a specific skill
    const setSkillDifficulty = (skillId, newDiff) => {
        setSkills(prev => ({ ...prev, [skillId]: withDifficulty(prev[skillId], newDiff) }));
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
        // For miniboss encounters, use difficulty+1 for content (capped at 7)
        const challengeDiff = getBattleDifficulty(skills[id].level, skills[id].difficulty || 1);
        
        // Store the battle's challenge difficulty so it remains consistent throughout the battle
        setBattleDifficulty(challengeDiff);
        
        setChallengeData(generateChallenge(skill.challengeType, challengeDiff));
        playClick();
        startBGM(); // Start BGM on first battle (user interaction)
        if (skill.challengeType === 'reading' && window.webkitSpeechRecognition) startVoiceListener(id);
    };

    const endBattle = () => {
        battleLog.debug('Ending battle, cleaning up speech recognition');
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
            setSkills(prev => applyParentPrivileges(prev, {
                level: PARENT_PRIVILEGE_LEVEL,
                difficulty: PARENT_PRIVILEGE_DIFFICULTY,
                badges: PARENT_PRIVILEGE_BADGES,
            }));
            
            // Force a re-render to ensure UI immediately reflects the new levels
            setTimeout(() => {
                setSkills(current => ({ ...current }));
            }, 0);
        }
    };
    const handleReset = () => {
        // Delete the save, clear parent status and restore the default name
        storage.resetProfile(currentProfile);

        window.location.reload();
    };

    // Helper function to stop and cleanup speech recognition
    const stopVoiceRecognition = () => {
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop();
                speechLog.debug('Stopped');
            } catch (error) {
                speechLog.warn('Error stopping', error);
            }
            recognitionRef.current = null;
        }
        setIsListening(false);
        setSpokenText(MIC_OFF_TEXT);
    };

    const startVoiceListener = (targetId) => {
        if (!window.webkitSpeechRecognition) {
            speechLog.warn('Web Speech API not available');
            return;
        }
        
        // If recognition already exists and is active, don't reinitialize
        if (recognitionRef.current) {
            speechLog.debug('Already initialized, skipping');
            return;
        }
        
        speechLog.debug('Initializing for skill', targetId);
        recognitionRef.current = new window.webkitSpeechRecognition();
        recognitionRef.current.lang = 'en-US';
        recognitionRef.current.continuous = true;
        
        recognitionRef.current.onstart = () => { 
            speechLog.debug('Started listening');
            setIsListening(true); 
            setSpokenText("Listening..."); 
        };
        
        recognitionRef.current.onend = () => {
            speechLog.debug('Ended');
            setIsListening(false);
            // Auto-restart if still in Reading challenge
            // Note: battlingSkillId is intentionally checked from closure - if battle has ended
            // by the time this timeout fires, we don't want to restart (which is the desired behavior)
            if (battlingSkillId === 'reading' || targetId === 'reading') {
                // Small delay before restarting to avoid rapid restarts
                setTimeout(() => {
                    // Double-check that we're still in reading challenge
                    if (battlingSkillId === 'reading') {
                        speechLog.debug('Auto-restarting');
                        recognitionRef.current = null; // Clear ref to allow restart
                        startVoiceListener(targetId);
                    }
                }, 100);
            } else {
                setSpokenText(MIC_OFF_TEXT);
            }
        };
        
        recognitionRef.current.onerror = (event) => {
            if (event.error === 'no-speech') {
                speechLog.debug('No speech detected, continuing...');
            } else if (event.error === 'not-allowed') {
                speechLog.error('Microphone permission denied', event.error, 'Microphone access was denied. Allow it in your browser to play Reading.');
                setSpokenText("Mic permission denied");
                setIsListening(false);
            } else {
                speechLog.error('Recognition error', event.error, 'Speech recognition stopped working. Try the mic button again.');
            }
        };
        
        recognitionRef.current.onresult = (e) => { 
            const t = e.results[e.results.length - 1][0].transcript.toUpperCase().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ""); 
            speechLog.debug('Recognized text', t);
            setSpokenText(t); 
            // Use the ref to get the CURRENT challenge data
            const currentChallenge = challengeDataRef.current;
            if (currentChallenge && currentChallenge.type === 'reading') {
                if (t === currentChallenge.answer || HOMOPHONES[currentChallenge.answer]?.includes(t)) {
                    speechLog.debug('Correct answer!');
                    handleSuccessHit(targetId || battlingSkillId);
                } else if (t && t.length >= MIN_SPOKEN_TEXT_LENGTH) {
                    // Wrong answer - trigger error feedback
                    speechLog.debug('Wrong answer');
                    handleSuccessHit(targetId || battlingSkillId, 'WRONG');
                }
            }
        };
        
        try {
            recognitionRef.current.start();
            speechLog.debug('Start command issued');
        } catch (error) {
            speechLog.error('Failed to start', error, 'The microphone could not be started.');
        }
    };

    // Toggle mic on/off when mic button is clicked
    const toggleMicListener = (targetId) => {
        speechLog.debug('isListening', isListening);
        
        if (!window.webkitSpeechRecognition) {
            speechLog.warn('Web Speech API not available', undefined, 'Speech recognition is not supported in this browser. Use Chrome or Edge.');
            setSpokenText("Mic not available");
            return;
        }
        
        // If currently listening, stop it
        if (recognitionRef.current && isListening) {
            speechLog.debug('Stopping recognition');
            stopVoiceRecognition();
        } else {
            // If not listening, start it
            speechLog.debug('Starting recognition');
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
    
    const getVisibleItems = () => getCarouselItems(selectedIndex, SKILL_DATA);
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

    // Aura for the current mob encounter
    const getAuraForSkill = (skillConfig, userSkill) => getBattleAura(skillConfig.id, userSkill);


    // Startup: preload only what the first screen shows, with a percentage (DEBT-016)
    const startup = useStartupAssets(activeTheme, skills);
    if (!startup.isLoaded) return <LoadingScreen percent={startup.percent} />;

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
            {isCosmeticsMounted && <CosmeticsDrawer 
                isOpen={isCosmeticsOpen} 
                activeTheme={activeTheme} 
                setActiveTheme={handleThemeChange}
                selectedBorder={selectedBorder}
                setSelectedBorder={handleBorderChange}
                borderColor={borderColor}
                setBorderColor={setBorderColor}
                unlockedBorders={unlockedBorders}
                unlockedAchievements={unlockedAchievements}
            />}
            
            {/* Settings drawer overlay - click to close */}
            <DrawerBackdrop isOpen={isSettingsOpen} onClick={() => { setIsSettingsOpen(false); playClick(); }} />
            {isSettingsMounted && <SettingsDrawer 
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
            />}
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
            {isMenuMounted && <MenuDrawer isOpen={isMenuOpen} skills={skills} stats={stats} />}
            
            {/* Bottom Right Bug Report Button */}
            <button 
                type="button"
                aria-label="Report a bug"
                title="Report a bug"
                onClick={() => { setIsMenuOpen(false); setIsCosmeticsOpen(false); setIsSettingsOpen(false); setIsBugReportOpen(true); playClick(); }} 
                className="absolute z-40 bg-stone-800/90 text-white p-3 rounded-lg border-2 border-stone-600 hover:bg-stone-700 transition-all shadow-lg" 
                style={{ bottom: '24px', right: '24px' }}
            >
                <Bug size={48} className="text-red-400" />
            </button>
            
            {/* Backdrop overlay when battling - click to exit */}
            <BattleBackdrop isOpen={Boolean(battlingSkillId)} onClick={endBattle} />
            <main className="flex-1 relative flex flex-col items-center justify-center w-full">
                <div className="z-10 relative mb-[-30px] md:mb-[-50px] pointer-events-none opacity-90"><SafeImage src={currentThemeData.assets.logo} alt="Game Logo" className="w-[480px] md:w-[720px] lg:w-[960px] object-contain drop-shadow-2xl" /></div>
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
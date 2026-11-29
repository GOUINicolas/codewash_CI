import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { Plus, Minus } from 'lucide-react';
import SafeImage from '../ui/SafeImage';
import MobWithAura from '../ui/MobWithAura';
import ParentalVerificationModal from '../ui/ParentalVerificationModal';
import { BASE_ASSETS, HOSTILE_MOBS, CHEST_BLOCKS, BOSS_MOBS, MINIBOSS_MOBS, DIFFICULTY_IMAGES } from '../../constants/gameData';
import { calculateXPToLevel } from '../../utils/gameUtils';
import { AURA_ADJECTIVES } from '../../utils/mobDisplayUtils';
import SkillMinigame from './minigames/SkillMinigame';

const PRESTIGE_LEVEL_THRESHOLD = 20;

const getLevelAppearance = (level) => {
    const appearances = [
        { threshold: 160, text: 'text-rainbow', border: 'border-netherite' },
        { threshold: 140, text: 'text-gray-500', border: 'border-netherite' },
        { threshold: 120, text: 'text-cyan-300', border: 'border-diamond' },
        { threshold: 100, text: 'text-emerald-400', border: 'border-emerald' },
        { threshold: 80, text: 'text-gray-200', border: 'border-iron' },
        { threshold: 60, text: 'text-yellow-400', border: 'border-gold' },
        { threshold: 40, text: 'text-stone-400', border: 'border-stone' },
        { threshold: 20, text: 'text-amber-700', border: 'border-wood' }
    ];
    const appearance = appearances.find(({ threshold }) => level >= threshold);
    return appearance || { text: 'text-white', border: 'border-stone-500' };
};

const getBorderAppearance = (isCenter, selectedBorder, borderColor) => {
    if (!isCenter || !selectedBorder) return { effect: '', style: {} };

    if (selectedBorder === 'solid' || selectedBorder === 'solid-picker') {
        const effectiveColor = selectedBorder === 'solid' ? '#FFD700' : (borderColor || '#FFD700');
        return {
            effect: '',
            style: {
                borderColor: effectiveColor,
                boxShadow: `0 0 20px ${effectiveColor}, 0 0 40px ${effectiveColor}`
            }
        };
    }

    const style = selectedBorder === 'gradient' || selectedBorder === 'sparkle'
        ? { '--border-color': borderColor || '#FFD700' }
        : {};
    return { effect: `border-effect-${selectedBorder}`, style };
};

const getHpPercent = (data) => Math.round(((data.mobHealth || 100) / (data.mobMaxHealth || 100)) * 100);
const getSkillName = (config, themeData) => themeData.skills[config.id]?.name || config.name;
const getCombatMobSource = (mobName, themeData) => HOSTILE_MOBS[mobName] || BOSS_MOBS[mobName] || MINIBOSS_MOBS[mobName] || themeData.assets.mobs[mobName];
const getTopSectionClass = (skillId, isBattling) => skillId === 'memory' && isBattling
    ? 'hidden'
    : 'h-[55%] relative flex items-center justify-center overflow-hidden rounded-t-sm';
const shouldShowCardMob = (isBattling, skillId) => !isBattling || skillId !== 'memory';
const shouldShowDifficultyAdjuster = (isBattling, skillId, unlockedDifficulty) => (
    (!isBattling || skillId !== 'memory') && skillId !== 'cleaning' && unlockedDifficulty > 1
);

const getMobDetails = (skillId, mobName, themeData) => {
    let displayMobName = mobName;
    let mobSrc;

    if (skillId === 'memory') return { mobSrc: 'assets/skills/farm_icon.png', displayMobName };
    if (skillId === 'cleaning') {
        mobSrc = CHEST_BLOCKS[mobName] || themeData.assets.mobs[mobName] || BASE_ASSETS.axolotls.Pink;
        return { mobSrc, displayMobName };
    }

    mobSrc = getCombatMobSource(mobName, themeData);
    if (!mobSrc) {
        displayMobName = 'Zombie';
        mobSrc = HOSTILE_MOBS[displayMobName] || BASE_ASSETS.axolotls.Pink;
    }
    return { mobSrc, displayMobName };
};

const getDisplayMobNameWithAura = (isBattling, mobAura, displayMobName) => {
    if (!isBattling || !mobAura || !AURA_ADJECTIVES[mobAura]) return displayMobName;
    return `${AURA_ADJECTIVES[mobAura]} ${displayMobName}`;
};

const getButtonStyle = (colorStyle) => {
    const gradientMatch = colorStyle?.background?.match(/#([a-fA-F0-9]{6})/g);
    if (!gradientMatch || gradientMatch.length < 2) {
        return {
            background: 'linear-gradient(to bottom, #7e22ce, #581c87)',
            boxShadow: '0 6px 0 #581c87',
            borderColor: '#a855f7'
        };
    }

    const [fromColor, toColor] = gradientMatch;
    const darkenColor = (hex) => {
        const r = Math.max(0, parseInt(hex.slice(1, 3), 16) - 40);
        const g = Math.max(0, parseInt(hex.slice(3, 5), 16) - 40);
        const b = Math.max(0, parseInt(hex.slice(5, 7), 16) - 40);
        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    };
    return {
        background: `linear-gradient(to bottom, ${fromColor}, ${toColor})`,
        boxShadow: `0 6px 0 ${darkenColor(toColor)}`,
        borderColor: fromColor
    };
};

const SkillMobDisplay = ({ showMob, mobAura, mobSrc, displayMobName, displayMobNameWithAura, isHit, bossHealing, damageNumbers }) => showMob && (
    <div className="relative z-10 flex items-center justify-center h-full max-h-[200px] w-full">
        {mobAura ? (
            <MobWithAura mobSrc={mobSrc} aura={mobAura} displayName={displayMobNameWithAura} size="100%" isHit={isHit} bossHealing={bossHealing} />
        ) : (
            <SafeImage
                key={displayMobName}
                src={mobSrc}
                alt={displayMobName}
                className={`relative z-10 max-w-full max-h-full object-contain drop-shadow-[4px_4px_0_rgba(0,0,0,0.5)] transition-transform duration-100 ${isHit ? 'animate-knockback' : bossHealing ? 'animate-shake' : 'animate-bob'} ${bossHealing ? 'brightness-150 hue-rotate-90' : ''}`}
            />
        )}
        {damageNumbers.map(dmg => (
            <div key={dmg.id} className="absolute text-5xl font-bold text-red-500 animate-bounce pointer-events-none whitespace-nowrap" style={{ left: `calc(50% + ${dmg.x}px)`, top: `calc(50% + ${dmg.y}px)`, textShadow: '2px 2px 0 #000' }}>
                -{dmg.val}
            </div>
        ))}
    </div>
);

const SkillCardTop = ({ config, isBattling, skillName, level, levelTextColor, topSectionBaseClass, mobProps }) => (
    <div className={topSectionBaseClass} style={config.colorStyle}>
        <div className="absolute inset-0 opacity-30 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
        {!isBattling && <div className="absolute top-2 left-2 bg-black/50 px-2 py-1 rounded text-white border border-white/20 z-20"><div className="text-xs text-gray-400 uppercase">{skillName}</div><div className="text-lg leading-none">{config.fantasyName}</div></div>}
        {!isBattling && <div className="absolute top-2 right-2 z-20"><div className={`bg-black/60 px-3 py-1 rounded border border-white/20 text-3xl font-bold ${levelTextColor}`}>Lvl {level}</div></div>}
        <SkillMobDisplay {...mobProps} />
        {config.id !== 'memory' && !isBattling && <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 px-6 py-2 rounded-full text-white border-2 border-white/30 text-xl font-bold tracking-wide z-10 shadow-lg whitespace-nowrap min-w-max">{mobProps.displayMobName}</div>}
    </div>
);

const SkillHealthBar = ({ isVisible, hpPercent }) => isVisible && (
    <div className="bg-[#1a1a1a] p-2 border-t-4 border-b-4 border-black relative">
        <div className="flex justify-between text-gray-400 text-xs mb-1 uppercase"><span>HP</span><span>{hpPercent}%</span></div>
        <div className="w-full h-6 bg-[#333] rounded-full overflow-hidden border-2 border-[#555] relative">
            <div className="h-full bg-gradient-to-r from-red-600 to-red-500 transition-all duration-200" style={{ width: `${hpPercent}%` }}></div>
        </div>
    </div>
);

const SkillBattleProgress = ({ difficulty, level, xp }) => {
    const xpToLevel = calculateXPToLevel(difficulty, level);
    const xpPercent = Math.min(100, (xp / xpToLevel) * 100);
    return (
        <div className="mt-2 bg-[#1a1a1a] p-2 rounded border border-[#333]">
            <div className="flex justify-between text-gray-400 text-xs mb-1 uppercase"><span>XP</span><span>{xp} / {xpToLevel}</span></div>
            <div className="w-full h-4 bg-[#333] rounded-full overflow-hidden border border-[#555] relative">
                <div className="h-full bg-gradient-to-r from-green-600 to-green-400 transition-all duration-300" style={{ width: `${xpPercent}%` }}></div>
            </div>
        </div>
    );
};

const SkillCardFooter = ({ isBattling, config, difficulty, themeData, challenge, isListening, spokenText, onMicClick, onMathSubmit, onRequestVerification, data, onStartBattle, buttonStyle }) => (
    <div className={config.id === 'memory' && isBattling ? 'h-full bg-[#3a3a3a] p-4 flex flex-col relative rounded-lg' : 'flex-1 bg-[#3a3a3a] p-4 flex flex-col relative rounded-b-sm'}>
        {isBattling ? (
            <div className="flex flex-col h-full animate-in slide-in-from-bottom-10 duration-300">
                <SkillMinigame config={config} isBattling={isBattling} difficulty={difficulty} themeData={themeData} challenge={challenge} isListening={isListening} spokenText={spokenText} onMicClick={onMicClick} onComplete={onMathSubmit} onRequestVerification={onRequestVerification} />
                <SkillBattleProgress difficulty={difficulty} level={data.level} xp={data.xp} />
            </div>
        ) : (
            <div className="flex-1 flex flex-col items-center justify-center">
                <p className="text-gray-400 text-center mb-4 px-2">{config.taskDescription}</p>
                <button onClick={onStartBattle} style={buttonStyle} className="w-full text-white text-3xl font-bold py-6 rounded-lg active:shadow-none active:translate-y-[6px] transition-all border-2 uppercase tracking-wider">
                    {config.actionName}
                </button>
            </div>
        )}
    </div>
);

const SkillCardFace = ({ config, data, isCenter, isBattlingCenter, appliedBorderEffect, borderClass, borderStyle, levelTextColor, skillName, topSectionBaseClass, mobProps, hpPercent, difficulty, themeData, challenge, isListening, spokenText, onMicClick, onMathSubmit, onRequestVerification, onStartBattle, buttonStyle, isBattling }) => (
    <div className={`bg-[#2b2b2b] border-4 rounded-lg overflow-visible flex flex-col transition-all duration-500 ${isCenter ? `${appliedBorderEffect} ${!appliedBorderEffect ? borderClass : ''}` : 'border-stone-700'} w-[300px] h-[600px] ${!isBattlingCenter ? 'relative' : ''}`} style={isCenter ? borderStyle : {}}>
        {isCenter && data.level >= PRESTIGE_LEVEL_THRESHOLD && <div className="gem-socket"><div className="gem-stone"></div></div>}
        <SkillCardTop config={config} isBattling={isBattling} skillName={skillName} level={data.level} levelTextColor={levelTextColor} topSectionBaseClass={topSectionBaseClass} mobProps={mobProps} />
        <SkillHealthBar isVisible={!isBattling || config.id !== 'memory'} hpPercent={hpPercent} />
        <SkillCardFooter
            isBattling={isBattling}
            config={config}
            difficulty={difficulty}
            themeData={themeData}
            challenge={challenge}
            isListening={isListening}
            spokenText={spokenText}
            onMicClick={onMicClick}
            onMathSubmit={onMathSubmit}
            onRequestVerification={onRequestVerification}
            data={data}
            onStartBattle={onStartBattle}
            buttonStyle={buttonStyle}
        />
    </div>
);

const SkillBattleOverlay = ({ cardContent, config, displayMobNameWithAura, skillName, data, levelTextColor, onEndBattle, showParentalModal, onCloseModal, onVerified }) => (
    <>
        {ReactDOM.createPortal(
            <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onEndBattle}>
                <div className="flex items-center justify-center relative" onClick={(e) => e.stopPropagation()}>
                    <div style={{ transform: 'scale(1.5)', transformOrigin: 'center center' }}>{cardContent}</div>
                    {!['memory', 'cleaning'].includes(config.id) && (
                        <div className="absolute left-[calc(50%+225px+30px)] top-0" style={{ transform: 'scale(1.5)', transformOrigin: 'left top' }}>
                            <div className="relative w-[175px] bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-50 border-4 border-amber-800 rounded-lg overflow-hidden" style={{ boxShadow: '0 0 30px rgba(0,0,0,0.8), inset 0 0 20px rgba(251,191,36,0.3)' }}>
                                <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-red-700"></div>
                                <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-red-700"></div>
                                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-red-700"></div>
                                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-red-700"></div>
                                <div className="bg-gradient-to-b from-red-700 to-red-800 p-2 border-b-4 border-amber-900 relative">
                                    <div className="text-yellow-300 text-sm font-black uppercase tracking-wider text-center" style={{ textShadow: '2px 2px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000' }}>⚔ BATTLE ⚔</div>
                                    <div className="absolute top-1 left-2 w-2 h-2 bg-amber-900 rounded-full border border-amber-950"></div>
                                    <div className="absolute top-1 right-2 w-2 h-2 bg-amber-900 rounded-full border border-amber-950"></div>
                                </div>
                                <div className="p-2 space-y-1.5">
                                    <div className="bg-amber-900/20 border-2 border-amber-900/40 rounded p-1.5">
                                        <div className="text-[8px] text-amber-900 uppercase font-bold tracking-wide">Target</div>
                                        <div className="text-stone-900 font-black text-sm leading-tight">{displayMobNameWithAura}</div>
                                    </div>
                                    <div className="flex gap-1.5">
                                        <div className="flex-1 bg-amber-900/20 border-2 border-amber-900/40 rounded p-1.5">
                                            <div className="text-[8px] text-amber-900 uppercase font-bold">Skill</div>
                                            <div className="text-stone-900 font-bold text-xs leading-tight">{skillName}</div>
                                        </div>
                                        <div className="flex-1 bg-amber-900/20 border-2 border-amber-900/40 rounded p-1.5">
                                            <div className="text-[8px] text-amber-900 uppercase font-bold">Level</div>
                                            <div className={`font-black text-base leading-tight ${levelTextColor}`} style={{ WebkitTextStroke: '0.5px rgba(0,0,0,0.5)', filter: 'drop-shadow(1px 1px 0 rgba(0,0,0,0.3))' }}>{data.level}</div>
                                        </div>
                                    </div>
                                    <div className="bg-amber-900/20 border-2 border-amber-900/40 rounded p-1.5">
                                        <div className="text-[8px] text-amber-900 uppercase font-bold mb-0.5">Quest</div>
                                        <div className="text-stone-800 text-[10px] leading-snug italic font-medium">{config.taskDescription}</div>
                                    </div>
                                </div>
                                <div className="bg-gradient-to-t from-amber-900 to-amber-800 p-1 border-t-4 border-amber-950">
                                    <div className="text-center text-yellow-200 text-[8px] font-bold uppercase tracking-widest">{config.fantasyName}</div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>,
            document.body
        )}
        <ParentalVerificationModal isOpen={showParentalModal} onClose={onCloseModal} onVerified={onVerified} />
    </>
);

const SkillDifficultyAdjuster = ({ isVisible, difficulty, unlockedDifficulty, setDifficulty }) => isVisible && (
    <div className="absolute -top-10 left-0 flex items-center gap-2 z-20">
        <button onClick={() => setDifficulty(Math.max(1, difficulty - 1))} className="bg-stone-700 text-white rounded p-1 border border-stone-500 hover:bg-stone-600"><Minus size={16} /></button>
        <div className="relative">
            <SafeImage src={DIFFICULTY_IMAGES[difficulty] || DIFFICULTY_IMAGES[1]} alt={`Difficulty ${difficulty}`} className="w-8 h-8 object-contain" />
            <span className="absolute -bottom-1 -right-1 bg-black/90 text-yellow-400 text-xs font-bold px-1 rounded border border-yellow-500/50 min-w-[16px] text-center">{difficulty}</span>
        </div>
        <button onClick={() => setDifficulty(Math.min(unlockedDifficulty, difficulty + 1))} className="bg-stone-700 text-white rounded p-1 border border-stone-500 hover:bg-stone-600"><Plus size={16} /></button>
    </div>
);

const SkillCard = ({ config, data, themeData, isCenter, isBattling, mobName, mobAura, challenge, isListening, spokenText, damageNumbers, onStartBattle, onEndBattle, onMathSubmit, onMicClick, difficulty, setDifficulty, unlockedDifficulty, selectedBorder, borderColor, bossHealing }) => {
    const [isHit, setIsHit] = useState(false);
    const prevDamageCount = useRef(0);
    const [showParentalModal, setShowParentalModal] = useState(false);

    // Handler for when parental verification succeeds for Cleaning skill
    const handleParentalVerified = useCallback(() => {
        setShowParentalModal(false);
        onMathSubmit(challenge?.answer);
    }, [onMathSubmit, challenge]);

    const hpPercent = getHpPercent(data);
    const levelAppearance = getLevelAppearance(data.level);
    const { effect: appliedBorderEffect, style: borderStyle } = getBorderAppearance(isCenter, selectedBorder, borderColor);
    const skillName = getSkillName(config, themeData);
    const mobDetails = getMobDetails(config.id, mobName, themeData);
    const { mobSrc, displayMobName } = mobDetails;
    const displayMobNameWithAura = getDisplayMobNameWithAura(isBattling, mobAura, displayMobName);
    const buttonStyle = getButtonStyle(config.colorStyle);

    useEffect(() => {
        if (damageNumbers.length > prevDamageCount.current) { setIsHit(true); setTimeout(() => setIsHit(false), 400); }
        prevDamageCount.current = damageNumbers.length;
    }, [damageNumbers]);

    const topSectionBaseClass = getTopSectionClass(config.id, isBattling);

    const isBattlingCenter = isBattling && isCenter;

    const cardContent = (
        <SkillCardFace
            config={config}
            data={data}
            isCenter={isCenter}
            isBattlingCenter={isBattlingCenter}
            appliedBorderEffect={appliedBorderEffect}
            borderClass={levelAppearance.border}
            borderStyle={borderStyle}
            levelTextColor={levelAppearance.text}
            skillName={skillName}
            topSectionBaseClass={topSectionBaseClass}
            mobProps={{
                showMob: shouldShowCardMob(isBattling, config.id),
                mobAura,
                mobSrc,
                displayMobName,
                displayMobNameWithAura,
                isHit,
                bossHealing,
                damageNumbers
            }}
            hpPercent={hpPercent}
            difficulty={difficulty}
            themeData={themeData}
            challenge={challenge}
            isListening={isListening}
            spokenText={spokenText}
            onMicClick={onMicClick}
            onMathSubmit={onMathSubmit}
            onRequestVerification={() => setShowParentalModal(true)}
            onStartBattle={onStartBattle}
            buttonStyle={buttonStyle}
            isBattling={isBattling}
        />
    );

    if (isBattlingCenter) {
        return (
            <SkillBattleOverlay
                cardContent={cardContent}
                config={config}
                displayMobNameWithAura={displayMobNameWithAura}
                skillName={skillName}
                data={data}
                levelTextColor={levelAppearance.text}
                onEndBattle={onEndBattle}
                showParentalModal={showParentalModal}
                onCloseModal={() => setShowParentalModal(false)}
                onVerified={handleParentalVerified}
            />
        );
    }

    return (
        <div className="relative">
            <SkillDifficultyAdjuster
                isVisible={shouldShowDifficultyAdjuster(isBattling, config.id, unlockedDifficulty)}
                difficulty={difficulty}
                unlockedDifficulty={unlockedDifficulty}
                setDifficulty={setDifficulty}
            />
            {cardContent}
            <ParentalVerificationModal
                isOpen={showParentalModal}
                onClose={() => setShowParentalModal(false)}
                onVerified={handleParentalVerified}
            />
        </div>
    );
};

export default SkillCard;

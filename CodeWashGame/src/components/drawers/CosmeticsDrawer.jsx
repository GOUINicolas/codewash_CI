import React, { useState } from 'react';
import { Sparkles, Flame, Snowflake, Zap, Skull, Star, Activity, Atom, Droplet, Grid3x3, Gem, Info } from 'lucide-react';
import SafeImage from '../ui/SafeImage';
import { THEMES_LIST } from '../../constants/gameData';
import { ACHIEVEMENTS } from '../../constants/achievements';

const BORDER_EFFECTS = [
    { id: 'solid', name: 'Default', badge: null, description: 'Eternal golden radiance', icon: Star },
    { id: 'solid-picker', name: 'Default', badge: 'Wood', description: 'Customizable eternal glow', icon: Star },
    { id: 'gradient', name: 'Copper', badge: 'Stone', description: 'Mesmerizing arcane rotation', icon: Atom },
    { id: 'sparkle', name: 'Cloudy', badge: 'Gold', description: 'Celestial stardust shimmer', icon: Sparkles },
    { id: 'electric', name: 'Lightning Rod', badge: 'Iron', description: 'Thunderous plasma surge', icon: Zap },
    { id: 'lifestream', name: 'Lifestream', badge: 'Emerald', description: 'Flowing ethereal energy', icon: Activity },
    { id: 'frost', name: 'Frost', badge: 'Diamond', description: 'Glacial crystal majesty', icon: Snowflake },
    { id: 'fire', name: 'Lava', badge: 'Netherite', description: 'Infernal blazing fury', icon: Flame },
    { id: 'shadow', name: 'Nether Portal', badge: 'Obsidian', description: 'Abyssal void whispers', icon: Skull },
    { id: 'rainbow', name: 'Legendary!', badge: 'Star', description: 'Prismatic legendary aura', icon: Gem }
];

// Achievement-unlocked border effects
const ACHIEVEMENT_EFFECTS = [
    { id: 'livewire', name: 'Live Wire', achievement: 'speed_demon', description: 'Volatile electric arcs', icon: Zap },
    { id: 'void', name: 'Cosmic Void', achievement: 'world_ender', description: 'Infinite starlit expanse', icon: Atom },
    { id: 'toxic', name: 'Toxin', achievement: 'monster_manual', description: 'Caustic acid drip', icon: Droplet },
    { id: 'holo', name: 'Hologram', achievement: 'perfectionist', description: 'Digital reality glitch', icon: Grid3x3 },
    { id: 'crystal', name: 'Crystalline', achievement: 'full_set', description: 'Prismatic shard array', icon: Gem }
];

const getTooltipPosition = (index) => index % 3 === 2 ? 'right-full mr-2' : 'left-full ml-2';
const isSolidEffect = (effectId) => effectId === 'solid' || effectId === 'solid-picker';
const shouldShowEffectColorPicker = (effectId, isSelected, showColorPicker) => effectId === 'solid-picker' && isSelected && showColorPicker;

const getEffectButtonClass = (unlocked, isSelected) => {
    if (!unlocked) return 'bg-slate-800/50 border-slate-600 opacity-70 cursor-not-allowed';
    if (isSelected) return 'bg-yellow-900/30 border-yellow-400 ring-2 ring-yellow-400/20';
    return 'bg-slate-800/70 border-slate-600 hover:border-yellow-400/50 hover:scale-105';
};

const getEffectTitleClass = (unlocked) => unlocked ? 'text-yellow-400' : 'text-slate-500';
const getEffectDescriptionClass = (unlocked) => unlocked ? 'text-slate-400' : 'text-slate-600';
const getEffectPreviewStyle = (effectId, borderColor) => {
    const color = effectId === 'solid' ? '#FFD700' : borderColor;
    if (effectId === 'solid' || effectId === 'solid-picker') {
        return { borderColor: color, boxShadow: `0 0 20px ${color}` };
    }
    if (effectId === 'gradient' || effectId === 'sparkle') return { '--border-color': borderColor };
    return {};
};

const EffectColorPicker = ({ borderColor, setBorderColor }) => (
    <div className="mt-2 p-2 bg-slate-900/80 rounded border border-slate-600 w-full">
        <div className="flex items-center gap-2">
            <input type="color" value={borderColor} onChange={(e) => setBorderColor(e.target.value)} className="w-10 h-10 rounded cursor-pointer border-2 border-slate-600" onClick={(e) => e.stopPropagation()} />
            <div className="flex-1">
                <div className="text-[9px] text-slate-400 mb-0.5">Color</div>
                <div className="text-[11px] font-mono text-white">{borderColor.toUpperCase()}</div>
            </div>
        </div>
    </div>
);

const BorderEffectCardBase = ({ effect, unlocked, isSelected, IconComponent, tooltip, previewStyle, onClick, children }) => (
    <div className="relative group">
        <button onClick={onClick} disabled={!unlocked} className={`relative p-3 rounded-lg border-2 transition-all duration-300 w-full ${getEffectButtonClass(unlocked, isSelected)}`}>
            <div className="flex flex-col gap-2 items-center">
                <div className="flex items-center justify-center gap-2">
                    <div className={`w-24 h-24 rounded border-4 flex items-center justify-center ${isSolidEffect(effect.id) ? '' : `border-effect-${effect.id}`}`} style={previewStyle}>
                        {React.createElement(IconComponent, { size: 32, className: unlocked ? 'text-slate-300' : 'text-slate-600' })}
                    </div>
                    {!unlocked && <Info size={16} className="text-slate-500" />}
                </div>
                <div className="text-center">
                    <div className={`text-sm font-bold ${getEffectTitleClass(unlocked)}`}>{effect.name}</div>
                    <div className={`text-xs ${getEffectDescriptionClass(unlocked)}`}>{effect.description}</div>
                </div>
                {isSelected && <div className="absolute top-1 right-1 bg-yellow-400 text-black text-[9px] font-bold px-1.5 py-0.5 rounded">ACTIVE</div>}
                {children}
            </div>
        </button>
        {tooltip}
    </div>
);

const BadgeEffectTooltip = ({ effect, IconComponent, unlocked, tooltipPosition }) => {
    if (unlocked || !effect.badge) return null;
    return (
        <div className={`absolute z-50 ${tooltipPosition} top-0 w-48 bg-slate-900 border-2 border-yellow-400 rounded-lg shadow-2xl p-3 opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-all duration-200 pointer-events-none`}>
            <div className="flex items-start gap-2 mb-2">
                <div className="p-1.5 rounded bg-slate-700">{React.createElement(IconComponent, { size: 20, className: 'text-slate-400' })}</div>
                <div className="flex-1">
                    <h4 className="text-sm font-bold text-slate-300">{effect.badge} Badge Required</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Earn the {effect.badge} badge to unlock this effect</p>
                </div>
            </div>
            <div className="text-xs px-2 py-1 rounded bg-red-900/30 text-red-400">✗ Locked</div>
        </div>
    );
};

const BorderEffectCard = ({ effect, index, isBorderUnlocked, selectedBorder, setSelectedBorder, borderColor, setBorderColor, showColorPicker, setShowColorPicker }) => {
    const unlocked = isBorderUnlocked(effect.badge);
    const isSelected = selectedBorder === effect.id;
    const showPicker = shouldShowEffectColorPicker(effect.id, isSelected, showColorPicker);
    const IconComponent = effect.icon;
    const tooltipPosition = getTooltipPosition(index);
    const handleClick = () => {
        if (!unlocked) return;
        if (effect.id === 'solid-picker' && isSelected) {
            setShowColorPicker(!showColorPicker);
            return;
        }
        setSelectedBorder(effect.id);
        setShowColorPicker(false);
    };

    return (
        <BorderEffectCardBase
            effect={effect}
            unlocked={unlocked}
            isSelected={isSelected}
            IconComponent={IconComponent}
            previewStyle={getEffectPreviewStyle(effect.id, borderColor)}
            onClick={handleClick}
            tooltip={<BadgeEffectTooltip effect={effect} IconComponent={IconComponent} unlocked={unlocked} tooltipPosition={tooltipPosition} />}
        >
            {showPicker && <EffectColorPicker borderColor={borderColor} setBorderColor={setBorderColor} />}
        </BorderEffectCardBase>
    );
};

const AchievementEffectTooltip = ({ achievement, IconComponent, unlocked, tooltipPosition }) => (
    <div className={`absolute z-50 ${tooltipPosition} top-0 w-64 bg-slate-900 border-2 border-yellow-400 rounded-lg shadow-2xl p-3 opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-all duration-200 pointer-events-none`}>
        <div className="flex items-start gap-2 mb-2">
            {achievement && (
                <>
                    <div className={`p-1.5 rounded ${unlocked ? 'bg-yellow-400/20' : 'bg-slate-700'}`}>
                        {React.createElement(IconComponent, { size: 20, className: unlocked ? 'text-yellow-400' : 'text-slate-400' })}
                    </div>
                    <div className="flex-1">
                        <h4 className={`text-sm font-bold ${unlocked ? 'text-yellow-400' : 'text-slate-300'}`}>{achievement.name}</h4>
                        <p className="text-xs text-slate-400 mt-0.5">{achievement.description}</p>
                    </div>
                </>
            )}
        </div>
        <div className={`text-xs px-2 py-1 rounded ${unlocked ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400'}`}>
            {unlocked ? '✓ Unlocked' : '✗ Locked'}
        </div>
    </div>
);

const AchievementEffectCard = ({ effect, index, isAchievementEffectUnlocked, selectedBorder, setSelectedBorder, setShowColorPicker }) => {
    const unlocked = isAchievementEffectUnlocked(effect.achievement);
    const isSelected = selectedBorder === effect.id;
    const IconComponent = effect.icon;
    const achievement = ACHIEVEMENTS[effect.achievement];
    const totalIndex = BORDER_EFFECTS.length + index;
    const tooltipPosition = getTooltipPosition(totalIndex);
    const handleClick = () => {
        if (!unlocked) return;
        setSelectedBorder(effect.id);
        setShowColorPicker(false);
    };

    return (
        <BorderEffectCardBase
            effect={effect}
            unlocked={unlocked}
            isSelected={isSelected}
            IconComponent={IconComponent}
            previewStyle={{}}
            onClick={handleClick}
            tooltip={<AchievementEffectTooltip achievement={achievement} IconComponent={IconComponent} unlocked={unlocked} tooltipPosition={tooltipPosition} />}
        />
    );
};

const CosmeticsDrawer = ({ 
    isOpen, 
    activeTheme, 
    setActiveTheme, 
    selectedBorder, 
    setSelectedBorder, 
    borderColor, 
    setBorderColor, 
    unlockedBorders,
    unlockedAchievements = [] // New prop for unlocked achievements
}) => {
    const [showColorPicker, setShowColorPicker] = useState(false);
    
    const isBorderUnlocked = (badge) => {
        // Default (locked on yellow) is always unlocked
        if (badge === null) return true;
        // Check if the badge is unlocked
        return unlockedBorders.includes(badge);
    };
    
    const isAchievementEffectUnlocked = (achievementId) => {
        return unlockedAchievements.includes(achievementId);
    };

    return (
        <div 
            className={`fixed h-full w-[85%] md:w-[60%] bg-[#0f172a]/95 backdrop-blur-xl z-50 border-r-4 border-slate-700 shadow-2xl transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
            style={{ top: 0, left: 0 }}
        >
            <div className="p-6 h-full flex flex-col justify-start gap-6 overflow-y-auto scrollbar-hide text-slate-200 font-sans">
                <div className="flex justify-between items-center border-b-2 border-slate-700 pb-4 shrink-0">
                    <h2 className="text-4xl text-yellow-400 font-bold uppercase tracking-widest drop-shadow-md" style={{ fontFamily: '"VT323", monospace' }}>
                        Themes & Cosmetics
                    </h2>
                </div>
                
                {/* Theme Selection */}
                <div>
                    <h3 className="text-xl text-blue-300 mb-5 font-bold flex items-center gap-3 uppercase tracking-wider">
                        <Sparkles size={20} /> Theme Select
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                        {THEMES_LIST.map(theme => (
                            <button 
                                key={theme.id} 
                                onClick={() => setActiveTheme(theme.id)} 
                                disabled={activeTheme === theme.id} 
                                className={`h-24 rounded-lg border-2 overflow-hidden relative transition-all duration-300 shadow-lg group ${
                                    activeTheme === theme.id 
                                        ? 'border-yellow-400 ring-2 ring-yellow-400/20 opacity-100 cursor-default' 
                                        : 'border-slate-600 hover:scale-105 hover:border-white opacity-60 hover:opacity-100'
                                }`}
                            >
                                <SafeImage 
                                    src={theme.img} 
                                    alt={theme.name} 
                                    className={`w-full h-full object-cover ${activeTheme === theme.id ? 'grayscale-0' : 'grayscale'}`} 
                                />
                                <div className={`absolute inset-0 bg-black/60 flex items-center justify-center transition-opacity ${
                                    activeTheme === theme.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                                }`}>
                                    <span className={`text-lg font-bold uppercase tracking-widest ${
                                        activeTheme === theme.id ? 'text-yellow-400' : 'text-white'
                                    }`}>
                                        {theme.name}
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Border Effect Selection - Optimized Grid Layout */}
                <div>
                    <h3 className="text-xl text-blue-300 mb-4 font-bold flex items-center gap-3 uppercase tracking-wider">
                        <Sparkles size={20} /> Border Effects
                    </h3>
                    <div className="grid grid-cols-3 gap-3">
                        {/* All border effects (badge-unlocked and achievement-unlocked) */}
                        {BORDER_EFFECTS.map((effect, index) => (
                            <BorderEffectCard
                                key={effect.id}
                                effect={effect}
                                index={index}
                                isBorderUnlocked={isBorderUnlocked}
                                selectedBorder={selectedBorder}
                                setSelectedBorder={setSelectedBorder}
                                borderColor={borderColor}
                                setBorderColor={setBorderColor}
                                showColorPicker={showColorPicker}
                                setShowColorPicker={setShowColorPicker}
                            />
                        ))}
                        
                        {/* Achievement-unlocked effects */}
                        {ACHIEVEMENT_EFFECTS.map((effect, index) => (
                            <AchievementEffectCard
                                key={effect.id}
                                effect={effect}
                                index={index}
                                isAchievementEffectUnlocked={isAchievementEffectUnlocked}
                                selectedBorder={selectedBorder}
                                setSelectedBorder={setSelectedBorder}
                                setShowColorPicker={setShowColorPicker}
                            />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CosmeticsDrawer;

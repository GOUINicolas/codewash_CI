import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SafeImage from '../../ui/SafeImage';
import { BASE_ASSETS, DIFFICULTY_CONTENT } from '../../../constants/gameData';
import { getSfxVolume, playClick } from '../../../utils/soundManager';

const MAX_TEMPO_DELAY = 800;
const MIN_TEMPO_DELAY = 200;
const AXOLOTL_NOTE_MAP = { Pink: 'c4', Cyan: 'd4', Gold: 'e4', Brown: 'f4', Blue: 'g4', Red: 'a4', Green: 'b4', Black: 'g5' };
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (start, end, t) => start + (end - start) * clamp(t, 0, 1);

const getTempoDelays = (completedRounds, difficulty) => {
    const round = completedRounds + 1;
    const startingDelay = lerp(MAX_TEMPO_DELAY, MIN_TEMPO_DELAY, (difficulty - 1) / 6);
    const maxRunwayRounds = lerp(10, 1, (difficulty - 1) / 6);
    const runwayProgress = maxRunwayRounds > 1 ? (round - 1) / (maxRunwayRounds - 1) : 1;
    const onDelay = clamp(lerp(startingDelay, MIN_TEMPO_DELAY, runwayProgress), MIN_TEMPO_DELAY, MAX_TEMPO_DELAY);
    const offDelay = Math.max(100, Math.round(onDelay * 0.35));
    return { onDelay, offDelay };
};

const PatternGame = ({ isBattling, difficulty, onComplete }) => {
    const [sequence, setSequence] = useState([]);
    const [playerIndex, setPlayerIndex] = useState(0);
    const [isShowingSequence, setIsShowingSequence] = useState(false);
    const [completedRounds, setCompletedRounds] = useState(0);
    const [litAxolotl, setLitAxolotl] = useState(null);
    const [gameActive, setGameActive] = useState(false);
    const sessionStartedRef = useRef(false);

    const patternConfig = DIFFICULTY_CONTENT.patterns[difficulty] || DIFFICULTY_CONTENT.patterns[1];
    const axolotlCount = patternConfig.axolotlCount || 2;
    const shouldResetSequence = patternConfig.resetSequence || false;
    const axolotlColors = useMemo(() => Object.keys(BASE_ASSETS.axolotls).slice(0, Math.min(axolotlCount, Object.keys(BASE_ASSETS.axolotls).length)), [axolotlCount]);

    const playAxolotlNote = useCallback((color) => {
        const noteName = AXOLOTL_NOTE_MAP[color];
        if (!noteName) return playClick();
        const audio = new Audio(`assets/sounds/axolotl/${noteName}.wav`);
        audio.volume = getSfxVolume();
        audio.play().catch(() => playClick());
    }, []);

    const playSequence = useCallback((nextSequence, roundsCompleted = 0) => {
        setIsShowingSequence(true);
        setPlayerIndex(0);
        let i = 0;
        const { onDelay, offDelay } = getTempoDelays(roundsCompleted, difficulty);
        const playNext = () => {
            if (i < nextSequence.length) {
                setLitAxolotl(nextSequence[i]);
                playAxolotlNote(nextSequence[i]);
                setTimeout(() => {
                    setLitAxolotl(null);
                    i++;
                    setTimeout(playNext, offDelay);
                }, onDelay);
            } else {
                setIsShowingSequence(false);
            }
        };
        setTimeout(playNext, 500);
    }, [difficulty, playAxolotlNote]);

    const startGame = useCallback(() => {
        const firstColor = axolotlColors[Math.floor(Math.random() * axolotlColors.length)];
        const newSequence = [firstColor];
        setSequence(newSequence);
        setPlayerIndex(0);
        setCompletedRounds(0);
        setGameActive(true);
        playSequence(newSequence);
    }, [axolotlColors, playSequence]);

    useEffect(() => {
        if (isBattling && !sessionStartedRef.current) {
            sessionStartedRef.current = true;
            startGame();
        } else if (!isBattling) {
            sessionStartedRef.current = false;
            setSequence([]);
            setPlayerIndex(0);
            setIsShowingSequence(false);
            setCompletedRounds(0);
            setLitAxolotl(null);
            setGameActive(false);
        }
    }, [isBattling, startGame]);

    const handleAxolotlClick = (color) => {
        if (isShowingSequence || !gameActive) return;
        playAxolotlNote(color);
        if (color === sequence[playerIndex]) {
            if (playerIndex === sequence.length - 1) {
                const matchAudio = new Audio(BASE_ASSETS.audio.match);
                matchAudio.volume = getSfxVolume();
                matchAudio.play().catch(() => {});
                const newRounds = completedRounds + 1;
                setCompletedRounds(newRounds);
                const damage = Math.round(newRounds * 1.5);
                setTimeout(() => onComplete('WIN', damage), 300);

                let newSequence;
                if (shouldResetSequence) {
                    newSequence = [];
                    for (let i = 0; i < sequence.length + 1; i++) newSequence.push(axolotlColors[Math.floor(Math.random() * axolotlColors.length)]);
                } else {
                    newSequence = [...sequence, axolotlColors[Math.floor(Math.random() * axolotlColors.length)]];
                }
                setSequence(newSequence);
                setPlayerIndex(0);
                setTimeout(() => playSequence(newSequence, newRounds), 800);
            } else {
                setPlayerIndex(playerIndex + 1);
            }
        } else {
            const mismatchAudio = new Audio(BASE_ASSETS.audio.mismatch);
            mismatchAudio.volume = getSfxVolume();
            mismatchAudio.play().catch(() => {});
            setGameActive(false);
        }
    };

    return (
        <div className="w-full flex flex-col items-center gap-1">
            <div className="text-white text-lg font-bold py-1">
                Round: {completedRounds} {isShowingSequence && <span className="text-yellow-400 animate-pulse">Watch!</span>}
                {!isShowingSequence && gameActive && <span className="text-green-400">Your turn!</span>}
            </div>
            <div className="relative w-[240px] h-[240px]">
                {axolotlColors.map((color, index) => {
                    const angle = (index * (360 / axolotlColors.length) - 90) * (Math.PI / 180);
                    const radius = 85;
                    const x = 120 + radius * Math.cos(angle) - 40;
                    const y = 120 + radius * Math.sin(angle) - 40;
                    const isLit = litAxolotl === color;
                    return (
                        <div key={color} onClick={() => handleAxolotlClick(color)} className={`absolute w-[80px] h-[80px] cursor-pointer transition-all duration-200 rounded-full p-1 ${isLit ? 'scale-125 ring-4 ring-yellow-400 brightness-150 z-10' : 'hover:scale-110'} ${isShowingSequence ? 'pointer-events-none' : ''}`} style={{ left: x, top: y }}>
                            <SafeImage src={BASE_ASSETS.axolotls[color]} alt={color} className="w-full h-full object-contain drop-shadow-lg" />
                            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 text-[10px] text-white bg-black/60 px-1 rounded">{color}</span>
                        </div>
                    );
                })}
            </div>
            {!gameActive && completedRounds > 0 && (
                <div className="flex flex-col items-center gap-3">
                    <div className="text-red-400 text-lg font-bold animate-pulse">Game Over! Rounds: {completedRounds}</div>
                    <button onClick={startGame} className="bg-blue-600 hover:bg-blue-500 text-white text-xl font-bold py-3 px-6 rounded shadow-[0_4px_0_#1e40af] active:shadow-none active:translate-y-[4px] transition-all">Retry</button>
                </div>
            )}
        </div>
    );
};

export default PatternGame;

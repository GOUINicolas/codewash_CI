import React, { useRef, useState } from 'react';
import { getSfxVolume } from '../../../utils/soundManager';
import { BASE_ASSETS } from '../../../constants/gameData';

const MathGame = ({ challenge, onComplete }) => {
    const [inputState, setInputState] = useState({ challenge, value: '' });
    const [isWrong, setIsWrong] = useState(false);
    const inputRef = useRef(null);
    const input = inputState.challenge === challenge ? inputState.value : '';

    const playMismatch = () => {
        const audio = new Audio(BASE_ASSETS.audio.mismatch);
        audio.volume = getSfxVolume();
        audio.play().catch(() => {});
    };

    const handleChange = (event) => {
        const value = event.target.value.replace(/[^0-9-]/g, '');
        setInputState({ challenge, value });
        if (value === String(challenge?.answer)) {
            onComplete(value);
            setInputState({ challenge, value: '' });
        } else if (value.length === String(challenge?.answer).length) {
            setIsWrong(true);
            playMismatch();
            onComplete('WRONG');
            setTimeout(() => {
                setIsWrong(false);
                setInputState({ challenge, value: '' });
                setTimeout(() => inputRef.current?.focus(), 10);
            }, 500);
        }
    };

    return (
        <div className="relative w-full flex justify-center">
            <input ref={inputRef} type="text" inputMode="numeric" pattern="[0-9]*" value={input} onChange={handleChange} className="absolute inset-0 opacity-0 cursor-pointer" autoFocus maxLength={String(challenge?.answer).length} disabled={isWrong} />
            <div className={`flex gap-2 ${isWrong ? 'animate-shake' : ''}`}>
                {String(challenge?.answer).split('').map((char, i) => (
                    <div key={i} className={`w-10 h-12 border-b-4 flex items-center justify-center text-2xl font-mono font-bold text-white bg-black/20 rounded-t ${isWrong ? 'border-red-500 bg-red-900/30' : (i < input.length ? 'border-green-500' : 'border-gray-600')}`}>{input[i] || ''}</div>
                ))}
            </div>
        </div>
    );
};

export default MathGame;

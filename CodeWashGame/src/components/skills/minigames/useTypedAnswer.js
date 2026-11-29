import { useRef, useState } from 'react';
import { BASE_ASSETS } from '../../../constants/gameData';
import { getSfxVolume } from '../../../utils/soundManager';

const playMismatch = () => {
    const audio = new Audio(BASE_ASSETS.audio.mismatch);
    audio.volume = getSfxVolume();
    audio.play().catch(() => {});
};

const useTypedAnswer = ({ challenge, answer, onComplete, normalizeValue, reportIncorrect = false }) => {
    const [inputState, setInputState] = useState({ challenge, value: '' });
    const [isWrong, setIsWrong] = useState(false);
    const inputRef = useRef(null);
    const input = inputState.challenge === challenge ? inputState.value : '';

    const handleChange = (event) => {
        const value = normalizeValue(event.target.value);
        setInputState({ challenge, value });
        if (value === answer) {
            onComplete(value);
            setInputState({ challenge, value: '' });
        } else if (value.length === answer.length) {
            setIsWrong(true);
            playMismatch();
            if (reportIncorrect) onComplete('WRONG');
            setTimeout(() => {
                setIsWrong(false);
                setInputState({ challenge, value: '' });
                setTimeout(() => inputRef.current?.focus(), 10);
            }, 500);
        }
    };

    return { input, inputRef, isWrong, handleChange };
};

export default useTypedAnswer;

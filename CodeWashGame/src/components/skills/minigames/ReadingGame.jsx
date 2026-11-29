import React, { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { HOMOPHONES } from '../../../constants/gameData';

const MIN_SPOKEN_TEXT_LENGTH = 2;

const isReadingResponseReady = (isBattling, spokenText) => (
    isBattling && spokenText && spokenText !== 'Listening...' && spokenText !== 'Mic Off'
);

const isReadingAnswerCorrect = (spokenText, answer, homophones) => (
    spokenText === answer || (homophones && homophones.includes(spokenText))
);

const ReadingPrompt = ({ word, isWrong, spokenText, isListening }) => (
    <div className={`flex-1 bg-black/40 rounded border-2 flex items-center justify-center mb-3 p-2 relative overflow-hidden w-full ${isWrong ? 'border-red-500 bg-red-900/30 animate-shake' : 'border-[#555]'}`}>
        <span className="text-white font-bold tracking-wider px-2" style={{ fontSize: 'clamp(1rem, 8vw, 2.5rem)', maxWidth: '100%', wordBreak: 'break-word', textAlign: 'center', lineHeight: '1.2' }}>{word}</span>
        <div className={`absolute bottom-1 text-xs ${isWrong ? 'text-red-400' : 'text-gray-400'}`}>{spokenText || (isListening ? 'Listening...' : 'Mic Off')}</div>
    </div>
);

const ReadingControls = ({ isListening, onMicClick, onComplete, answer }) => (
    <>
        <button onClick={onMicClick} className={`w-full text-center p-2 rounded border-2 transition-colors flex items-center justify-center gap-2 ${isListening ? 'border-red-500 bg-red-900/20' : 'border-gray-600 hover:bg-white/10'}`}>
            {isListening ? <Mic className="inline animate-pulse text-red-500" /> : <><Mic className="inline text-gray-500" /><span className="text-xs uppercase font-bold text-stone-400">Tap to Speak</span></>}
        </button>
        <button onClick={() => onComplete(answer)} className="mt-auto text-xs text-gray-500 underline hover:text-white self-center">Skip / Manual Success</button>
    </>
);

const ReadingGame = ({ challenge, isBattling, isListening, spokenText, onMicClick, onComplete }) => {
    const [isWrong, setIsWrong] = useState(false);
    const previousSpokenTextRef = useRef('');
    const wrongTimeoutRef = useRef(null);

    useEffect(() => () => clearTimeout(wrongTimeoutRef.current), []);

    useEffect(() => {
        if (!isReadingResponseReady(isBattling, spokenText)) return;
        if (spokenText === previousSpokenTextRef.current) return;

        previousSpokenTextRef.current = spokenText;
        if (!challenge?.answer) return;

        const homophones = HOMOPHONES[challenge.answer];
        const isCorrect = isReadingAnswerCorrect(spokenText, challenge.answer, homophones);
        if (isCorrect || spokenText.length < MIN_SPOKEN_TEXT_LENGTH) return;

        const showWrongTimeout = setTimeout(() => {
            setIsWrong(true);
            clearTimeout(wrongTimeoutRef.current);
            wrongTimeoutRef.current = setTimeout(() => setIsWrong(false), 500);
        }, 0);
        return () => clearTimeout(showWrongTimeout);
    }, [spokenText, isBattling, challenge?.answer]);

    const word = challenge?.question?.replace('Write: ', '') || '';

    return (
        <div className="flex-1 flex flex-col items-center justify-center w-full">
            <ReadingPrompt word={word} isWrong={isWrong} spokenText={spokenText} isListening={isListening} />
            <ReadingControls isListening={isListening} onMicClick={onMicClick} onComplete={onComplete} answer={challenge?.answer} />
        </div>
    );
};

export default ReadingGame;

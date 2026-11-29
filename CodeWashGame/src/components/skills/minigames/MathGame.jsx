import React from 'react';
import AnswerInput from './AnswerInput';
import useTypedAnswer from './useTypedAnswer';

const MathGame = ({ challenge, onComplete }) => {
    const answer = String(challenge?.answer);
    const { input, inputRef, isWrong, handleChange } = useTypedAnswer({
        challenge,
        answer,
        onComplete,
        normalizeValue: value => value.replace(/[^0-9-]/g, ''),
        reportIncorrect: true
    });

    return (
        <AnswerInput inputRef={inputRef} inputMode="numeric" pattern="[0-9]*" value={input} onChange={handleChange} maxLength={answer.length} disabled={isWrong}>
            <div className={`flex gap-2 ${isWrong ? 'animate-shake' : ''}`}>
                {answer.split('').map((_, i) => (
                    <div key={i} className={`w-10 h-12 border-b-4 flex items-center justify-center text-2xl font-mono font-bold text-white bg-black/20 rounded-t ${isWrong ? 'border-red-500 bg-red-900/30' : (i < input.length ? 'border-green-500' : 'border-gray-600')}`}>{input[i] || ''}</div>
                ))}
            </div>
        </AnswerInput>
    );
};

export default MathGame;

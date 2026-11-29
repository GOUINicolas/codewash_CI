import React from 'react';
import SafeImage from '../../ui/SafeImage';
import AnswerInput from './AnswerInput';
import useTypedAnswer from './useTypedAnswer';

const WritingImageChallenge = ({ challenge, isWrong }) => (
    <div className={`flex-1 bg-black/40 rounded border-2 flex items-center justify-center mb-3 p-2 relative overflow-hidden w-full ${isWrong ? 'border-red-500 bg-red-900/30 animate-shake' : 'border-[#555]'}`}>
        <div className="flex items-center justify-center gap-2">
            {challenge?.images?.map((image, index) => (
                <React.Fragment key={index}>
                    {index > 0 && <span className="text-3xl text-yellow-400 font-bold">+</span>}
                    <SafeImage src={image} className="w-24 h-24 object-contain animate-bob" />
                </React.Fragment>
            ))}
        </div>
    </div>
);

const WritingAnswerTiles = ({ challenge, answerNoSpaces, input, isWrong }) => (
    <div className="relative w-full flex justify-center">
        <div className={`flex gap-1 flex-wrap justify-center ${isWrong ? 'animate-shake' : ''}`}>
            {challenge?.answer?.split('').map((char, i) => {
                if (char === ' ') return <div key={i} className={answerNoSpaces.length > 6 ? 'w-7' : 'w-10'}></div>;
                let inputIndex = 0;
                for (let j = 0; j < i; j++) if (challenge.answer[j] !== ' ') inputIndex++;
                return (
                    <div key={i} className={`${answerNoSpaces.length > 6 ? 'w-7 h-9 text-lg' : 'w-10 h-12 text-2xl'} border-b-4 flex items-center justify-center font-mono font-bold text-white bg-black/20 rounded-t ${isWrong ? 'border-red-500 bg-red-900/30' : (inputIndex < input.length ? 'border-green-500' : 'border-gray-600')}`}>
                        {input[inputIndex] || ''}
                    </div>
                );
            })}
        </div>
    </div>
);

const WritingGame = ({ challenge, onComplete }) => {
    const answerNoSpaces = challenge?.answer?.replace(/\s/g, '') || '';
    const { input, inputRef, isWrong, handleChange } = useTypedAnswer({
        challenge,
        answer: answerNoSpaces,
        onComplete,
        normalizeValue: value => value.toUpperCase().replace(/\s/g, '')
    });

    return (
        <div className="flex-1 flex flex-col items-center justify-center w-full">
            <WritingImageChallenge challenge={challenge} isWrong={isWrong} />
            <AnswerInput inputRef={inputRef} value={input} onChange={handleChange} maxLength={answerNoSpaces.length} disabled={isWrong}>
                <WritingAnswerTiles challenge={challenge} answerNoSpaces={answerNoSpaces} input={input} isWrong={isWrong} />
            </AnswerInput>
        </div>
    );
};

export default WritingGame;

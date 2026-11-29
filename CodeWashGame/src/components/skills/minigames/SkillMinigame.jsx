import React from 'react';
import MemoryGame from './MemoryGame';
import PatternGame from './PatternGame';
import ReadingGame from './ReadingGame';
import WritingGame from './WritingGame';
import MathGame from './MathGame';
import CleaningGame from './CleaningGame';

const SkillMinigame = ({ config, isBattling, difficulty, themeData, challenge, isListening, spokenText, onMicClick, onComplete, onRequestVerification }) => {
    switch (config.id) {
        case 'memory':
            return <MemoryGame isBattling={isBattling} difficulty={difficulty} themeData={themeData} onComplete={onComplete} />;
        case 'patterns':
            return <PatternGame isBattling={isBattling} difficulty={difficulty} onComplete={onComplete} />;
        case 'reading':
            return <ReadingGame challenge={challenge} isBattling={isBattling} isListening={isListening} spokenText={spokenText} onMicClick={onMicClick} onComplete={onComplete} />;
        case 'writing':
            return <WritingGame challenge={challenge} onComplete={onComplete} />;
        case 'math':
            return <MathGame challenge={challenge} onComplete={onComplete} />;
        case 'cleaning':
            return <CleaningGame onRequestVerification={onRequestVerification} />;
        default:
            return null;
    }
};

export default SkillMinigame;

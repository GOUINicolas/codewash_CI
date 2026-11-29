import React from 'react';

const AnswerInput = ({ inputRef, inputMode, pattern, value, onChange, maxLength, disabled, children }) => (
    <div className="relative w-full flex justify-center">
        <input
            ref={inputRef}
            type="text"
            inputMode={inputMode}
            pattern={pattern}
            value={value}
            onChange={onChange}
            className="absolute inset-0 opacity-0 cursor-pointer"
            autoFocus
            maxLength={maxLength}
            disabled={disabled}
        />
        {children}
    </div>
);

export default AnswerInput;

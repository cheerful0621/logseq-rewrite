import React, { useRef, useEffect } from 'react';

interface BlockInputProps {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  blockId: string;
  autoFocus?: boolean;
}

export const BlockInput: React.FC<BlockInputProps> = ({
  value,
  onChange,
  onBlur,
  onKeyDown,
  blockId,
  autoFocus,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(
        textareaRef.current.value.length,
        textareaRef.current.value.length
      );
    }
  }, [blockId]);

  const adjustHeight = () => {
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = 'auto';
      ta.style.height = ta.scrollHeight + 'px';
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [value]);

  return (
    <div className="block-input-wrapper">
      <div className="flex items-start gap-1">
        <span className="block-handle text-gray-400 select-none w-4 text-center flex-shrink-0 mt-0.5">
          ...
        </span>
        <textarea
          ref={textareaRef}
          className="block-textarea flex-1 w-full resize-none bg-transparent border-none outline-none text-base leading-relaxed whitespace-pre-wrap break-words"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          autoFocus={autoFocus}
          placeholder="Type something..."
          rows={1}
          autoComplete="off"
          spellCheck={true}
          onInput={adjustHeight}
        />
      </div>
    </div>
  );
};

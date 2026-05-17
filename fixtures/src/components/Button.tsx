import React from 'react';

// SCENARIO: named interface with 2 dead props (loadingText, iconRight)
// Callers only ever pass: label, onClick, disabled

interface ButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  loadingText?: string;   // DEAD — never passed by callers
  iconRight?: React.ReactNode; // DEAD — never passed by callers
}

export function Button({ label, onClick, disabled, loadingText, iconRight }: ButtonProps) {
  return (
    <button onClick={onClick} disabled={disabled}>
      {label}
      {loadingText && <span>{loadingText}</span>}
      {iconRight}
    </button>
  );
}

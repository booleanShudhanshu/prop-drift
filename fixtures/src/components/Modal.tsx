import React from 'react';

// SCENARIO: required dead prop (onBackdropClick) + optional dead prop (closeOnEsc)
// Callers only pass: title, children, isOpen, onClose

interface ModalProps {
  title: string;
  children: React.ReactNode;
  isOpen: boolean;
  onClose: () => void;
  onBackdropClick?: () => void; // DEAD optional prop — never passed
  closeOnEsc?: boolean;         // DEAD optional prop — never passed
}

export const Modal: React.FC<ModalProps> = ({
  title,
  children,
  isOpen,
  onClose,
  onBackdropClick,
  closeOnEsc,
}) => {
  if (!isOpen) return null;
  return (
    <div onClick={onBackdropClick}>
      <h2>{title}</h2>
      <button onClick={onClose}>Close</button>
      {children}
    </div>
  );
};

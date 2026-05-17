import React from 'react';

// SCENARIO: inline object type prop (no named interface), 1 dead prop (delay)

export function Tooltip({
  content,
  children,
  placement = 'top',
  delay,
}: {
  content: string;
  children: React.ReactNode;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number; // DEAD — never passed by callers
}) {
  return (
    <div title={content}>
      {children}
    </div>
  );
}

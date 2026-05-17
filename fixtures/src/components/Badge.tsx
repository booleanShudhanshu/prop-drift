import React from 'react';

// SCENARIO: all props are used — prop-drift should report nothing for Badge

interface BadgeProps {
  text: string;
  color: 'red' | 'green' | 'blue';
  size?: 'sm' | 'md' | 'lg';
}

export function Badge({ text, color, size = 'md' }: BadgeProps) {
  return <span className={`badge badge-${color} badge-${size}`}>{text}</span>;
}

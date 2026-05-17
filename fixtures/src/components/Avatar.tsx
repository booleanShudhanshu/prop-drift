import React from 'react';

// SCENARIO: arrow function with type alias Props, 1 dead prop (fallbackText)

type AvatarProps = {
  src: string;
  alt: string;
  size?: number;
  fallbackText?: string; // DEAD — callers never pass this
};

export const Avatar = ({ src, alt, size = 40, fallbackText }: AvatarProps) => (
  <img src={src} alt={fallbackText ?? alt} width={size} height={size} />
);

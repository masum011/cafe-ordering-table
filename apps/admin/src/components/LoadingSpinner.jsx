import React from 'react';

export function LoadingSpinner({ className = 'w-4 h-4' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 rounded-full border-2 border-current border-r-transparent animate-spin ${className}`}
    />
  );
}

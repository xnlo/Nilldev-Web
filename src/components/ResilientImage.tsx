import React, { useState } from 'react';
import { Code2 } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
}) => {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-neutral-100 dark:bg-[#0A0A0A] text-neutral-600 dark:text-neutral-400 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Code2 className="w-10 h-10 text-neutral-800 dark:text-neutral-200 mb-3 opacity-80" />
        <span className="font-display font-semibold text-sm tracking-tight text-black dark:text-white max-w-xs">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};

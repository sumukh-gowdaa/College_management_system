import { useState } from 'react';

interface AvatarProps {
  src: string;
  alt: string;
  name: string;
  sizeClass?: string;
}

export function Avatar({ src, alt, name, sizeClass = 'h-9 w-9' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  if (failed || !src) {
    return (
      <div
        aria-label={alt}
        className={`${sizeClass} shrink-0 rounded-full bg-[#1E3A5F] text-white flex items-center justify-center text-xs font-semibold tracking-tight select-none`}
      >
        {initials || 'U'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 rounded-full object-cover object-top bg-[#E2E8F0]`}
    />
  );
}

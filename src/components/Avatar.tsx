import { useState } from 'react';
import { getInitials } from '../utils/format.ts';

interface AvatarProps {
  name: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-11 w-11 text-sm',
  xl: 'h-16 w-16 text-lg',
};

const TINT_CLASSES = [
  'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
  'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
  'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
  'bg-slate-300/80 text-slate-800 dark:bg-slate-800 dark:text-slate-100',
];

function pickTint(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return TINT_CLASSES[Math.abs(hash) % TINT_CLASSES.length];
}

export function Avatar({ name, avatarUrl, size = 'md', className = '' }: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 ${className}`}
      />
    );
  }

  return (
    <span
      title={name}
      aria-label={name}
      className={`${SIZE_CLASSES[size]} ${pickTint(name)} rounded-full inline-flex items-center justify-center font-semibold shrink-0 select-none ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}

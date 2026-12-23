import React from 'react';
import type { PresenceStatus, User } from '../types';

const PRESENCE_DOT: Record<PresenceStatus, string> = {
  online: 'bg-emerald-500',
  away: 'bg-amber-400',
  busy: 'bg-rose-500',
  offline: 'bg-slate-400 dark:bg-slate-600',
};

interface AvatarProps {
  user?: Pick<User, 'name' | 'avatarColor' | 'avatarInitials' | 'presence'> | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showPresence?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-5 h-5 text-[10px] rounded-md',
  sm: 'w-7 h-7 text-xs rounded-lg',
  md: 'w-9 h-9 text-xs rounded-xl',
  lg: 'w-11 h-11 text-sm rounded-xl',
  xl: 'w-14 h-14 text-base rounded-2xl',
};

const DOT_MAP = {
  xs: 'w-2 h-2 -bottom-0.5 -right-0.5 border',
  sm: 'w-2.5 h-2.5 -bottom-0.5 -right-0.5 border-[1.5px]',
  md: 'w-3 h-3 -bottom-0.5 -right-0.5 border-2',
  lg: 'w-3.5 h-3.5 -bottom-0.5 -right-0.5 border-2',
  xl: 'w-4 h-4 -bottom-0.5 -right-0.5 border-2',
};

export const Avatar: React.FC<AvatarProps> = ({
  user,
  size = 'md',
  showPresence = false,
  className = '',
}) => {
  const bg = user?.avatarColor || '#6366f1';
  const initials = user?.avatarInitials || '?';
  const presence = user?.presence || 'offline';

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_MAP[size]} flex items-center justify-center font-semibold text-white select-none shadow-xs`}
        style={{ backgroundColor: bg }}
        title={user?.name}
      >
        {initials}
      </div>
      {showPresence && (
        <span
          className={`absolute ${DOT_MAP[size]} ${PRESENCE_DOT[presence]} rounded-full border-[var(--bg-sidebar)]`}
          title={presence}
        />
      )}
    </div>
  );
};

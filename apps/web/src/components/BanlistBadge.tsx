import type { BanlistStatus } from '@ygo-gaia/deck-core';

export interface BanlistBadgeProps {
  status: BanlistStatus;
  className?: string;
}

const BADGE_META: Record<
  Exclude<BanlistStatus, 'unlimited'>,
  { short: string; label: string; classes: string }
> = {
  forbidden: {
    short: '0',
    label: 'Forbidden',
    classes: 'bg-red-700 text-white',
  },
  limited: {
    short: '1',
    label: 'Limited (1)',
    classes: 'bg-amber-600 text-white',
  },
  'semi-limited': {
    short: '2',
    label: 'Semi-Limited (2)',
    classes: 'bg-sky-700 text-white',
  },
};

/** Compact banlist indicator (`0`, `1`, `2`) for card search and deck editor tiles. */
export function BanlistBadge({ status, className = '' }: BanlistBadgeProps) {
  if (status === 'unlimited') {
    return null;
  }
  const meta = BADGE_META[status];
  return (
    <span
      title={meta.label}
      aria-label={meta.label}
      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] leading-none font-bold shadow ${meta.classes} ${className}`}
    >
      {meta.short}
    </span>
  );
}

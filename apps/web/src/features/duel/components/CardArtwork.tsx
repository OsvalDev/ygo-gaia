import type { Card, FrameType } from '@ygo-gaia/deck-core';
import { useState } from 'react';

import { resolveAssetUrl } from '../../card-search/loader.js';

const FRAME_GRADIENT: Readonly<Partial<Record<FrameType, string>>> = {
  normal: 'from-amber-200/80 to-amber-500/80 text-slate-950',
  effect: 'from-orange-300/80 to-orange-600/80 text-slate-950',
  ritual: 'from-sky-300/80 to-blue-600/80 text-white',
  fusion: 'from-purple-400/80 to-fuchsia-700/80 text-white',
  synchro: 'from-slate-100/90 to-slate-300/90 text-slate-950',
  xyz: 'from-slate-800 to-zinc-950 text-slate-100',
  link: 'from-blue-600/90 to-indigo-900/90 text-white',
  spell: 'from-teal-500/80 to-emerald-700/80 text-white',
  trap: 'from-pink-500/80 to-rose-700/80 text-white',
};

export interface CardArtworkProps {
  readonly card: Card | undefined;
  readonly code: number;
  readonly size?: 'small' | 'large';
  readonly faceDown?: boolean;
  readonly className?: string;
}

/** Styled Yu-Gi-Oh! card back for face-down cards and Deck/Extra piles. */
export function CardBack({ className = '' }: { readonly className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex aspect-[59/86] w-full items-center justify-center rounded border border-amber-500/60 bg-gradient-to-br from-[#3b2012] via-[#1f120b] to-[#3b2012] p-1 shadow-inner ${className}`}
    >
      <div className="flex h-3/4 w-3/4 items-center justify-center rounded-full border border-amber-400/40 bg-black/50">
        <div className="h-2/3 w-2/3 rounded-full bg-gradient-to-b from-amber-900/60 to-black/80" />
      </div>
    </div>
  );
}

/** Renders real card artwork from R2/assets with graceful fallback to a frame-colored tile. */
export function CardArtwork({
  card,
  code,
  size = 'small',
  faceDown = false,
  className = '',
}: CardArtworkProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (faceDown) {
    return <CardBack className={className} />;
  }

  const key = size === 'large' ? (card?.image.large ?? card?.image.small) : card?.image.small;
  const resolvedUrl = key !== null && key !== undefined ? resolveAssetUrl(key) : null;
  const label = card?.name ?? `Card #${String(code)}`;

  if (resolvedUrl !== null && failedUrl !== resolvedUrl) {
    return (
      <img
        src={resolvedUrl}
        alt={label}
        loading="lazy"
        onError={() => {
          setFailedUrl(resolvedUrl);
        }}
        className={`aspect-[59/86] w-full rounded object-cover shadow-sm ${className}`}
      />
    );
  }

  const frameClass =
    (card ? FRAME_GRADIENT[card.frameType] : undefined) ?? 'from-slate-700 to-slate-900 text-white';

  return (
    <div
      className={`flex aspect-[59/86] w-full flex-col justify-between rounded border border-white/25 bg-gradient-to-b p-1 text-left shadow-sm ${frameClass} ${className}`}
    >
      <span className="line-clamp-3 text-[9px] leading-tight font-bold">{label}</span>
    </div>
  );
}

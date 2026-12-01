import type { Card, DeckFormat } from '@ygo-gaia/deck-core';

import { BanlistBadge } from './BanlistBadge.js';

export interface CardTileVisualProps {
  cardId: number;
  card: Card | undefined;
  format: DeckFormat;
  imageUrl: string | null;
  showTitle?: boolean;
}

/** Shared card artwork/fallback, banlist badge, and title used across Deck Editor and Test Hand. */
export function CardTileVisual({
  cardId,
  card,
  format,
  imageUrl,
  showTitle = true,
}: CardTileVisualProps) {
  const label = card?.name ?? `Unknown #${String(cardId)}`;

  return (
    <>
      <div className="relative">
        {imageUrl !== null ? (
          <img
            src={imageUrl}
            alt={label}
            loading="lazy"
            className="aspect-[59/86] w-full rounded object-cover"
          />
        ) : (
          <div className="flex aspect-[59/86] w-full items-center justify-center rounded border border-dashed border-[var(--border)] p-1 text-center text-[10px] text-[var(--text-muted)]">
            {label}
          </div>
        )}

        {card !== undefined ? (
          <BanlistBadge status={card.banlist[format]} className="absolute top-1 left-1" />
        ) : (
          <span className="absolute top-1 left-1 rounded bg-amber-600 px-1 text-[10px] font-bold text-white">
            ?
          </span>
        )}
      </div>

      {showTitle ? (
        <p className="mt-1 truncate text-[10px] font-medium" title={label}>
          {label}
        </p>
      ) : null}
    </>
  );
}

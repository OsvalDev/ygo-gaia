import { formatCardStat, type Card, type DeckFormat } from '@ygo-gaia/deck-core';
import { useState } from 'react';

import { BanlistBadge } from '../../../components/BanlistBadge.js';
import { resolveAssetUrl } from '../../card-search/index.js';

export interface DeckCardDetailsPanelProps {
  card: Card | null;
  format: DeckFormat;
  copiesInDeck: number;
  onAddCard: (card: Card) => void;
}

export function DeckCardDetailsPanel({
  card,
  format,
  copiesInDeck,
  onAddCard,
}: DeckCardDetailsPanelProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const artworkUrl = card?.image.large ?? card?.image.small ?? null;

  return (
    <aside
      aria-label="Card details"
      className="deck-card-details flex max-h-[calc(100vh-6rem)] min-h-96 flex-col gap-3 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 lg:sticky lg:top-3"
    >
      <h2 className="text-base font-semibold">Card details</h2>
      {card === null ? (
        <p className="rounded-lg border border-dashed border-[var(--border)] p-4 text-sm text-[var(--text-muted)]">
          Select a card from the search results or your deck to see its details here.
        </p>
      ) : (
        <>
          <div className="flex justify-center">
            {artworkUrl !== null && !imageFailed ? (
              <img
                src={resolveAssetUrl(artworkUrl)}
                alt={card.name}
                onError={() => {
                  setImageFailed(true);
                }}
                className="aspect-[59/86] w-full max-w-48 rounded-lg object-cover shadow"
              />
            ) : (
              <div className="flex aspect-[59/86] w-full max-w-48 items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)] p-4 text-center text-sm text-[var(--text-muted)]">
                {card.name}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg leading-tight font-semibold">{card.name}</h3>
              <BanlistBadge status={card.banlist[format]} />
            </div>
            <p className="text-xs text-[var(--text-muted)]">{card.typeFlags.join(' / ')}</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              {card.frameType} · Passcode {String(card.id)}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-xs">
            {card.attribute !== null ? (
              <div>
                <dt className="text-[var(--text-muted)]">Attribute</dt>
                <dd className="font-medium">{card.attribute}</dd>
              </div>
            ) : null}
            {card.race !== null ? (
              <div>
                <dt className="text-[var(--text-muted)]">Type</dt>
                <dd className="font-medium">{card.race}</dd>
              </div>
            ) : null}
            {card.level !== null ? (
              <div>
                <dt className="text-[var(--text-muted)]">Level</dt>
                <dd className="font-medium">{String(card.level)}</dd>
              </div>
            ) : null}
            {card.rank !== null ? (
              <div>
                <dt className="text-[var(--text-muted)]">Rank</dt>
                <dd className="font-medium">{String(card.rank)}</dd>
              </div>
            ) : null}
            {card.linkRating !== null ? (
              <div>
                <dt className="text-[var(--text-muted)]">Link rating</dt>
                <dd className="font-medium">LINK-{String(card.linkRating)}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[var(--text-muted)]">ATK / DEF</dt>
              <dd className="font-medium">
                {formatCardStat(card.atk)} / {formatCardStat(card.def)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">TCG / OCG</dt>
              <dd className="font-medium capitalize">
                {card.banlist.tcg} / {card.banlist.ocg}
              </dd>
            </div>
          </dl>

          {card.archetypes.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {card.archetypes.map((archetype) => (
                <span
                  key={archetype}
                  className="rounded bg-[var(--accent)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-text)]"
                >
                  {archetype}
                </span>
              ))}
            </div>
          ) : null}

          <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-muted)]">
            {card.desc}
          </p>

          <div className="mt-auto border-t border-[var(--border)] pt-3">
            <p className="mb-2 text-xs text-[var(--text-muted)]">
              Copies in deck: {String(copiesInDeck)} / 3
            </p>
            <button
              type="button"
              aria-label={`Add ${card.name} from card details to deck`}
              onClick={() => {
                onAddCard(card);
              }}
              className="w-full rounded-md bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-[var(--accent-text)] hover:brightness-110"
            >
              + Add to deck
            </button>
          </div>
        </>
      )}
    </aside>
  );
}

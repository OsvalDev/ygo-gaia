import * as Dialog from '@radix-ui/react-dialog';
import { formatCardStat, type Card } from '@ygo-gaia/deck-core';
import { useEffect, useRef, useState } from 'react';

import { BanlistBadge } from '../../../components/BanlistBadge.js';
import { resolveAssetUrl } from '../loader.js';

export interface CardDetailDialogProps {
  card: Card | null;
  onClose: () => void;
  onReturnFocus?: (cardId: number) => void;
}

function DetailArtwork({ card }: { card: Card }) {
  const [failed, setFailed] = useState(false);

  if (card.image.large === null || failed) {
    return (
      <div
        aria-hidden="true"
        className="flex aspect-[59/86] w-full max-w-[260px] items-center justify-center rounded-md border border-dashed border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-center text-sm text-[var(--text-muted)]"
      >
        <span>{card.name}</span>
      </div>
    );
  }

  return (
    <img
      src={resolveAssetUrl(card.image.large)}
      alt={card.name}
      onError={() => {
        setFailed(true);
      }}
      className="aspect-[59/86] w-full max-w-[260px] rounded-md object-cover shadow"
    />
  );
}

/** Accessible Radix UI Dialog displaying full card stats, artwork, banlist status, and effect text. */
export function CardDetailDialog({ card, onClose, onReturnFocus }: CardDetailDialogProps) {
  const lastCardIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (card !== null) {
      lastCardIdRef.current = card.id;
    }
  }, [card]);

  return (
    <Dialog.Root
      open={card !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content
          onCloseAutoFocus={(event) => {
            const targetId = lastCardIdRef.current;
            if (targetId !== null && onReturnFocus !== undefined) {
              event.preventDefault();
              onReturnFocus(targetId);
            }
          }}
          className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[min(94vw,44rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
        >
          {card !== null ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Dialog.Title className="text-xl font-bold">{card.name}</Dialog.Title>
                    <BanlistBadge status={card.banlist.tcg} />
                  </div>
                  <Dialog.Description className="mt-1 text-xs text-[var(--text-muted)]">
                    {card.typeFlags.join(' / ')} · Frame: {card.frameType} · Passcode:{' '}
                    {String(card.id)}
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Close card details"
                    className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
                  >
                    Close
                  </button>
                </Dialog.Close>
              </div>

              <div className="grid gap-5 sm:grid-cols-[240px_1fr]">
                <DetailArtwork key={card.id} card={card} />

                <div className="space-y-3 text-sm">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs">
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
                        <dt className="text-[var(--text-muted)]">Link Rating</dt>
                        <dd className="font-medium">LINK-{String(card.linkRating)}</dd>
                      </div>
                    ) : null}
                    {card.linkMarkers.length > 0 ? (
                      <div>
                        <dt className="text-[var(--text-muted)]">Link Markers</dt>
                        <dd className="font-medium">{card.linkMarkers.join(', ')}</dd>
                      </div>
                    ) : null}
                    {card.pendulumScale !== null ? (
                      <div>
                        <dt className="text-[var(--text-muted)]">Pendulum Scale</dt>
                        <dd className="font-medium">{String(card.pendulumScale)}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="text-[var(--text-muted)]">ATK</dt>
                      <dd className="font-medium">{formatCardStat(card.atk)}</dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-muted)]">DEF</dt>
                      <dd className="font-medium">{formatCardStat(card.def)}</dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-muted)]">Legality</dt>
                      <dd className="font-medium uppercase">{card.formatLegality}</dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded border border-[var(--border)] px-2 py-0.5">
                      TCG: <strong className="capitalize">{card.banlist.tcg}</strong>
                    </span>
                    <span className="rounded border border-[var(--border)] px-2 py-0.5">
                      OCG: <strong className="capitalize">{card.banlist.ocg}</strong>
                    </span>
                    {card.archetypes.map((arch) => (
                      <span
                        key={arch}
                        className="rounded bg-[var(--accent)] px-2 py-0.5 font-medium text-[var(--accent-text)]"
                      >
                        {arch}
                      </span>
                    ))}
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold tracking-wide text-[var(--text-muted)] uppercase">
                      Card text
                    </h3>
                    <p className="mt-1 whitespace-pre-line leading-relaxed">{card.desc}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

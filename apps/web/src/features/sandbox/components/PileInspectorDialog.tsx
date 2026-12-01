import * as Dialog from '@radix-ui/react-dialog';
import type {
  BoardCardInstance,
  Card,
  PileZoneId,
  SandboxState,
  ZoneRef,
} from '@ygo-gaia/deck-core';
import { useMemo, useState } from 'react';

export interface PileInspectorDialogProps {
  pile: PileZoneId | null;
  state: SandboxState;
  cardIndex: ReadonlyMap<number, Card>;
  onClose: () => void;
  onMoveCard: (instanceId: string, target: ZoneRef, position?: 'top' | 'bottom') => void;
}

const PILE_LABELS: Record<PileZoneId, string> = {
  mainDeck: 'Main Deck',
  extraDeck: 'Extra Deck',
  gy: 'Graveyard',
  banished: 'Banished',
  hand: 'Hand',
};

/** Accessible Radix Dialog to inspect, search, and move cards from any pile. */
export function PileInspectorDialog({
  pile,
  state,
  cardIndex,
  onClose,
  onMoveCard,
}: PileInspectorDialogProps) {
  const [filterText, setFilterText] = useState('');

  const cards = useMemo<ReadonlyArray<BoardCardInstance>>(
    () => (pile !== null ? state[pile] : []),
    [pile, state],
  );

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (q.length === 0) {
      return cards;
    }
    return cards.filter((c) => {
      const name = cardIndex.get(c.cardId)?.name ?? `#${String(c.cardId)}`;
      return name.toLowerCase().includes(q);
    });
  }, [cardIndex, cards, filterText]);

  const firstOpenMmz = state.mmz.findIndex((c) => c === null);
  const firstOpenStz = state.stz.findIndex((c) => c === null);

  return (
    <Dialog.Root
      open={pile !== null}
      onOpenChange={(open) => {
        if (!open) {
          setFilterText('');
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[92vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Dialog.Title className="text-lg font-bold">
                {pile !== null ? `${PILE_LABELS[pile]} (${String(cards.length)})` : 'Pile'}
              </Dialog.Title>
              <Dialog.Description className="text-xs text-[var(--text-muted)]">
                Search and move any card in this pile to Hand, Field, Graveyard, Banished, or Deck.
              </Dialog.Description>
            </div>
            <Dialog.Close className="rounded border border-[var(--border)] px-2 py-1 text-xs">
              Close
            </Dialog.Close>
          </div>

          <div className="mt-3">
            <input
              type="search"
              aria-label="Filter pile cards"
              value={filterText}
              onChange={(e) => {
                setFilterText(e.target.value);
              }}
              placeholder="Filter by card name…"
              className="w-full rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm"
            />
          </div>

          <ul className="mt-3 space-y-2">
            {filtered.length === 0 ? (
              <li className="text-xs text-[var(--text-muted)]">No matching cards in this pile.</li>
            ) : (
              filtered.map((item) => {
                const name = cardIndex.get(item.cardId)?.name ?? `Card #${String(item.cardId)}`;
                return (
                  <li
                    key={item.instanceId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border)] bg-[var(--surface-elevated)] p-2 text-xs"
                  >
                    <span className="font-medium">{name}</span>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onMoveCard(item.instanceId, { zone: 'hand' });
                        }}
                        className="rounded border border-[var(--border)] px-2 py-0.5 hover:bg-[var(--surface)]"
                      >
                        To Hand
                      </button>
                      {firstOpenMmz !== -1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            onMoveCard(item.instanceId, {
                              zone: 'mmz',
                              index: firstOpenMmz as 0 | 1 | 2 | 3 | 4,
                            });
                          }}
                          className="rounded border border-[var(--border)] px-2 py-0.5 hover:bg-[var(--surface)]"
                        >
                          To MMZ {String(firstOpenMmz + 1)}
                        </button>
                      ) : null}
                      {firstOpenStz !== -1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            onMoveCard(item.instanceId, {
                              zone: 'stz',
                              index: firstOpenStz as 0 | 1 | 2 | 3 | 4,
                            });
                          }}
                          className="rounded border border-[var(--border)] px-2 py-0.5 hover:bg-[var(--surface)]"
                        >
                          To STZ {String(firstOpenStz + 1)}
                        </button>
                      ) : null}
                      {pile !== 'gy' ? (
                        <button
                          type="button"
                          onClick={() => {
                            onMoveCard(item.instanceId, { zone: 'gy' });
                          }}
                          className="rounded border border-[var(--border)] px-2 py-0.5 hover:bg-[var(--surface)]"
                        >
                          To GY
                        </button>
                      ) : null}
                      {pile !== 'banished' ? (
                        <button
                          type="button"
                          onClick={() => {
                            onMoveCard(item.instanceId, { zone: 'banished' });
                          }}
                          className="rounded border border-[var(--border)] px-2 py-0.5 hover:bg-[var(--surface)]"
                        >
                          Banish
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

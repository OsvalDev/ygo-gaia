import type { Card } from '@ygo-gaia/deck-core';
import type { DuelBoardState, DuelCardSlot, PlayerBoardZones } from '@ygo-gaia/engine';

export interface DuelBoardViewProps {
  readonly board: DuelBoardState;
  readonly cardsById: ReadonlyMap<number, Card>;
}

function ZoneSlotCard({
  label,
  slot,
  cardsById,
}: {
  readonly label: string;
  readonly slot: DuelCardSlot | null;
  readonly cardsById: ReadonlyMap<number, Card>;
}) {
  const card = slot ? cardsById.get(slot.code) : undefined;
  const displayName =
    slot === null
      ? 'Empty'
      : slot.orientation === 'face-down'
        ? 'Face-down card'
        : (card?.name ?? `Card #${String(slot.code)}`);

  return (
    <div
      aria-label={label}
      className="flex min-h-16 flex-col items-center justify-center rounded border border-[var(--border)] bg-[var(--surface-elevated)] p-1.5 text-center text-xs"
    >
      <span className="text-[10px] font-medium text-[var(--text-muted)]">{label}</span>
      {slot ? (
        <span className="mt-0.5 line-clamp-2 font-medium">
          {displayName} ({slot.position === 'attack' ? 'ATK' : 'DEF'})
        </span>
      ) : (
        <span className="mt-0.5 text-[10px] text-[var(--text-muted)]">—</span>
      )}
    </div>
  );
}

function PlayerSideGrid({
  prefix,
  zones,
  cardsById,
  reversed,
}: {
  readonly prefix: string;
  readonly zones: PlayerBoardZones;
  readonly cardsById: ReadonlyMap<number, Card>;
  readonly reversed?: boolean;
}) {
  const mmzRow = (
    <div className="grid grid-cols-5 gap-1.5">
      {zones.mmz.map((slot, idx) => (
        <ZoneSlotCard
          key={`${prefix}-mmz-${String(idx)}`}
          label={`${prefix} MMZ ${String(idx + 1)}`}
          slot={slot}
          cardsById={cardsById}
        />
      ))}
    </div>
  );

  const stzRow = (
    <div className="grid grid-cols-5 gap-1.5">
      {zones.stz.map((slot, idx) => (
        <ZoneSlotCard
          key={`${prefix}-stz-${String(idx)}`}
          label={`${prefix} STZ ${String(idx + 1)}`}
          slot={slot}
          cardsById={cardsById}
        />
      ))}
    </div>
  );

  return (
    <div className="space-y-1.5">
      {reversed ? (
        <>
          {stzRow}
          {mmzRow}
        </>
      ) : (
        <>
          {mmzRow}
          {stzRow}
        </>
      )}
      <div className="flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
        <span>Deck: {zones.mainDeckCount}</span>
        <span>Extra: {zones.extraDeckCount}</span>
        <span>GY: {zones.gy.length}</span>
        <span>Banished: {zones.banished.length}</span>
      </div>
    </div>
  );
}

/** Accessible DOM/CSS duel board reusing M4 zone geometry for player & opponent. */
export function DuelBoardView({ board, cardsById }: DuelBoardViewProps) {
  const playerZones = board.players[0];
  const oppZones = board.players[1];

  return (
    <div className="space-y-4">
      <section aria-label="Opponent Field" className="rounded-lg border border-[var(--border)] p-3">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold">
          <span>Opponent Field</span>
          <span>LP: {board.lp[1]}</span>
        </div>
        <PlayerSideGrid prefix="Opp" zones={oppZones} cardsById={cardsById} reversed />
      </section>

      <section aria-label="Player Field" className="rounded-lg border border-[var(--border)] p-3">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold">
          <span>Player Field</span>
          <span>LP: {board.lp[0]}</span>
        </div>
        <PlayerSideGrid prefix="Player" zones={playerZones} cardsById={cardsById} />
      </section>

      <section aria-label="Player Hand" className="rounded-lg border border-[var(--border)] p-3">
        <h2 className="mb-2 text-sm font-semibold">Hand ({playerZones.hand.length})</h2>
        {playerZones.hand.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No cards in hand.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {playerZones.hand.map((slot) => {
              const card = cardsById.get(slot.code);
              return (
                <li
                  key={slot.instanceId}
                  className="rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs font-medium"
                >
                  {card?.name ?? `Card #${String(slot.code)}`}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

import { formatCardStat, type Card } from '@ygo-gaia/deck-core';
import {
  LOCATION,
  type DuelBoardState,
  type DuelCardSlot,
  type DuelPhaseCode,
  type PlayerResponseChoice,
  type SoloMode,
} from '@ygo-gaia/engine';
import { useState } from 'react';

import { CardArtwork, CardBack } from './CardArtwork.js';

export interface DuelBoardViewProps {
  readonly board: DuelBoardState;
  readonly cardsById: ReadonlyMap<number, Card>;
  readonly mode: SoloMode;
  readonly onInspectCard: (code: number) => void;
  readonly onRespond: (choice: PlayerResponseChoice) => void;
}

interface InlineAction {
  readonly label: string;
  readonly choice: PlayerResponseChoice;
  readonly primary?: boolean;
}

const PHASES: ReadonlyArray<DuelPhaseCode> = ['DP', 'SP', 'MP1', 'BP', 'MP2', 'EP'];

function phaseTitle(phase: DuelPhaseCode): string {
  switch (phase) {
    case 'DP':
      return 'Draw Phase';
    case 'SP':
      return 'Standby Phase';
    case 'MP1':
      return 'Main Phase 1';
    case 'BP':
      return 'Battle Phase';
    case 'MP2':
      return 'Main Phase 2';
    case 'EP':
      return 'End Phase';
  }
}

function isZoneSelectable(
  board: DuelBoardState,
  player: 0 | 1,
  location: number,
  sequence: number,
): boolean {
  const prompt = board.activePrompt;
  if (prompt?.kind !== 'select_place' || prompt.player !== player) {
    return false;
  }
  if (location === LOCATION.MZONE && sequence >= 0 && sequence <= 6) {
    return (prompt.fieldMask & (1 << sequence)) === 0;
  }
  if (location === LOCATION.SZONE && sequence >= 0 && sequence <= 5) {
    return (prompt.fieldMask & (1 << (sequence + 8))) === 0;
  }
  return false;
}

function getActionsForLocation(
  board: DuelBoardState,
  controller: 0 | 1,
  location: number,
  sequence: number,
): InlineAction[] {
  const prompt = board.activePrompt;
  const out: InlineAction[] = [];

  if (prompt?.kind === 'idle') {
    const { actions } = prompt;
    actions.summonable.forEach((c, idx) => {
      if (c.controller === controller && c.location === location && c.sequence === sequence) {
        out.push({
          label: 'Normal Summon',
          choice: { kind: 'idle', action: 'summon', index: idx },
          primary: true,
        });
      }
    });
    actions.specialSummonable.forEach((c, idx) => {
      if (c.controller === controller && c.location === location && c.sequence === sequence) {
        out.push({
          label: 'Special Summon',
          choice: { kind: 'idle', action: 'spsummon', index: idx },
          primary: true,
        });
      }
    });
    actions.activatable.forEach((c, idx) => {
      if (c.controller === controller && c.location === location && c.sequence === sequence) {
        out.push({
          label: 'Activate',
          choice: { kind: 'idle', action: 'activate', index: idx },
          primary: true,
        });
      }
    });
    actions.repositionable.forEach((c, idx) => {
      if (c.controller === controller && c.location === location && c.sequence === sequence) {
        out.push({
          label: 'Change Pos',
          choice: { kind: 'idle', action: 'reposition', index: idx },
        });
      }
    });
    actions.monsterSettable.forEach((c, idx) => {
      if (c.controller === controller && c.location === location && c.sequence === sequence) {
        out.push({ label: 'Set Monster', choice: { kind: 'idle', action: 'mset', index: idx } });
      }
    });
    actions.spellSettable.forEach((c, idx) => {
      if (c.controller === controller && c.location === location && c.sequence === sequence) {
        out.push({
          label: 'Set Spell/Trap',
          choice: { kind: 'idle', action: 'sset', index: idx },
        });
      }
    });
  } else if (prompt?.kind === 'battle') {
    const { actions } = prompt;
    actions.attackable.forEach((c, idx) => {
      if (c.controller === controller && c.location === location && c.sequence === sequence) {
        out.push({
          label: 'Attack',
          choice: { kind: 'battle', action: 'attack', index: idx },
          primary: true,
        });
      }
    });
    actions.activatable.forEach((c, idx) => {
      if (c.controller === controller && c.location === location && c.sequence === sequence) {
        out.push({
          label: 'Activate',
          choice: { kind: 'battle', action: 'activate', index: idx },
        });
      }
    });
  }

  return out;
}

function ZoneCell({
  label,
  slot,
  cardsById,
  selectable,
  actions,
  isOpenMenu,
  pendulumMarker,
  onToggleMenu,
  onSelectPlace,
  onInspectCard,
  onRespond,
}: {
  readonly label: string;
  readonly slot: DuelCardSlot | null;
  readonly cardsById: ReadonlyMap<number, Card>;
  readonly selectable: boolean;
  readonly actions: ReadonlyArray<InlineAction>;
  readonly isOpenMenu: boolean;
  readonly pendulumMarker?: 'left' | 'right' | undefined;
  readonly onToggleMenu: () => void;
  readonly onSelectPlace: () => void;
  readonly onInspectCard: (code: number) => void;
  readonly onRespond: (choice: PlayerResponseChoice) => void;
}) {
  const card = slot ? cardsById.get(slot.code) : undefined;
  const isFaceDown = slot?.orientation === 'face-down';
  const isDefense = slot?.position === 'defense';
  const hasActions = actions.length > 0;

  const displayAtk = slot && !isFaceDown && card ? (slot.currentAtk ?? card.atk) : null;
  const displayDef = slot && !isFaceDown && card ? (slot.currentDef ?? card.def) : null;
  const atkTrend =
    displayAtk !== null && card?.atk !== null && card?.atk !== undefined
      ? displayAtk > card.atk
        ? 'up'
        : displayAtk < card.atk
          ? 'down'
          : 'same'
      : 'same';
  const defTrend =
    displayDef !== null && card?.def !== null && card?.def !== undefined
      ? displayDef > card.def
        ? 'up'
        : displayDef < card.def
          ? 'down'
          : 'same'
      : 'same';

  const displayLevel =
    slot && !isFaceDown && card
      ? slot.currentLevel !== undefined && slot.currentLevel > 0
        ? slot.currentLevel
        : card.level
      : null;
  const displayRank =
    slot && !isFaceDown && card
      ? slot.currentRank !== undefined && slot.currentRank > 0
        ? slot.currentRank
        : card.rank
      : null;
  const levelChanged =
    displayLevel !== null &&
    card?.level !== null &&
    card?.level !== undefined &&
    displayLevel !== card.level;
  const rankChanged =
    displayRank !== null &&
    card?.rank !== null &&
    card?.rank !== undefined &&
    displayRank !== card.rank;

  return (
    <div className="relative flex aspect-[59/86] w-full items-center justify-center">
      <button
        type="button"
        aria-label={
          slot
            ? `${label}: ${isFaceDown ? 'Face-down card' : (card?.name ?? `Card #${String(slot.code)}`)}`
            : `${label}: Empty`
        }
        onMouseEnter={() => {
          if (slot && !isFaceDown) onInspectCard(slot.code);
        }}
        onFocus={() => {
          if (slot && !isFaceDown) onInspectCard(slot.code);
        }}
        onClick={() => {
          if (selectable) {
            onSelectPlace();
            return;
          }
          if (slot && !isFaceDown) {
            onInspectCard(slot.code);
          }
          if (hasActions) {
            onToggleMenu();
          }
        }}
        className={`relative flex h-full w-full items-center justify-center rounded border bg-[#070b1a]/80 p-0.5 transition ${
          selectable
            ? 'animate-pulse cursor-pointer border-cyan-300 bg-cyan-500/25 ring-2 ring-cyan-300'
            : hasActions
              ? 'cursor-pointer border-amber-400/80 ring-1 ring-amber-400/60 hover:border-amber-300'
              : 'border-cyan-400/40 hover:border-cyan-300/70'
        }`}
      >
        {pendulumMarker && !slot && (
          <span
            aria-hidden="true"
            className={`text-sm opacity-45 ${
              pendulumMarker === 'left' ? 'text-emerald-400' : 'text-violet-400'
            }`}
          >
            ◆
          </span>
        )}

        {slot ? (
          <div className={`w-full ${isDefense ? 'rotate-90 scale-75' : ''}`}>
            <CardArtwork card={card} code={slot.code} faceDown={isFaceDown} />
          </div>
        ) : null}
      </button>

      {slot && !isFaceDown && card && (displayLevel !== null || displayRank !== null) && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1 left-1 rounded px-1 font-mono text-[9px] font-bold ${
            levelChanged || rankChanged
              ? 'bg-cyan-950/90 text-cyan-300 ring-1 ring-cyan-400/70'
              : 'bg-black/80 text-amber-200'
          }`}
        >
          {displayRank !== null ? `R.${String(displayRank)}` : `Lv.${String(displayLevel)}`}
        </span>
      )}

      {slot && !isFaceDown && card && displayAtk !== null && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-1 bottom-1 left-1 rounded bg-black/80 px-1 text-center font-mono text-[9px] font-bold text-amber-200"
        >
          <span
            className={
              atkTrend === 'up'
                ? 'text-emerald-300'
                : atkTrend === 'down'
                  ? 'text-rose-400'
                  : 'text-amber-200'
            }
          >
            {formatCardStat(displayAtk)}
          </span>
          /
          <span
            className={
              defTrend === 'up'
                ? 'text-emerald-300'
                : defTrend === 'down'
                  ? 'text-rose-400'
                  : 'text-amber-200'
            }
          >
            {formatCardStat(displayDef)}
          </span>
        </span>
      )}

      {isOpenMenu && hasActions && (
        <div className="absolute bottom-full left-1/2 z-30 mb-1 flex -translate-x-1/2 flex-col gap-1 rounded border border-cyan-400/60 bg-[#080d21] p-1 shadow-xl">
          {actions.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={() => {
                onToggleMenu();
                onRespond(act.choice);
              }}
              className={`whitespace-nowrap rounded px-2 py-1 text-[11px] font-semibold ${
                act.primary
                  ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                  : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
              }`}
            >
              {act.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PileCell({
  label,
  count,
  topSlot,
  cardsById,
  isDeckStack,
  onClick,
}: {
  readonly label: string;
  readonly count: number;
  readonly topSlot?: DuelCardSlot | null;
  readonly cardsById: ReadonlyMap<number, Card>;
  readonly isDeckStack?: boolean;
  readonly onClick?: () => void;
}) {
  const topCard = topSlot ? cardsById.get(topSlot.code) : undefined;
  return (
    <div className="relative aspect-[59/86] w-full">
      <button
        type="button"
        onClick={onClick}
        aria-label={`${label} ${String(count)}`}
        className="flex h-full w-full flex-col items-center justify-center rounded border border-cyan-400/35 bg-[#070b1a]/80 p-0.5 text-[10px] text-slate-300 hover:border-cyan-300/70"
      >
        {isDeckStack && count > 0 ? (
          <CardBack />
        ) : topSlot ? (
          <CardArtwork card={topCard} code={topSlot.code} />
        ) : (
          <span className="text-[9px] text-slate-400">{label}</span>
        )}
      </button>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-1 bottom-1 rounded bg-black/85 px-1 font-mono text-[10px] font-bold text-amber-300"
      >
        {count}
      </span>
    </div>
  );
}

/** EDOPro-inspired solo duel board with card artwork, LP HUD, interactive zones & hand. */
export function DuelBoardView({
  board,
  cardsById,
  mode,
  onInspectCard,
  onRespond,
}: DuelBoardViewProps) {
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const [openPile, setOpenPile] = useState<{ player: 0 | 1; kind: 'gy' | 'banished' } | null>(null);

  const playerZones = board.players[0];
  const oppZones = board.players[1];

  const p0LpPct = Math.max(0, Math.min(100, (board.lp[0] / 8000) * 100));
  const p1LpPct = Math.max(0, Math.min(100, (board.lp[1] / 8000) * 100));

  const inspectedPileCards =
    openPile === null
      ? null
      : openPile.kind === 'gy'
        ? board.players[openPile.player].gy
        : board.players[openPile.player].banished;

  return (
    <div className="space-y-3">
      {/* Top LP & Phase HUD */}
      <div className="grid items-center gap-2 rounded-lg border border-cyan-500/30 bg-[#090e21] p-2.5 text-slate-100 sm:grid-cols-[1fr_auto_1fr]">
        <div>
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-cyan-200">Player 1</span>
            <span className="font-mono text-amber-300">{board.lp[0]} LP</span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded bg-slate-900 ring-1 ring-cyan-500/40">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-blue-400 transition-all"
              style={{ width: `${String(p0LpPct)}%` }}
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-1 px-2 text-center">
          <div className="text-[11px] font-semibold tracking-wider text-cyan-200 uppercase">
            Turn {board.turn} · {phaseTitle(board.phase)}
          </div>
          <div className="flex items-center gap-1">
            {PHASES.map((p) => (
              <span
                key={p}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  board.phase === p
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-800/80 text-slate-400'
                }`}
              >
                {p}
              </span>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-rose-200">
              {mode === 'dummy' ? 'Dummy Opponent' : 'Goldfish P2'}
            </span>
            <span className="font-mono text-amber-300">{board.lp[1]} LP</span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded bg-slate-900 ring-1 ring-rose-500/40">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all"
              style={{ width: `${String(p1LpPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* EDOPro Playmat */}
      <div className="space-y-2 rounded-xl border border-cyan-500/40 bg-gradient-to-b from-[#090d1f] via-[#171133] to-[#090d1f] p-3 text-slate-100 shadow-2xl">
        {/* Opponent Field (mirrored 7-column grid) */}
        <section aria-label="Opponent Field" className="space-y-1.5">
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            <PileCell
              label="Opp Deck"
              count={oppZones.mainDeckCount}
              cardsById={cardsById}
              isDeckStack
            />
            {[4, 3, 2, 1, 0].map((seq) => (
              <ZoneCell
                key={`opp-stz-${String(seq)}`}
                label={`Opp STZ ${String(seq + 1)}`}
                slot={oppZones.stz[seq] ?? null}
                cardsById={cardsById}
                selectable={isZoneSelectable(board, 1, LOCATION.SZONE, seq)}
                actions={[]}
                isOpenMenu={false}
                onToggleMenu={() => {}}
                onSelectPlace={() => {
                  onRespond({
                    kind: 'select_place',
                    places: [{ player: 1, location: LOCATION.SZONE, sequence: seq }],
                  });
                }}
                onInspectCard={onInspectCard}
                onRespond={onRespond}
              />
            ))}
            <PileCell
              label="Opp Extra"
              count={oppZones.extraDeckCount}
              cardsById={cardsById}
              isDeckStack
            />
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            <PileCell
              label="Opp GY"
              count={oppZones.gy.length}
              topSlot={oppZones.gy[oppZones.gy.length - 1] ?? null}
              cardsById={cardsById}
              onClick={() => {
                setOpenPile((prev) =>
                  prev?.player === 1 && prev.kind === 'gy' ? null : { player: 1, kind: 'gy' },
                );
              }}
            />
            {[4, 3, 2, 1, 0].map((seq) => (
              <ZoneCell
                key={`opp-mmz-${String(seq)}`}
                label={`Opp MMZ ${String(seq + 1)}`}
                slot={oppZones.mmz[seq] ?? null}
                cardsById={cardsById}
                selectable={isZoneSelectable(board, 1, LOCATION.MZONE, seq)}
                actions={[]}
                isOpenMenu={false}
                onToggleMenu={() => {}}
                onSelectPlace={() => {
                  onRespond({
                    kind: 'select_place',
                    places: [{ player: 1, location: LOCATION.MZONE, sequence: seq }],
                  });
                }}
                onInspectCard={onInspectCard}
                onRespond={onRespond}
              />
            ))}
            <ZoneCell
              label="Opp Field"
              slot={oppZones.field}
              cardsById={cardsById}
              selectable={isZoneSelectable(board, 1, LOCATION.SZONE, 5)}
              actions={[]}
              isOpenMenu={false}
              onToggleMenu={() => {}}
              onSelectPlace={() => {
                onRespond({
                  kind: 'select_place',
                  places: [{ player: 1, location: LOCATION.SZONE, sequence: 5 }],
                });
              }}
              onInspectCard={onInspectCard}
              onRespond={onRespond}
            />
          </div>
        </section>

        {/* Extra Monster Zones & Phase Banner */}
        <div className="grid grid-cols-7 items-center gap-1.5 py-0.5 sm:gap-2">
          <div className="text-center text-[10px] text-slate-400">
            <button
              type="button"
              onClick={() => {
                setOpenPile((prev) =>
                  prev?.player === 1 && prev.kind === 'banished'
                    ? null
                    : { player: 1, kind: 'banished' },
                );
              }}
              className="rounded border border-cyan-500/30 bg-[#070b1a] px-1.5 py-0.5 hover:border-cyan-400"
            >
              Opp Ban: {oppZones.banished.length}
            </button>
          </div>
          <div />
          <ZoneCell
            label="EMZ 1"
            slot={playerZones.emz[0] ?? oppZones.emz[1] ?? null}
            cardsById={cardsById}
            selectable={isZoneSelectable(board, 0, LOCATION.MZONE, 5)}
            actions={getActionsForLocation(board, 0, LOCATION.MZONE, 5)}
            isOpenMenu={openMenuKey === 'p0-emz-0'}
            onToggleMenu={() => {
              setOpenMenuKey((k) => (k === 'p0-emz-0' ? null : 'p0-emz-0'));
            }}
            onSelectPlace={() => {
              onRespond({
                kind: 'select_place',
                places: [{ player: 0, location: LOCATION.MZONE, sequence: 5 }],
              });
            }}
            onInspectCard={onInspectCard}
            onRespond={onRespond}
          />
          <div className="text-center">
            {board.activePrompt?.kind === 'select_place' ? (
              <span className="inline-block rounded bg-cyan-500/25 px-2 py-1 text-[10px] font-bold text-cyan-200 ring-1 ring-cyan-400">
                Click a glowing zone
              </span>
            ) : (
              <span className="text-xs font-bold tracking-wide text-white/80">
                {phaseTitle(board.phase)}
              </span>
            )}
          </div>
          <ZoneCell
            label="EMZ 2"
            slot={playerZones.emz[1] ?? oppZones.emz[0] ?? null}
            cardsById={cardsById}
            selectable={isZoneSelectable(board, 0, LOCATION.MZONE, 6)}
            actions={getActionsForLocation(board, 0, LOCATION.MZONE, 6)}
            isOpenMenu={openMenuKey === 'p0-emz-1'}
            onToggleMenu={() => {
              setOpenMenuKey((k) => (k === 'p0-emz-1' ? null : 'p0-emz-1'));
            }}
            onSelectPlace={() => {
              onRespond({
                kind: 'select_place',
                places: [{ player: 0, location: LOCATION.MZONE, sequence: 6 }],
              });
            }}
            onInspectCard={onInspectCard}
            onRespond={onRespond}
          />
          <div />
          <div className="text-center text-[10px] text-slate-400">
            <button
              type="button"
              onClick={() => {
                setOpenPile((prev) =>
                  prev?.player === 0 && prev.kind === 'banished'
                    ? null
                    : { player: 0, kind: 'banished' },
                );
              }}
              className="rounded border border-cyan-500/30 bg-[#070b1a] px-1.5 py-0.5 hover:border-cyan-400"
            >
              Banished: {playerZones.banished.length}
            </button>
          </div>
        </div>

        {/* Player Field (7-column grid) */}
        <section aria-label="Player Field" className="space-y-1.5">
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            <ZoneCell
              label="Player Field"
              slot={playerZones.field}
              cardsById={cardsById}
              selectable={isZoneSelectable(board, 0, LOCATION.SZONE, 5)}
              actions={getActionsForLocation(board, 0, LOCATION.SZONE, 5)}
              isOpenMenu={openMenuKey === 'p0-field'}
              onToggleMenu={() => {
                setOpenMenuKey((k) => (k === 'p0-field' ? null : 'p0-field'));
              }}
              onSelectPlace={() => {
                onRespond({
                  kind: 'select_place',
                  places: [{ player: 0, location: LOCATION.SZONE, sequence: 5 }],
                });
              }}
              onInspectCard={onInspectCard}
              onRespond={onRespond}
            />
            {[0, 1, 2, 3, 4].map((seq) => {
              const key = `p0-mmz-${String(seq)}`;
              return (
                <ZoneCell
                  key={key}
                  label={`Player MMZ ${String(seq + 1)}`}
                  slot={playerZones.mmz[seq] ?? null}
                  cardsById={cardsById}
                  selectable={isZoneSelectable(board, 0, LOCATION.MZONE, seq)}
                  actions={getActionsForLocation(board, 0, LOCATION.MZONE, seq)}
                  isOpenMenu={openMenuKey === key}
                  onToggleMenu={() => {
                    setOpenMenuKey((k) => (k === key ? null : key));
                  }}
                  onSelectPlace={() => {
                    onRespond({
                      kind: 'select_place',
                      places: [{ player: 0, location: LOCATION.MZONE, sequence: seq }],
                    });
                  }}
                  onInspectCard={onInspectCard}
                  onRespond={onRespond}
                />
              );
            })}
            <PileCell
              label="Player GY"
              count={playerZones.gy.length}
              topSlot={playerZones.gy[playerZones.gy.length - 1] ?? null}
              cardsById={cardsById}
              onClick={() => {
                setOpenPile((prev) =>
                  prev?.player === 0 && prev.kind === 'gy' ? null : { player: 0, kind: 'gy' },
                );
              }}
            />
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            <PileCell
              label="Player Extra"
              count={playerZones.extraDeckCount}
              cardsById={cardsById}
              isDeckStack
            />
            {[0, 1, 2, 3, 4].map((seq) => {
              const key = `p0-stz-${String(seq)}`;
              return (
                <ZoneCell
                  key={key}
                  label={`Player STZ ${String(seq + 1)}`}
                  slot={playerZones.stz[seq] ?? null}
                  cardsById={cardsById}
                  selectable={isZoneSelectable(board, 0, LOCATION.SZONE, seq)}
                  actions={getActionsForLocation(board, 0, LOCATION.SZONE, seq)}
                  isOpenMenu={openMenuKey === key}
                  pendulumMarker={seq === 0 ? 'left' : seq === 4 ? 'right' : undefined}
                  onToggleMenu={() => {
                    setOpenMenuKey((k) => (k === key ? null : key));
                  }}
                  onSelectPlace={() => {
                    onRespond({
                      kind: 'select_place',
                      places: [{ player: 0, location: LOCATION.SZONE, sequence: seq }],
                    });
                  }}
                  onInspectCard={onInspectCard}
                  onRespond={onRespond}
                />
              );
            })}
            <PileCell
              label="Player Deck"
              count={playerZones.mainDeckCount}
              cardsById={cardsById}
              isDeckStack
            />
          </div>
        </section>

        {/* Pile Inspector (GY / Banished) */}
        {openPile !== null && inspectedPileCards !== null && (
          <div className="rounded border border-cyan-500/40 bg-[#070b18] p-2.5 text-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold text-cyan-200">
                {openPile.player === 0 ? 'Player' : 'Opponent'}{' '}
                {openPile.kind === 'gy' ? 'Graveyard' : 'Banished'} ({inspectedPileCards.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpenPile(null);
                }}
                className="rounded border border-cyan-500/40 px-2 py-0.5 text-[11px] hover:bg-cyan-500/20"
              >
                Close
              </button>
            </div>
            {inspectedPileCards.length === 0 ? (
              <p className="text-slate-400">Empty.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {inspectedPileCards.map((slot) => (
                  <button
                    key={slot.instanceId}
                    type="button"
                    onClick={() => {
                      onInspectCard(slot.code);
                    }}
                    className="w-12 rounded border border-white/15 p-0.5 hover:border-cyan-400"
                  >
                    <CardArtwork card={cardsById.get(slot.code)} code={slot.code} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Interactive Player Hand */}
        <section aria-label="Player Hand" className="border-t border-cyan-500/30 pt-2.5">
          <h2 className="mb-2 text-xs font-semibold tracking-wide text-cyan-200 uppercase">
            Hand ({playerZones.hand.length})
          </h2>
          {playerZones.hand.length === 0 ? (
            <p className="text-xs text-slate-400">No cards in hand.</p>
          ) : (
            <ul className="flex flex-wrap justify-center gap-2">
              {playerZones.hand.map((slot, handIdx) => {
                const card = cardsById.get(slot.code);
                const actions = getActionsForLocation(board, 0, LOCATION.HAND, handIdx);
                const menuKey = `hand-${slot.instanceId}`;
                const isMenuOpen = openMenuKey === menuKey;
                const hasActions = actions.length > 0;

                return (
                  <li key={slot.instanceId} className="relative">
                    <button
                      type="button"
                      aria-label={card?.name ?? `Card #${String(slot.code)}`}
                      onMouseEnter={() => {
                        onInspectCard(slot.code);
                      }}
                      onFocus={() => {
                        onInspectCard(slot.code);
                      }}
                      onClick={() => {
                        onInspectCard(slot.code);
                        if (hasActions) {
                          setOpenMenuKey((k) => (k === menuKey ? null : menuKey));
                        }
                      }}
                      className={`w-16 rounded p-0.5 transition hover:-translate-y-1.5 sm:w-20 ${
                        hasActions
                          ? 'ring-2 ring-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.4)]'
                          : 'opacity-90 ring-1 ring-white/20 hover:opacity-100'
                      }`}
                    >
                      <CardArtwork card={card} code={slot.code} />
                    </button>

                    {isMenuOpen && hasActions && (
                      <div className="absolute bottom-full left-1/2 z-30 mb-1.5 flex -translate-x-1/2 flex-col gap-1 rounded border border-cyan-400/60 bg-[#080d21] p-1 shadow-xl">
                        {actions.map((act) => (
                          <button
                            key={act.label}
                            type="button"
                            onClick={() => {
                              setOpenMenuKey(null);
                              onRespond(act.choice);
                            }}
                            className={`whitespace-nowrap rounded px-2.5 py-1 text-[11px] font-semibold ${
                              act.primary
                                ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                                : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                            }`}
                          >
                            {act.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

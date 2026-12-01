import type { BoardCardInstance, Card, SandboxState, ZoneRef } from '@ygo-gaia/deck-core';
import { useMemo, useState } from 'react';

export interface XyzOverlayPopoverProps {
  state: SandboxState;
  host: BoardCardInstance;
  cardIndex: ReadonlyMap<number, Card>;
  onAttach: (materialInstanceId: string) => void;
  onDetach: (materialInstanceId: string, target: ZoneRef) => void;
}

/** Inline Xyz material manager for attaching cards under a monster and detaching them. */
export function XyzOverlayPopover({
  state,
  host,
  cardIndex,
  onAttach,
  onDetach,
}: XyzOverlayPopoverProps) {
  const candidates = useMemo(() => {
    const list: Array<{ instance: BoardCardInstance; sourceLabel: string }> = [];
    const addList = (items: ReadonlyArray<BoardCardInstance | null>, sourceLabel: string) => {
      for (const item of items) {
        if (item !== null && !item.isToken && item.instanceId !== host.instanceId) {
          list.push({ instance: item, sourceLabel });
        }
      }
    };
    addList(state.mmz, 'MMZ');
    addList(state.emz, 'EMZ');
    addList(state.stz, 'STZ');
    addList(state.hand, 'Hand');
    addList(state.gy, 'GY');
    return list;
  }, [host.instanceId, state.emz, state.gy, state.hand, state.mmz, state.stz]);

  const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');
  const effectiveCandidateId = candidates.some((c) => c.instance.instanceId === selectedCandidateId)
    ? selectedCandidateId
    : (candidates[0]?.instance.instanceId ?? '');

  return (
    <div className="space-y-2 rounded border border-[var(--border)] bg-[var(--surface)] p-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">Xyz Materials ({String(host.xyzMaterials.length)})</span>
        {candidates.length > 0 ? (
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Card to attach as Xyz material"
              value={effectiveCandidateId}
              onChange={(e) => {
                setSelectedCandidateId(e.target.value);
              }}
              className="rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 text-xs"
            >
              {candidates.map(({ instance, sourceLabel }) => {
                const name =
                  cardIndex.get(instance.cardId)?.name ?? `Card #${String(instance.cardId)}`;
                return (
                  <option key={instance.instanceId} value={instance.instanceId}>
                    {name} ({sourceLabel})
                  </option>
                );
              })}
            </select>
            <button
              type="button"
              disabled={effectiveCandidateId === ''}
              onClick={() => {
                if (effectiveCandidateId !== '') {
                  onAttach(effectiveCandidateId);
                }
              }}
              className="rounded border border-[var(--border)] px-2 py-0.5 font-medium hover:bg-[var(--surface-elevated)]"
            >
              Attach Xyz
            </button>
          </div>
        ) : null}
      </div>

      {host.xyzMaterials.length > 0 ? (
        <ul className="space-y-1">
          {host.xyzMaterials.map((mat) => {
            const name = cardIndex.get(mat.cardId)?.name ?? `Card #${String(mat.cardId)}`;
            return (
              <li
                key={mat.instanceId}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span>{name}</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onDetach(mat.instanceId, { zone: 'gy' });
                    }}
                    className="rounded border border-[var(--border)] px-1.5 py-0.5 hover:bg-[var(--surface-elevated)]"
                  >
                    Detach to GY
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDetach(mat.instanceId, { zone: 'banished' });
                    }}
                    className="rounded border border-[var(--border)] px-1.5 py-0.5 hover:bg-[var(--surface-elevated)]"
                  >
                    Detach Banish
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDetach(mat.instanceId, { zone: 'hand' });
                    }}
                    className="rounded border border-[var(--border)] px-1.5 py-0.5 hover:bg-[var(--surface-elevated)]"
                  >
                    Detach Hand
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-[var(--text-muted)]">No materials attached.</p>
      )}
    </div>
  );
}

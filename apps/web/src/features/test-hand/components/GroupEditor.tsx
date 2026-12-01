import type { Card, ProbabilityGroup } from '@ygo-gaia/deck-core';
import { useMemo, useState } from 'react';

export interface GroupEditorProps {
  mainDeck: ReadonlyArray<number>;
  cardIndex: ReadonlyMap<number, Card>;
  groups: ReadonlyArray<ProbabilityGroup>;
  onUpdateGroups: (nextGroups: ProbabilityGroup[]) => void;
}

interface UniqueDeckCard {
  id: number;
  name: string;
  copies: number;
}

/** Editor for creating overlapping card groups with minimum required counts. */
export function GroupEditor({ mainDeck, cardIndex, groups, onUpdateGroups }: GroupEditorProps) {
  const [newName, setNewName] = useState('');
  const [newMinCount, setNewMinCount] = useState(1);

  const uniqueCards = useMemo<UniqueDeckCard[]>(() => {
    const counts = new Map<number, number>();
    for (const id of mainDeck) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([id, copies]) => ({
        id,
        name: cardIndex.get(id)?.name ?? `Unknown #${String(id)}`,
        copies,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [cardIndex, mainDeck]);

  const handleAddGroup = () => {
    const trimmed = newName.trim();
    if (trimmed.length === 0) {
      return;
    }
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `grp-${String(Date.now())}-${String(groups.length)}`;
    const next: ProbabilityGroup[] = [
      ...groups,
      {
        id,
        name: trimmed,
        minCount: Math.max(1, Math.trunc(newMinCount)),
        cardIds: [],
      },
    ];
    onUpdateGroups(next);
    setNewName('');
    setNewMinCount(1);
  };

  const handleDeleteGroup = (groupId: string) => {
    onUpdateGroups(groups.filter((g) => g.id !== groupId));
  };

  const handleMinCountChange = (groupId: string, value: number) => {
    const safeMin = Math.max(0, Math.trunc(Number.isFinite(value) ? value : 1));
    onUpdateGroups(groups.map((g) => (g.id === groupId ? { ...g, minCount: safeMin } : g)));
  };

  const handleToggleCard = (groupId: string, cardId: number) => {
    onUpdateGroups(
      groups.map((g) => {
        if (g.id !== groupId) {
          return g;
        }
        const exists = g.cardIds.includes(cardId);
        return {
          ...g,
          cardIds: exists ? g.cardIds.filter((id) => id !== cardId) : [...g.cardIds, cardId],
        };
      }),
    );
  };

  return (
    <section
      aria-label="Card probability groups"
      className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">Card Groups</h2>
        <p className="text-xs text-[var(--text-muted)]">
          Tag cards into named groups (overlapping groups supported).
        </p>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleAddGroup();
        }}
        className="flex flex-wrap items-end gap-2"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="new-group-name" className="text-xs font-medium">
            Group name
          </label>
          <input
            id="new-group-name"
            type="text"
            placeholder="e.g. Starters"
            value={newName}
            onChange={(event) => {
              setNewName(event.target.value);
            }}
            className="rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="new-group-min" className="text-xs font-medium">
            Min in hand
          </label>
          <input
            id="new-group-min"
            type="number"
            min={1}
            max={6}
            value={newMinCount}
            onChange={(event) => {
              setNewMinCount(Number(event.target.value) || 1);
            }}
            className="w-20 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
          />
        </div>
        <button
          type="submit"
          disabled={newName.trim().length === 0}
          className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] disabled:opacity-40"
        >
          Add group
        </button>
      </form>

      {groups.length === 0 ? (
        <p className="rounded border border-dashed border-[var(--border)] p-3 text-xs text-[var(--text-muted)]">
          No groups defined yet. Add a group like &ldquo;Starters&rdquo; or &ldquo;Extenders&rdquo;
          to compute opening probabilities.
        </p>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => (
            <div
              key={group.id}
              className="space-y-2 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold">{group.name}</span>
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor={`min-${group.id}`} className="text-[var(--text-muted)]">
                    Min:
                  </label>
                  <input
                    id={`min-${group.id}`}
                    type="number"
                    min={0}
                    max={6}
                    value={group.minCount}
                    aria-label={`Minimum count for ${group.name}`}
                    onChange={(event) => {
                      handleMinCountChange(group.id, Number(event.target.value));
                    }}
                    className="w-16 rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    aria-label={`Delete group ${group.name}`}
                    onClick={() => {
                      handleDeleteGroup(group.id);
                    }}
                    className="rounded border border-red-500/40 px-2 py-1 text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400"
                  >
                    Delete
                  </button>
                </div>
              </div>

              {uniqueCards.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">Main Deck is empty.</p>
              ) : (
                <fieldset className="space-y-1">
                  <legend className="text-[11px] text-[var(--text-muted)]">
                    Cards in {group.name}
                  </legend>
                  <div className="grid max-h-40 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
                    {uniqueCards.map((card) => {
                      const checked = group.cardIds.includes(card.id);
                      return (
                        <label
                          key={card.id}
                          className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-0.5 text-xs hover:bg-[var(--surface-elevated)]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              handleToggleCard(group.id, card.id);
                            }}
                          />
                          <span className="truncate">{card.name}</span>
                          <span className="ml-auto text-[11px] text-[var(--text-muted)]">
                            ×{String(card.copies)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

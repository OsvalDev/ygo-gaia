import * as Dialog from '@radix-ui/react-dialog';
import type { Deck, DeckCounts, DeckFormat, DeckSortBy } from '@ygo-gaia/deck-core';
import { useState, type ChangeEvent } from 'react';

import { DEMO_DECK_TEMPLATES } from '../demoDecks.js';

export interface DeckManagerBarProps {
  decks: ReadonlyArray<Deck>;
  activeDeck: Deck | null;
  counts: DeckCounts | null;
  canUndo: boolean;
  canRedo: boolean;
  lastDeletedDeckName: string | null;
  onSelectDeck: (deckId: string) => void;
  onCreateDeck: (name: string) => Promise<void>;
  onRenameDeck: (deckId: string, name: string) => Promise<void>;
  onDuplicateDeck: (deckId: string) => Promise<void>;
  onDeleteDeck: (deckId: string) => Promise<void>;
  onUndoDelete: () => Promise<void>;
  onFormatChange: (format: DeckFormat) => Promise<void>;
  onSortMain: (sortBy: DeckSortBy) => Promise<void>;
  onUndo: () => Promise<void>;
  onRedo: () => Promise<void>;
  onLoadDemo: (templateKey: string) => Promise<void>;
  onExportBackup: () => void;
  onRestoreBackup: (rawJson: string) => Promise<void>;
  onOpenImportExport: () => void;
}

/** Deck selector, CRUD actions, undo/redo, sort, backup/restore, and demo deck onboarding. */
export function DeckManagerBar({
  decks,
  activeDeck,
  counts,
  canUndo,
  canRedo,
  lastDeletedDeckName,
  onSelectDeck,
  onCreateDeck,
  onRenameDeck,
  onDuplicateDeck,
  onDeleteDeck,
  onUndoDelete,
  onFormatChange,
  onSortMain,
  onUndo,
  onRedo,
  onLoadDemo,
  onExportBackup,
  onRestoreBackup,
  onOpenImportExport,
}: DeckManagerBarProps) {
  const [newName, setNewName] = useState('');
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleBackupUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    const text = await file.text();
    await onRestoreBackup(text);
    event.target.value = '';
  };

  return (
    <div className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="deck-selector" className="text-xs font-medium">
          Active deck
        </label>
        <select
          id="deck-selector"
          value={activeDeck?.id ?? ''}
          onChange={(event) => {
            onSelectDeck(event.target.value);
          }}
          className="min-w-44 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
        >
          {decks.length === 0 ? <option value="">No saved decks</option> : null}
          {decks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.format.toUpperCase()})
            </option>
          ))}
        </select>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void onCreateDeck(newName.trim() || `Deck ${String(decks.length + 1)}`);
            setNewName('');
          }}
          className="flex items-center gap-1.5"
        >
          <input
            aria-label="New deck name"
            type="text"
            value={newName}
            onChange={(event) => {
              setNewName(event.target.value);
            }}
            placeholder="New deck name"
            className="w-36 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
          />
          <button
            type="submit"
            className="rounded-md bg-[var(--accent)] px-2.5 py-1.5 text-xs font-medium text-[var(--accent-text)]"
          >
            New deck
          </button>
        </form>

        {activeDeck !== null ? (
          <>
            <button
              type="button"
              onClick={() => {
                setRenameValue(activeDeck.name);
                setRenameOpen(true);
              }}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
            >
              Rename
            </button>
            <button
              type="button"
              onClick={() => {
                void onDuplicateDeck(activeDeck.id);
              }}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
            >
              Duplicate
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteOpen(true);
              }}
              className="rounded-md border border-red-500/40 bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
            >
              Delete
            </button>
          </>
        ) : null}

        <button
          type="button"
          onClick={onOpenImportExport}
          className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
        >
          Import / Export
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {activeDeck !== null ? (
            <>
              <label htmlFor="deck-format-select" className="font-medium">
                Format
              </label>
              <select
                id="deck-format-select"
                value={activeDeck.format}
                onChange={(event) => {
                  const val = event.target.value;
                  if (val === 'tcg' || val === 'ocg') {
                    void onFormatChange(val);
                  }
                }}
                className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs"
              >
                <option value="tcg">TCG</option>
                <option value="ocg">OCG</option>
              </select>

              <button
                type="button"
                disabled={!canUndo}
                onClick={() => {
                  void onUndo();
                }}
                className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 disabled:opacity-40"
              >
                Undo
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={() => {
                  void onRedo();
                }}
                className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 disabled:opacity-40"
              >
                Redo
              </button>

              <span className="text-[var(--text-muted)]">Sort Main:</span>
              {(['type', 'name', 'level'] as const).map((by) => (
                <button
                  key={by}
                  type="button"
                  onClick={() => {
                    void onSortMain(by);
                  }}
                  className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 capitalize hover:border-[var(--accent)]"
                >
                  {by}
                </button>
              ))}
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {decks.length > 0 ? (
            <button
              type="button"
              onClick={onExportBackup}
              className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 hover:border-[var(--accent)]"
            >
              Backup JSON
            </button>
          ) : null}
          <label className="cursor-pointer rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 hover:border-[var(--accent)]">
            Restore JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={(event) => {
                void handleBackupUpload(event);
              }}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {counts !== null ? (
        <p className="text-xs text-[var(--text-muted)]">
          Breakdown: {String(counts.breakdown.monster)} Monster · {String(counts.breakdown.spell)}{' '}
          Spell · {String(counts.breakdown.trap)} Trap
          {counts.breakdown.unknown > 0 ? ` · ${String(counts.breakdown.unknown)} Unknown` : ''}
        </p>
      ) : null}

      {lastDeletedDeckName !== null ? (
        <div
          role="status"
          className="flex items-center justify-between rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
        >
          <span>Deleted &ldquo;{lastDeletedDeckName}&rdquo;.</span>
          <button
            type="button"
            onClick={() => {
              void onUndoDelete();
            }}
            className="font-semibold text-[var(--accent)] underline"
          >
            Undo delete
          </button>
        </div>
      ) : null}

      {decks.length === 0 ? (
        <div className="rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)] p-3">
          <p className="text-xs font-semibold">Start with a preloaded demo deck (1 click):</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {DEMO_DECK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.key}
                type="button"
                onClick={() => {
                  void onLoadDemo(tpl.key);
                }}
                className="rounded-md border border-[var(--border)] px-3 py-1.5 text-left text-xs hover:border-[var(--accent)]"
              >
                <span className="block font-semibold">{tpl.name}</span>
                <span className="text-[11px] text-[var(--text-muted)]">{tpl.description}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <Dialog.Root open={renameOpen} onOpenChange={setRenameOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(92vw,24rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl">
            <Dialog.Title className="text-base font-bold">Rename deck</Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-[var(--text-muted)]">
              Enter a new name for this deck.
            </Dialog.Description>
            <form
              className="mt-3 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (activeDeck !== null) {
                  void onRenameDeck(activeDeck.id, renameValue);
                }
                setRenameOpen(false);
              }}
            >
              <input
                aria-label="Deck name"
                type="text"
                value={renameValue}
                onChange={(event) => {
                  setRenameValue(event.target.value);
                }}
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm"
              />
              <div className="flex justify-end gap-2">
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                </Dialog.Close>
                <button
                  type="submit"
                  className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
                >
                  Save
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={deleteOpen} onOpenChange={setDeleteOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(92vw,24rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl">
            <Dialog.Title className="text-base font-bold">Delete deck?</Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-[var(--text-muted)]">
              &ldquo;{activeDeck?.name}&rdquo; will be removed. You can undo immediately after.
            </Dialog.Description>
            <div className="mt-4 flex justify-end gap-2">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs"
                >
                  Cancel
                </button>
              </Dialog.Close>
              <button
                type="button"
                onClick={() => {
                  if (activeDeck !== null) {
                    void onDeleteDeck(activeDeck.id);
                  }
                  setDeleteOpen(false);
                }}
                className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white"
              >
                Confirm delete
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

import * as Dialog from '@radix-ui/react-dialog';
import type { Deck, DeckFormat } from '@ygo-gaia/deck-core';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';

import { DEMO_DECK_TEMPLATES } from '../demoDecks.js';

export interface DeckManagerBarProps {
  decks: ReadonlyArray<Deck>;
  activeDeck: Deck | null;
  lastDeletedDeckName: string | null;
  onSelectDeck: (deckId: string) => void;
  onCreateDeck: (name: string) => Promise<void>;
  onRenameDeck: (deckId: string, name: string) => Promise<void>;
  onDuplicateDeck: (deckId: string) => Promise<void>;
  onDeleteDeck: (deckId: string) => Promise<void>;
  onUndoDelete: () => Promise<void>;
  onFormatChange: (format: DeckFormat) => Promise<void>;
  onLoadDemo: (templateKey: string) => Promise<void>;
  onExportBackup: () => void;
  onRestoreBackup: (rawJson: string) => Promise<void>;
  onOpenImportExport: () => void;
}

/** Compact deck selector and accessible menu for deck actions. */
export function DeckManagerBar({
  decks,
  activeDeck,
  lastDeletedDeckName,
  onSelectDeck,
  onCreateDeck,
  onRenameDeck,
  onDuplicateDeck,
  onDeleteDeck,
  onUndoDelete,
  onFormatChange,
  onLoadDemo,
  onExportBackup,
  onRestoreBackup,
  onOpenImportExport,
}: DeckManagerBarProps) {
  const [newName, setNewName] = useState('');
  const [newDeckOpen, setNewDeckOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest('[data-radix-dialog-content], [data-radix-dialog-overlay]') !== null
      ) {
        return;
      }
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target) &&
        !menuButtonRef.current?.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const closeMenu = () => {
    setMenuOpen(false);
    menuButtonRef.current?.focus();
  };

  const focusMenuItem = (index: number) => {
    const items = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    if (items === undefined || items.length === 0) {
      return;
    }
    items[(index + items.length) % items.length]?.focus();
  };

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
    <>
      <div className="deck-manager-bar relative flex min-w-0 shrink-0 items-center gap-2">
        <label htmlFor="deck-selector" className="sr-only">
          Active deck
        </label>
        <select
          id="deck-selector"
          value={activeDeck?.id ?? ''}
          onChange={(event) => {
            onSelectDeck(event.target.value);
          }}
          className="deck-toolbar-control min-w-0 max-w-48 px-2.5 text-xs"
        >
          {decks.length === 0 ? <option value="">No saved decks</option> : null}
          {decks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        {activeDeck !== null ? (
          <>
            <label htmlFor="deck-format-select" className="sr-only">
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
              className="deck-toolbar-control px-2 text-xs"
            >
              <option value="tcg">TCG</option>
              <option value="ocg">OCG</option>
            </select>
          </>
        ) : null}

        <button
          ref={menuButtonRef}
          type="button"
          aria-label="More deck actions"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls="deck-actions-menu"
          onClick={() => {
            setMenuOpen((open) => !open);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setMenuOpen(true);
            }
          }}
          className="deck-toolbar-control w-9 px-0 text-lg leading-none"
        >
          ⋯
        </button>

        {menuOpen ? (
          <div
            id="deck-actions-menu"
            ref={menuRef}
            role="menu"
            aria-label="Deck actions"
            tabIndex={-1}
            onKeyDown={(event) => {
              const items =
                menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
              const currentIndex =
                items === undefined
                  ? -1
                  : Array.from(items).findIndex((item) => item === document.activeElement);
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                focusMenuItem(currentIndex + 1);
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                focusMenuItem(currentIndex <= 0 ? (items?.length ?? 1) - 1 : currentIndex - 1);
              } else if (event.key === 'Home') {
                event.preventDefault();
                focusMenuItem(0);
              } else if (event.key === 'End') {
                event.preventDefault();
                focusMenuItem((items?.length ?? 1) - 1);
              }
            }}
            className="absolute top-full right-0 z-30 mt-1 w-60 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-1 shadow-xl"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setNewName('');
                setMenuOpen(false);
                setNewDeckOpen(true);
              }}
              className="deck-toolbar-menu-item"
            >
              New deck
            </button>
            {activeDeck !== null ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setRenameValue(activeDeck.name);
                    setMenuOpen(false);
                    setRenameOpen(true);
                  }}
                  className="deck-toolbar-menu-item"
                >
                  Rename
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenu();
                    void onDuplicateDeck(activeDeck.id);
                  }}
                  className="deck-toolbar-menu-item"
                >
                  Duplicate
                </button>
              </>
            ) : null}
            <div role="separator" className="my-1 border-t border-[var(--border)]" />
            <button
              type="button"
              role="menuitem"
              onClick={onOpenImportExport}
              className="deck-toolbar-menu-item"
            >
              Import / Export
            </button>
            {decks.length > 0 ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMenu();
                  onExportBackup();
                }}
                className="deck-toolbar-menu-item"
              >
                Backup JSON
              </button>
            ) : null}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeMenu();
                restoreInputRef.current?.click();
              }}
              className="deck-toolbar-menu-item"
            >
              Restore JSON
            </button>
            {decks.length === 0 ? (
              <>
                <div role="separator" className="my-1 border-t border-[var(--border)]" />
                <span
                  role="presentation"
                  className="block px-3 py-1 text-[11px] text-[var(--text-muted)]"
                >
                  Load a demo deck
                </span>
                {DEMO_DECK_TEMPLATES.map((template) => (
                  <button
                    key={template.key}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu();
                      void onLoadDemo(template.key);
                    }}
                    className="deck-toolbar-menu-item"
                  >
                    {template.name}
                  </button>
                ))}
              </>
            ) : null}
            {activeDeck !== null ? (
              <>
                <div role="separator" className="my-1 border-t border-[var(--border)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setDeleteOpen(true);
                  }}
                  className="deck-toolbar-menu-item text-red-400 hover:bg-red-500/10"
                >
                  Delete
                </button>
              </>
            ) : null}
          </div>
        ) : null}

        <input
          ref={restoreInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(event) => {
            void handleBackupUpload(event);
          }}
          className="sr-only"
          aria-hidden="true"
          tabIndex={-1}
        />

        {lastDeletedDeckName !== null ? (
          <div
            role="status"
            className="absolute top-full left-0 z-20 mt-1 flex min-w-64 items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs shadow-lg"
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
      </div>

      <Dialog.Root open={newDeckOpen} onOpenChange={setNewDeckOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
          <Dialog.Content
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              menuButtonRef.current?.focus();
            }}
            className="deck-editor-dialog fixed top-1/2 left-1/2 z-50 w-[min(92vw,24rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 shadow-2xl"
          >
            <Dialog.Title className="text-base font-semibold">New deck</Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-[var(--text-muted)]">
              Choose a name for your deck.
            </Dialog.Description>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                void onCreateDeck(newName.trim() || `Deck ${String(decks.length + 1)}`);
                setNewDeckOpen(false);
              }}
            >
              <label htmlFor="new-deck-name" className="sr-only">
                New deck name
              </label>
              <input
                id="new-deck-name"
                type="text"
                value={newName}
                onChange={(event) => {
                  setNewName(event.target.value);
                }}
                placeholder="Deck name"
                className="deck-toolbar-control w-full px-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <Dialog.Close asChild>
                  <button type="button" className="deck-toolbar-control px-3 text-xs">
                    Cancel
                  </button>
                </Dialog.Close>
                <button
                  type="submit"
                  className="deck-toolbar-control deck-toolbar-control-primary px-3 text-xs font-semibold"
                >
                  Create deck
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={renameOpen} onOpenChange={setRenameOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
          <Dialog.Content
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              menuButtonRef.current?.focus();
            }}
            className="deck-editor-dialog fixed top-1/2 left-1/2 z-50 w-[min(92vw,24rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 shadow-2xl"
          >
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
                className="deck-toolbar-control w-full px-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <Dialog.Close asChild>
                  <button type="button" className="deck-toolbar-control px-3 text-xs">
                    Cancel
                  </button>
                </Dialog.Close>
                <button
                  type="submit"
                  className="deck-toolbar-control deck-toolbar-control-primary px-3 text-xs font-semibold"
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
          <Dialog.Content
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              menuButtonRef.current?.focus();
            }}
            className="deck-editor-dialog fixed top-1/2 left-1/2 z-50 w-[min(92vw,24rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 shadow-2xl"
          >
            <Dialog.Title className="text-base font-bold">Delete deck?</Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-[var(--text-muted)]">
              &ldquo;{activeDeck?.name}&rdquo; will be removed. You can undo immediately after.
            </Dialog.Description>
            <div className="mt-4 flex justify-end gap-2">
              <Dialog.Close asChild>
                <button type="button" className="deck-toolbar-control px-3 text-xs">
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
                className="deck-toolbar-control deck-toolbar-control-danger px-3 text-xs font-semibold"
              >
                Confirm delete
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { loadCardCatalog, useCardSearchStore } from '../card-search/index.js';
import { useDeckEditorStore } from '../deck-editor/store.js';

import { DuelBoardView } from './components/DuelBoardView.js';
import { DuelLogDrawer } from './components/DuelLogDrawer.js';
import { DuelPromptPanel } from './components/DuelPromptPanel.js';
import { useDuelStore } from './store.js';

/** Lazy-loaded `/duel` page powered by `@ygo-gaia/engine` in a dedicated Web Worker. */
export function DuelPage() {
  const [searchParams] = useSearchParams();
  const requestedDeckId = searchParams.get('deckId');

  const cards = useCardSearchStore((s) => s.cards);
  const manifest = useCardSearchStore((s) => s.manifest);
  const catalogStatus = useCardSearchStore((s) => s.catalogStatus);
  const setCatalogLoading = useCardSearchStore((s) => s.setCatalogLoading);
  const setCatalogData = useCardSearchStore((s) => s.setCatalogData);
  const setCatalogError = useCardSearchStore((s) => s.setCatalogError);

  const decks = useDeckEditorStore((s) => s.decks);
  const activeDeckId = useDeckEditorStore((s) => s.activeDeckId);
  const hydrateDecks = useDeckEditorStore((s) => s.hydrate);
  const loadDemoDeck = useDeckEditorStore((s) => s.loadDemoDeck);

  const [manualDeckId, setManualDeckId] = useState<string>('');

  const status = useDuelStore((s) => s.status);
  const backend = useDuelStore((s) => s.backend);
  const mode = useDuelStore((s) => s.mode);
  const board = useDuelStore((s) => s.board);
  const lastAnnouncement = useDuelStore((s) => s.lastAnnouncement);
  const errorMessage = useDuelStore((s) => s.errorMessage);
  const setMode = useDuelStore((s) => s.setMode);
  const startDuel = useDuelStore((s) => s.startDuel);
  const respond = useDuelStore((s) => s.respond);
  const resetDuel = useDuelStore((s) => s.resetDuel);

  useEffect(() => {
    void hydrateDecks();
  }, [hydrateDecks]);

  useEffect(() => {
    if (catalogStatus !== 'idle' || cards.length > 0) return;
    setCatalogLoading();
    void loadCardCatalog({
      onData: (snapshot) => {
        setCatalogData({
          cards: snapshot.cards,
          manifest: snapshot.manifest,
          isRefreshing: snapshot.isRefreshing,
          ...(snapshot.staleError !== undefined ? { staleError: snapshot.staleError } : {}),
        });
      },
      onError: (err) => {
        setCatalogError({
          storageCorrupted: err.kind === 'storage-corrupted',
          message: err.message,
        });
      },
    });
  }, [cards.length, catalogStatus, setCatalogData, setCatalogError, setCatalogLoading]);

  useEffect(() => {
    return () => {
      useDuelStore.getState().resetDuel();
    };
  }, []);

  const selectedDeckId = useMemo(() => {
    if (manualDeckId && decks.some((d) => d.id === manualDeckId)) {
      return manualDeckId;
    }
    if (requestedDeckId && decks.some((d) => d.id === requestedDeckId)) {
      return requestedDeckId;
    }
    if (activeDeckId && decks.some((d) => d.id === activeDeckId)) {
      return activeDeckId;
    }
    return decks[0]?.id ?? '';
  }, [activeDeckId, decks, manualDeckId, requestedDeckId]);

  const cardsById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const selectedDeck = useMemo(
    () => decks.find((d) => d.id === selectedDeckId) ?? null,
    [decks, selectedDeckId],
  );

  const handleStart = () => {
    if (!selectedDeck) return;
    const assetOrigin = (import.meta.env.VITE_ASSET_ORIGIN ?? '').trim();
    startDuel({
      deck: selectedDeck,
      cardsById,
      mode,
      ...(assetOrigin.length > 0 ? { baseUrl: assetOrigin } : {}),
      ...(manifest?.engine !== undefined ? { engineManifest: manifest.engine } : {}),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
        <div>
          <h1 className="text-lg font-bold">Solo Duel (Engine)</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Turn {board.turn} · Phase: {board.phase} ·{' '}
            {backend === 'wasm'
              ? 'ocgcore-wasm (Lua rules)'
              : backend === 'scripted'
                ? 'Scripted fallback'
                : 'Rules enforced in isolated Web Worker'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="duel-deck-select" className="sr-only">
            Select deck
          </label>
          <select
            id="duel-deck-select"
            aria-label="Select deck"
            value={selectedDeckId}
            onChange={(e) => {
              setManualDeckId(e.target.value);
            }}
            className="rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
          >
            {decks.length === 0 ? <option value="">No saved decks</option> : null}
            {decks.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.main.length} Main)
              </option>
            ))}
          </select>

          {decks.length === 0 && (
            <button
              type="button"
              onClick={() => void loadDemoDeck('blue-eyes-chaos')}
              className="rounded border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium"
            >
              Load Demo Deck
            </button>
          )}

          <div
            role="group"
            aria-label="Solo Mode"
            className="flex rounded border border-[var(--border)]"
          >
            <button
              type="button"
              aria-pressed={mode === 'goldfish'}
              onClick={() => {
                setMode('goldfish');
              }}
              className={`px-2.5 py-1.5 text-xs font-medium ${
                mode === 'goldfish' ? 'bg-[var(--accent)] text-[var(--accent-text)]' : ''
              }`}
            >
              Goldfish
            </button>
            <button
              type="button"
              aria-pressed={mode === 'dummy'}
              onClick={() => {
                setMode('dummy');
              }}
              className={`px-2.5 py-1.5 text-xs font-medium ${
                mode === 'dummy' ? 'bg-[var(--accent)] text-[var(--accent-text)]' : ''
              }`}
            >
              Dummy Opponent
            </button>
          </div>

          <button
            type="button"
            disabled={selectedDeck === null || status === 'loading'}
            onClick={handleStart}
            className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] disabled:opacity-50"
          >
            {board.started ? 'Restart Duel' : 'Start Solo Duel'}
          </button>

          {board.started && (
            <button
              type="button"
              onClick={resetDuel}
              className="rounded border border-[var(--border)] px-2.5 py-1.5 text-xs"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
        >
          {errorMessage}
        </div>
      )}

      {board.winner && (
        <div
          role="status"
          className="rounded border border-[var(--accent)] bg-[var(--surface-elevated)] p-3 text-sm font-semibold"
        >
          Duel finished — {board.winner.player === 0 ? 'Player' : 'Opponent'} wins!
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <DuelBoardView board={board} cardsById={cardsById} />
          <DuelPromptPanel prompt={board.activePrompt} cardsById={cardsById} onRespond={respond} />
        </div>
        <DuelLogDrawer log={board.log} chain={board.chain} cardsById={cardsById} />
      </div>

      <p className="text-xs text-[var(--text-muted)]">
        Rules engine powered by{' '}
        <a
          href="https://github.com/edo9300/ygopro-core"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          ygopro-core
        </a>{' '}
        &amp;{' '}
        <a
          href="https://github.com/ProjectIgnis/CardScripts"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Project Ignis CardScripts
        </a>{' '}
        (AGPL-3.0). Corresponding source &amp; WASM build scripts in{' '}
        <a
          href="https://github.com/OsvalDev/ygo-gaia/tree/master/packages/engine/wasm"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          packages/engine/wasm
        </a>
        .
      </p>

      <div role="status" aria-live="polite" className="sr-only">
        {lastAnnouncement}
      </div>
    </div>
  );
}

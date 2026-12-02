import type { EngineAssetsManifest } from '@ygo-gaia/deck-core';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { loadCardCatalog, useCardSearchStore } from '../card-search/index.js';
import { useDeckEditorStore } from '../deck-editor/store.js';

import { CardPreviewSidebar } from './components/CardPreviewSidebar.js';
import { DuelBoardView } from './components/DuelBoardView.js';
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
  const [inspectedCardCode, setInspectedCardCode] = useState<number | null>(null);
  const [devEngineManifest, setDevEngineManifest] = useState<EngineAssetsManifest | undefined>(
    undefined,
  );
  const [devSetcodesById, setDevSetcodesById] = useState<ReadonlyMap<number, number[]> | undefined>(
    undefined,
  );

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
    if (!import.meta.env.DEV || manifest?.engine !== undefined) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch('/dev-engine/engine-manifest.json', { signal: controller.signal });
        if (!res.ok) return;
        const parsed = (await res.json()) as EngineAssetsManifest;
        setDevEngineManifest(parsed);
        const scRes = await fetch('/dev-engine/setcodes.json', { signal: controller.signal });
        if (scRes.ok) {
          const raw = (await scRes.json()) as Record<string, number[]>;
          const map = new Map<number, number[]>();
          for (const [k, v] of Object.entries(raw)) {
            map.set(Number(k), v);
          }
          setDevSetcodesById(map);
        }
      } catch {
        // Local dev engine cache not synced or aborted; falls back to ScriptedRulesRuntime
      }
    })();
    return () => {
      controller.abort();
    };
  }, [manifest?.engine]);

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

  const effectiveEngineManifest = manifest?.engine ?? devEngineManifest;

  const handleStart = () => {
    if (!selectedDeck) return;
    const assetOrigin = (import.meta.env.VITE_ASSET_ORIGIN ?? '').trim();
    startDuel({
      deck: selectedDeck,
      cardsById,
      ...(devSetcodesById !== undefined ? { setcodesById: devSetcodesById } : {}),
      mode,
      ...(assetOrigin.length > 0 ? { baseUrl: assetOrigin } : {}),
      ...(effectiveEngineManifest !== undefined ? { engineManifest: effectiveEngineManifest } : {}),
    });
  };

  const inspectedCard = inspectedCardCode !== null ? cardsById.get(inspectedCardCode) : undefined;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/30 bg-[#0b1022] px-3 py-1.5 text-slate-100">
        <div>
          <h1 className="text-lg font-bold text-cyan-100">Solo Duel (Engine)</h1>
          <p className="text-xs text-slate-300">
            Turn {board.turn} · Phase: {board.phase} ·{' '}
            {backend === 'wasm' ? (
              <span className="font-semibold text-emerald-300">ocgcore-wasm (Lua rules)</span>
            ) : backend === 'scripted' ? (
              <span className="font-semibold text-amber-300">
                {import.meta.env.DEV
                  ? 'Scripted fallback (basic rules only — run pnpm dev:engine for Lua scripts)'
                  : 'Scripted fallback (Lua scripts unavailable)'}
              </span>
            ) : (
              'Rules enforced in isolated Web Worker'
            )}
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
            className="rounded border border-cyan-500/40 bg-[#070b18] px-2.5 py-1.5 text-xs text-slate-100"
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
              className="rounded border border-cyan-500/40 px-2.5 py-1.5 text-xs font-medium text-cyan-200"
            >
              Load Demo Deck
            </button>
          )}

          <div
            role="group"
            aria-label="Solo Mode"
            className="flex rounded border border-cyan-500/40 bg-[#070b18]"
          >
            <button
              type="button"
              aria-pressed={mode === 'goldfish'}
              onClick={() => {
                setMode('goldfish');
              }}
              className={`px-2.5 py-1.5 text-xs font-medium ${
                mode === 'goldfish' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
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
                mode === 'dummy' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Dummy Opponent
            </button>
          </div>

          <button
            type="button"
            disabled={selectedDeck === null || status === 'loading'}
            onClick={handleStart}
            className="rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {board.started ? 'Restart Duel' : 'Start Solo Duel'}
          </button>

          {board.started && (
            <button
              type="button"
              onClick={resetDuel}
              className="rounded border border-white/20 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10"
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
          className="rounded border border-cyan-400 bg-[#0b1022] p-3 text-sm font-semibold text-cyan-200"
        >
          Duel finished — {board.winner.player === 0 ? 'Player' : 'Opponent'} wins!
        </div>
      )}

      <div className="grid items-stretch gap-2.5 lg:h-[calc(100dvh-118px)] lg:grid-cols-[240px_minmax(0,1fr)] lg:overflow-hidden">
        <CardPreviewSidebar
          card={inspectedCard}
          cardCode={inspectedCardCode}
          log={board.log}
          chain={board.chain}
          cardsById={cardsById}
        />
        <div className="min-h-0">
          <DuelBoardView
            board={board}
            cardsById={cardsById}
            mode={mode}
            onInspectCard={setInspectedCardCode}
            onRespond={respond}
          />
        </div>
      </div>

      <DuelPromptPanel
        prompt={board.activePrompt}
        cardsById={cardsById}
        onRespond={respond}
        onInspectCard={setInspectedCardCode}
      />

      <p className="text-[10px] leading-tight text-[var(--text-muted)]">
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

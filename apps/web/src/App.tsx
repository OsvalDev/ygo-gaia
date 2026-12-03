import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';

import { AppShell } from './components/AppShell.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';

const HomePage = lazy(async () => {
  const mod = await import('./features/home/index.js');
  return { default: mod.HomePage };
});

const CardSearchPage = lazy(async () => {
  const mod = await import('./features/card-search/index.js');
  return { default: mod.CardSearchPage };
});

const DeckEditorPage = lazy(async () => {
  const mod = await import('./features/deck-editor/index.js');
  return { default: mod.DeckEditorPage };
});

const DuelPage = lazy(async () => {
  const mod = await import('./features/duel/index.js');
  return { default: mod.DuelPage };
});

const AuditPage = lazy(async () => {
  const mod = await import('./features/audit/index.js');
  return { default: mod.AuditPage };
});

/** Root application component with error boundary, shell and lazy routing. */
export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppShell>
          <Suspense fallback={<p role="status">Loading…</p>}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/cards" element={<CardSearchPage />} />
              <Route path="/deck" element={<DeckEditorPage />} />
              <Route path="/duel" element={<DuelPage />} />
              <Route path="/audit" element={<AuditPage />} />
            </Routes>
          </Suspense>
        </AppShell>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

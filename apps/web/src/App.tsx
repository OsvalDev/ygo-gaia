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
            </Routes>
          </Suspense>
        </AppShell>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

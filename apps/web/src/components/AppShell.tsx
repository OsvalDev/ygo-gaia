import { type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';

export interface AppShellProps {
  readonly children: ReactNode;
}

/** Accessible application shell with skip link and semantic landmark regions. */
export function AppShell({ children }: AppShellProps) {
  const isDeckEditor = useLocation().pathname === '/deck';

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--accent-text)]"
      >
        Skip to main content
      </a>

      {!isDeckEditor ? (
        <header className="border-b border-[var(--border)] bg-[var(--surface-elevated)]">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link to="/" className="text-lg font-bold tracking-tight">
              YGO Gaia
            </Link>
            <nav aria-label="Primary">
              <ul className="flex items-center gap-4 text-sm">
                <li>
                  <Link to="/" className="hover:underline">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/cards" className="hover:underline">
                    Cards
                  </Link>
                </li>
                <li>
                  <Link to="/deck" className="hover:underline">
                    Deck Editor
                  </Link>
                </li>
                <li>
                  <Link to="/duel" className="hover:underline">
                    Solo Duel
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </header>
      ) : null}

      <main
        id="main-content"
        tabIndex={-1}
        className={
          isDeckEditor ? 'min-w-0 w-full flex-1 p-0' : 'mx-auto w-full max-w-6xl flex-1 px-4 py-8'
        }
      >
        {children}
      </main>

      {!isDeckEditor ? (
        <footer className="border-t border-[var(--border)] bg-[var(--surface-elevated)]">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
            <p>
              Unofficial, non-commercial fan project. Card names, text and artwork belong to their
              respective owners.
            </p>
            <p className="flex items-center gap-4">
              <Link to="/audit" className="underline">
                Catalog Audit
              </Link>
              <a
                href="https://github.com/OsvalDev/ygo-gaia"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Source (AGPL-3.0)
              </a>
            </p>
          </div>
        </footer>
      ) : null}
    </div>
  );
}

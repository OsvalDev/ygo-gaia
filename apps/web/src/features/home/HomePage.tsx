import { Link } from 'react-router';

/** Landing page with accessible navigation to the card catalog. */
export function HomePage() {
  return (
    <section aria-labelledby="home-heading" className="space-y-4">
      <h1 id="home-heading" className="text-3xl font-bold tracking-tight">
        YGO Gaia
      </h1>
      <p className="max-w-2xl text-[var(--text-muted)]">
        A web-first Yu-Gi-Oh! deck builder and solo simulator, running entirely in your browser.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/cards"
          className="inline-block rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-text)]"
        >
          Browse Card Catalog
        </Link>
        <p className="inline-block rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm">
          Milestone M1: Card data &amp; instant search.
        </p>
      </div>
    </section>
  );
}

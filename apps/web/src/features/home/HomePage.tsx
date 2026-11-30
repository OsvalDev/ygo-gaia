/** M0 landing page confirming the accessible SPA shell and routing. */
export function HomePage() {
  return (
    <section aria-labelledby="home-heading" className="space-y-4">
      <h1 id="home-heading" className="text-3xl font-bold tracking-tight">
        YGO Gaia
      </h1>
      <p className="max-w-2xl text-[var(--text-muted)]">
        A web-first Yu-Gi-Oh! deck builder and solo simulator, running entirely in your browser.
      </p>
      <p className="inline-block rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm">
        Milestone M0: Project foundations ready.
      </p>
    </section>
  );
}

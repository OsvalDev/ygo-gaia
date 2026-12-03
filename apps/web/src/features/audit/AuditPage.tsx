import { useVirtualizer } from '@tanstack/react-virtual';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

import { loadCardCatalog, resetLocalCatalogDb } from '../card-search/loader.js';
import { useCardSearchStore } from '../card-search/store.js';

import {
  buildAuditEntries,
  computeCatalogAuditSummary,
  filterAuditEntries,
  type AuditCategory,
  type AuditCategoryCounts,
  type AuditFilterKind,
} from './metrics.js';

const AUDIT_ROW_HEIGHT = 76;

function formatPercent(counts: AuditCategoryCounts): number {
  if (counts.total === 0) {
    return 0;
  }
  return Math.round((counts.withImage / counts.total) * 1000) / 10;
}

function categoryLabel(category: AuditCategory): string {
  switch (category) {
    case 'card':
      return 'Card';
    case 'variant':
      return 'Variant';
    case 'token':
      return 'Token';
  }
}

function categoryBadgeClass(category: AuditCategory): string {
  switch (category) {
    case 'token':
      return 'border-amber-700/30 bg-amber-50 text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/60 dark:text-amber-200';
    case 'variant':
      return 'border-indigo-700/30 bg-indigo-50 text-indigo-900 dark:border-indigo-400/40 dark:bg-indigo-950/60 dark:text-indigo-200';
    case 'card':
      return 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]';
  }
}

function VariantBadge({ label, present }: { readonly label: string; readonly present: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${
        present
          ? 'border-emerald-700/30 bg-emerald-50 text-emerald-900 dark:border-emerald-400/40 dark:bg-emerald-950/60 dark:text-emerald-200'
          : 'border-rose-700/30 bg-rose-50 text-rose-900 dark:border-rose-400/40 dark:bg-rose-950/60 dark:text-rose-200'
      }`}
    >
      <span>{label}:</span>
      <span>{present ? 'OK' : 'Missing'}</span>
    </span>
  );
}

function SummaryCard({
  title,
  counts,
}: {
  readonly title: string;
  readonly counts: AuditCategoryCounts;
}) {
  const pct = formatPercent(counts);
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="text-sm font-bold tabular-nums">{String(pct)}%</span>
      </div>
      <p className="mt-1 text-lg font-bold tabular-nums">
        {counts.withImage.toLocaleString()} / {counts.total.toLocaleString()}
      </p>
      <p className="text-xs text-[var(--text-muted)] tabular-nums">
        {counts.missingImage.toLocaleString()} missing primary art
      </p>
    </div>
  );
}

/** Lazy-loaded Catalog & Image Audit page inspecting 100% of BabelCDB cards, variants, and tokens. */
export function AuditPage() {
  const cards = useCardSearchStore((state) => state.cards);
  const catalogStatus = useCardSearchStore((state) => state.catalogStatus);
  const storageCorrupted = useCardSearchStore((state) => state.storageCorrupted);
  const errorMessage = useCardSearchStore((state) => state.errorMessage);
  const setCatalogLoading = useCardSearchStore((state) => state.setCatalogLoading);
  const setCatalogData = useCardSearchStore((state) => state.setCatalogData);
  const setCatalogError = useCardSearchStore((state) => state.setCatalogError);

  const [activeFilter, setActiveFilter] = useState<AuditFilterKind>('all');
  const [query, setQuery] = useState('');
  const searchInputId = useId();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const runLoad = useCallback(async () => {
    setCatalogLoading();
    await loadCardCatalog({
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
  }, [setCatalogData, setCatalogError, setCatalogLoading]);

  useEffect(() => {
    if (cards.length === 0 && catalogStatus === 'idle') {
      void runLoad();
    }
  }, [cards.length, catalogStatus, runLoad]);

  const entries = useMemo(() => buildAuditEntries(cards), [cards]);
  const summary = useMemo(() => computeCatalogAuditSummary(entries), [entries]);
  const filteredEntries = useMemo(
    () => filterAuditEntries(entries, activeFilter, query),
    [entries, activeFilter, query],
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: filteredEntries.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => AUDIT_ROW_HEIGHT,
    overscan: 6,
    initialRect: { width: 900, height: 640 },
    observeElementRect: (instance, cb) => {
      const el = instance.scrollElement;
      if (el === null) {
        return;
      }
      const emit = () => {
        const rect = el.getBoundingClientRect();
        cb({
          width: rect.width > 0 ? rect.width : 900,
          height: rect.height > 0 ? rect.height : 640,
        });
      };
      emit();
      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      const observer = new ResizeObserver(emit);
      observer.observe(el);
      return () => {
        observer.disconnect();
      };
    },
  });

  const overallPercent = formatPercent(summary.overall);

  const filterButtons: ReadonlyArray<{
    readonly id: AuditFilterKind;
    readonly label: string;
    readonly count: number;
  }> = [
    { id: 'all', label: 'All entries', count: summary.overall.total },
    { id: 'missing-image', label: 'Missing image', count: summary.overall.missingImage },
    { id: 'tokens', label: 'Tokens', count: summary.tokens.total },
    { id: 'variants', label: 'Variants', count: summary.variants.total },
  ];

  const handleResetStorage = useCallback(() => {
    void resetLocalCatalogDb().then(() => runLoad());
  }, [runLoad]);

  return (
    <section aria-labelledby="audit-heading" className="space-y-5">
      <div className="space-y-1">
        <h1 id="audit-heading" className="text-2xl font-bold tracking-tight">
          Catalog &amp; Image Audit
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Inspect image-sync coverage across 100% of BabelCDB entries, including normal cards,
          alternate-art/overframe variants, and tokens.
        </p>
      </div>

      {catalogStatus === 'error' ? (
        <div
          role="alert"
          className="space-y-3 rounded-lg border border-rose-700/40 bg-rose-50 p-4 text-sm text-rose-950 dark:border-rose-400/40 dark:bg-rose-950/60 dark:text-rose-100"
        >
          <p className="font-semibold">
            {storageCorrupted
              ? 'Local catalog cache could not be read.'
              : 'Failed to load card catalog.'}
          </p>
          {errorMessage !== null && <p>{errorMessage}</p>}
          <button
            type="button"
            onClick={handleResetStorage}
            className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[var(--accent-text)]"
          >
            Reload catalog
          </button>
        </div>
      ) : null}

      <div className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium">
            Overall image sync progress ({summary.overall.withImage.toLocaleString()} of{' '}
            {summary.overall.total.toLocaleString()} with small/large artwork)
          </span>
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            {summary.missingCropped.toLocaleString()} without cropped art
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Overall catalog image coverage"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(overallPercent)}
          className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface)]"
        >
          <div
            className="h-full bg-[var(--accent)] transition-all"
            style={{ width: `${String(Math.min(100, Math.max(0, overallPercent)))}%` }}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard title="All Catalog" counts={summary.overall} />
        <SummaryCard title="Normal Cards" counts={summary.cards} />
        <SummaryCard title="Alt-Art Variants" counts={summary.variants} />
        <SummaryCard title="Tokens" counts={summary.tokens} />
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div role="group" aria-label="Audit entry filter" className="flex flex-wrap gap-2">
          {filterButtons.map((btn) => {
            const active = activeFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActiveFilter(btn.id);
                }}
                className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:opacity-90'
                }`}
              >
                {btn.label} ({btn.count.toLocaleString()})
              </button>
            );
          })}
        </div>

        <div className="w-full sm:w-72">
          <label
            htmlFor={searchInputId}
            className="block text-xs font-medium text-[var(--text-muted)]"
          >
            Filter by name or passcode
          </label>
          <input
            id={searchInputId}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
            placeholder="e.g. Sheep Token or 73915052"
            className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
          />
        </div>
      </div>

      <p role="status" className="text-sm text-[var(--text-muted)]">
        {catalogStatus === 'loading' && entries.length === 0
          ? 'Loading catalog audit…'
          : `Showing ${filteredEntries.length.toLocaleString()} of ${entries.length.toLocaleString()} entries`}
      </p>

      {filteredEntries.length === 0 && catalogStatus !== 'loading' ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-6 text-center text-sm text-[var(--text-muted)]">
          No catalog entries match the current audit filter.
        </div>
      ) : (
        <div
          ref={scrollRef}
          role="region"
          aria-label="Catalog audit results"
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable region requires keyboard focusability (WCAG 2.1.1 / axe scrollable-region-focusable)
          tabIndex={0}
          className="h-[560px] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] focus:outline-2 focus:outline-[var(--accent)]"
        >
          <ul
            aria-label="Catalog audit entries"
            className="relative m-0 w-full list-none p-0"
            style={{ height: `${String(virtualizer.getTotalSize())}px` }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const entry = filteredEntries[virtualRow.index];
              if (entry === undefined) {
                return null;
              }
              return (
                <li
                  key={entry.card.id}
                  data-index={virtualRow.index}
                  className="absolute top-0 left-0 flex w-full flex-col justify-center gap-1.5 border-b border-[var(--border)] px-4 py-2 sm:flex-row sm:items-center sm:justify-between"
                  style={{
                    height: `${String(virtualRow.size)}px`,
                    transform: `translateY(${String(virtualRow.start)}px)`,
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        #{String(entry.card.id)}
                      </span>
                      {entry.card.alias !== null ? (
                        <span className="font-mono text-xs text-[var(--text-muted)]">
                          alias #{String(entry.card.alias)}
                        </span>
                      ) : null}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-xs font-medium ${categoryBadgeClass(entry.category)}`}
                      >
                        {categoryLabel(entry.category)}
                      </span>
                    </div>
                    <p className="truncate text-sm font-medium">{entry.card.name}</p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <VariantBadge label="small" present={entry.hasSmall} />
                    <VariantBadge label="large" present={entry.hasLarge} />
                    <VariantBadge label="cropped" present={entry.hasCropped} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

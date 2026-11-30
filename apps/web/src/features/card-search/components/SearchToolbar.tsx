import type { CardSortField, SortDirection } from '../filters.js';
import { useCardSearchStore } from '../store.js';

/** Top search input, sort selector, and grid/list view mode toggle. */
export function SearchToolbar() {
  const filters = useCardSearchStore((state) => state.filters);
  const updateFilter = useCardSearchStore((state) => state.updateFilter);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label
          htmlFor="card-search-input"
          className="block text-xs font-medium text-[var(--text-muted)]"
        >
          Search cards
        </label>
        <input
          id="card-search-input"
          type="search"
          value={filters.query}
          onChange={(event) => {
            updateFilter('query', event.target.value);
          }}
          placeholder="Search by name or effect text…"
          className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
        />
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div>
          <label
            htmlFor="card-sort-field"
            className="block text-xs font-medium text-[var(--text-muted)]"
          >
            Sort by
          </label>
          <select
            id="card-sort-field"
            value={filters.sortBy}
            onChange={(event) => {
              updateFilter('sortBy', event.target.value as CardSortField);
            }}
            className="mt-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-sm"
          >
            <option value="relevance">Relevance</option>
            <option value="name">Name</option>
            <option value="atk">ATK</option>
            <option value="def">DEF</option>
            <option value="level">Level / Rank</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="card-sort-dir"
            className="block text-xs font-medium text-[var(--text-muted)]"
          >
            Order
          </label>
          <select
            id="card-sort-dir"
            value={filters.sortDir}
            onChange={(event) => {
              updateFilter('sortDir', event.target.value as SortDirection);
            }}
            className="mt-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-sm"
          >
            <option value="asc">Asc</option>
            <option value="desc">Desc</option>
          </select>
        </div>

        <div
          className="flex rounded-md border border-[var(--border)] p-0.5"
          role="group"
          aria-label="View mode"
        >
          <button
            type="button"
            aria-pressed={filters.viewMode === 'grid'}
            onClick={() => {
              updateFilter('viewMode', 'grid');
            }}
            className={`rounded px-2.5 py-1.5 text-xs font-medium ${
              filters.viewMode === 'grid'
                ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                : 'hover:bg-[var(--surface-elevated)]'
            }`}
          >
            Grid
          </button>
          <button
            type="button"
            aria-pressed={filters.viewMode === 'list'}
            onClick={() => {
              updateFilter('viewMode', 'list');
            }}
            className={`rounded px-2.5 py-1.5 text-xs font-medium ${
              filters.viewMode === 'list'
                ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                : 'hover:bg-[var(--surface-elevated)]'
            }`}
          >
            List
          </button>
        </div>
      </div>
    </div>
  );
}

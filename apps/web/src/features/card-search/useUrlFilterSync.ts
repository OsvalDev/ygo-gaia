import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';

import { parseFilterParams, serializeFilterParams } from './filters.js';
import { useCardSearchStore } from './store.js';

/**
 * Synchronizes URL query parameters bidirectionally with the Zustand filter store.
 */
export function useUrlFilterSync(): void {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useCardSearchStore((state) => state.filters);
  const setFilters = useCardSearchStore((state) => state.setFilters);
  const lastSerializedRef = useRef<string | null>(null);

  const rawSearch = searchParams.toString();

  useEffect(() => {
    if (lastSerializedRef.current === rawSearch) {
      return;
    }
    lastSerializedRef.current = rawSearch;
    setFilters(parseFilterParams(new URLSearchParams(rawSearch)));
  }, [rawSearch, setFilters]);

  useEffect(() => {
    const serialized = serializeFilterParams(filters).toString();
    if (lastSerializedRef.current === serialized) {
      return;
    }
    lastSerializedRef.current = serialized;
    setSearchParams(serializeFilterParams(filters), { replace: true });
  }, [filters, setSearchParams]);
}

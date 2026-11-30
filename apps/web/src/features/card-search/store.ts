import type { Card, CardManifest } from '@ygo-gaia/deck-core';
import { create } from 'zustand';

import { DEFAULT_FILTER_STATE, type CardFilterState } from './filters.js';

export type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CardSearchStoreState {
  cards: Card[];
  manifest: CardManifest | null;
  catalogStatus: CatalogStatus;
  isRefreshing: boolean;
  staleNotice: string | null;
  storageCorrupted: boolean;
  errorMessage: string | null;
  filters: CardFilterState;
  searchMatchIds: number[] | null;
  searchDurationMs: number;
  setCatalogLoading: () => void;
  setCatalogData: (params: {
    cards: Card[];
    manifest: CardManifest;
    isRefreshing: boolean;
    staleError?: string;
  }) => void;
  setCatalogError: (params: { storageCorrupted: boolean; message: string }) => void;
  setFilters: (filters: CardFilterState) => void;
  updateFilter: <K extends keyof CardFilterState>(key: K, value: CardFilterState[K]) => void;
  resetFilters: () => void;
  selectCard: (cardId: number | null) => void;
  setSearchResults: (ids: number[] | null, durationMs: number) => void;
}

export const useCardSearchStore = create<CardSearchStoreState>((set) => ({
  cards: [],
  manifest: null,
  catalogStatus: 'idle',
  isRefreshing: false,
  staleNotice: null,
  storageCorrupted: false,
  errorMessage: null,
  filters: DEFAULT_FILTER_STATE,
  searchMatchIds: null,
  searchDurationMs: 0,

  setCatalogLoading: () => {
    set({
      catalogStatus: 'loading',
      errorMessage: null,
      storageCorrupted: false,
    });
  },

  setCatalogData: ({ cards, manifest, isRefreshing, staleError }) => {
    set({
      cards,
      manifest,
      catalogStatus: 'ready',
      isRefreshing,
      staleNotice: staleError ?? null,
      storageCorrupted: false,
      errorMessage: null,
    });
  },

  setCatalogError: ({ storageCorrupted, message }) => {
    set({
      catalogStatus: 'error',
      isRefreshing: false,
      storageCorrupted,
      errorMessage: message,
    });
  },

  setFilters: (filters) => {
    set({ filters });
  },

  updateFilter: (key, value) => {
    set((state) => {
      const nextFilters: CardFilterState = {
        ...state.filters,
        [key]: value,
      };
      if (key === 'query' && typeof value === 'string') {
        if (value.trim().length > 0 && state.filters.query.trim().length === 0) {
          nextFilters.sortBy = 'relevance';
        } else if (value.trim().length === 0 && state.filters.sortBy === 'relevance') {
          nextFilters.sortBy = DEFAULT_FILTER_STATE.sortBy;
        }
      }
      return { filters: nextFilters };
    });
  },

  resetFilters: () => {
    set((state) => ({
      filters: {
        ...DEFAULT_FILTER_STATE,
        viewMode: state.filters.viewMode,
        format: state.filters.format,
      },
      searchMatchIds: null,
    }));
  },

  selectCard: (cardId) => {
    set((state) => ({
      filters: {
        ...state.filters,
        selectedCardId: cardId,
      },
    }));
  },

  setSearchResults: (ids, durationMs) => {
    set({
      searchMatchIds: ids,
      searchDurationMs: durationMs,
    });
  },
}));

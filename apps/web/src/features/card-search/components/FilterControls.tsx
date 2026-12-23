import type { BanlistStatus, FormatLegality, FrameType } from '@ygo-gaia/deck-core';

import { hasActiveFilters } from '../filters.js';
import { useCardSearchStore } from '../store.js';

const FRAME_OPTIONS: ReadonlyArray<{ value: FrameType; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'effect', label: 'Effect' },
  { value: 'ritual', label: 'Ritual' },
  { value: 'fusion', label: 'Fusion' },
  { value: 'synchro', label: 'Synchro' },
  { value: 'xyz', label: 'Xyz' },
  { value: 'link', label: 'Link' },
  { value: 'spell', label: 'Spell' },
  { value: 'trap', label: 'Trap' },
  { value: 'token', label: 'Token' },
  { value: 'pendulum-normal', label: 'Pendulum Normal' },
  { value: 'pendulum-effect', label: 'Pendulum Effect' },
  { value: 'pendulum-ritual', label: 'Pendulum Ritual' },
  { value: 'pendulum-fusion', label: 'Pendulum Fusion' },
  { value: 'pendulum-synchro', label: 'Pendulum Synchro' },
  { value: 'pendulum-xyz', label: 'Pendulum Xyz' },
];

const ATTRIBUTE_OPTIONS = ['EARTH', 'WATER', 'FIRE', 'WIND', 'LIGHT', 'DARK', 'DIVINE'] as const;

const RACE_OPTIONS = [
  'Warrior',
  'Spellcaster',
  'Fairy',
  'Fiend',
  'Zombie',
  'Machine',
  'Aqua',
  'Pyro',
  'Rock',
  'Winged Beast',
  'Plant',
  'Insect',
  'Thunder',
  'Dragon',
  'Beast',
  'Beast-Warrior',
  'Dinosaur',
  'Fish',
  'Sea Serpent',
  'Reptile',
  'Psychic',
  'Divine-Beast',
  'Wyrm',
  'Cyberse',
  'Illusion',
] as const;

const BANLIST_OPTIONS: ReadonlyArray<{ value: BanlistStatus; label: string }> = [
  { value: 'forbidden', label: 'Forbidden' },
  { value: 'limited', label: 'Limited' },
  { value: 'semi-limited', label: 'Semi-Limited' },
  { value: 'unlimited', label: 'Unlimited' },
];

const LEGALITY_OPTIONS: ReadonlyArray<{ value: FormatLegality; label: string }> = [
  { value: 'tcg-ocg', label: 'TCG + OCG' },
  { value: 'tcg', label: 'TCG only' },
  { value: 'ocg', label: 'OCG only' },
  { value: 'prerelease', label: 'Prerelease' },
];

function toggleValue<T>(list: ReadonlyArray<T>, item: T): T[] {
  return list.includes(item) ? list.filter((existing) => existing !== item) : [...list, item];
}

function parseNullableNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

export interface FilterControlsProps {
  availableArchetypes: ReadonlyArray<string>;
  showFormat?: boolean;
}

/** Accessible multi-criteria card filter controls shared by desktop sidebar and mobile sheet. */
export function FilterControls({ availableArchetypes, showFormat = true }: FilterControlsProps) {
  const filters = useCardSearchStore((state) => state.filters);
  const updateFilter = useCardSearchStore((state) => state.updateFilter);
  const resetFilters = useCardSearchStore((state) => state.resetFilters);

  const active = hasActiveFilters(filters);

  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Filters</h2>
        <button
          type="button"
          disabled={!active}
          onClick={resetFilters}
          className="rounded border border-[var(--border)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--surface-elevated)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Clear filters
        </button>
      </div>

      {showFormat ? (
        <fieldset className="space-y-2">
          <legend className="font-medium">Format</legend>
          <div className="flex gap-4">
            {(['tcg', 'ocg'] as const).map((fmt) => (
              <label key={fmt} className="flex min-h-7 items-center gap-2">
                <input
                  type="radio"
                  name="banlist-format"
                  value={fmt}
                  checked={filters.format === fmt}
                  onChange={() => {
                    updateFilter('format', fmt);
                  }}
                  className="h-4 w-4 shrink-0"
                />
                <span className="uppercase">{fmt}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <fieldset className="space-y-2">
        <legend className="font-medium">Card frame</legend>
        <div className="grid grid-cols-2 gap-2">
          {FRAME_OPTIONS.map((option) => (
            <label key={option.value} className="flex min-h-7 items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={filters.frames.includes(option.value)}
                onChange={() => {
                  updateFilter('frames', toggleValue(filters.frames, option.value));
                }}
                className="h-4 w-4 shrink-0"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="font-medium">Attribute</legend>
        <div className="grid grid-cols-2 gap-2">
          {ATTRIBUTE_OPTIONS.map((attr) => (
            <label key={attr} className="flex min-h-7 items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={filters.attributes.includes(attr)}
                onChange={() => {
                  updateFilter('attributes', toggleValue(filters.attributes, attr));
                }}
                className="h-4 w-4 shrink-0"
              />
              <span>{attr}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor="filter-race" className="block font-medium">
          Monster type / race
        </label>
        <select
          id="filter-race"
          value={filters.races[0] ?? ''}
          onChange={(event) => {
            const val = event.target.value;
            updateFilter('races', val.length > 0 ? [val] : []);
          }}
          className="w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5"
        >
          <option value="">Any</option>
          {RACE_OPTIONS.map((race) => (
            <option key={race} value={race}>
              {race}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="filter-level" className="block font-medium">
            Level / Rank / Link
          </label>
          <input
            id="filter-level"
            type="number"
            min={0}
            max={13}
            value={filters.levels[0] ?? ''}
            onChange={(event) => {
              const parsed = parseNullableNumber(event.target.value);
              updateFilter('levels', parsed !== null ? [parsed] : []);
            }}
            placeholder="Any"
            className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5"
          />
        </div>

        <div>
          <label htmlFor="filter-scale" className="block font-medium">
            Pendulum scale
          </label>
          <input
            id="filter-scale"
            type="number"
            min={0}
            max={13}
            value={filters.pendulumScales[0] ?? ''}
            onChange={(event) => {
              const parsed = parseNullableNumber(event.target.value);
              updateFilter('pendulumScales', parsed !== null ? [parsed] : []);
            }}
            placeholder="Any"
            className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5"
          />
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="font-medium">ATK range</legend>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-atk-min" className="block text-xs text-[var(--text-muted)]">
              Min ATK
            </label>
            <input
              id="filter-atk-min"
              type="number"
              min={0}
              step={100}
              value={filters.atkMin ?? ''}
              onChange={(event) => {
                updateFilter('atkMin', parseNullableNumber(event.target.value));
              }}
              className="mt-0.5 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
            />
          </div>
          <div>
            <label htmlFor="filter-atk-max" className="block text-xs text-[var(--text-muted)]">
              Max ATK
            </label>
            <input
              id="filter-atk-max"
              type="number"
              min={0}
              step={100}
              value={filters.atkMax ?? ''}
              onChange={(event) => {
                updateFilter('atkMax', parseNullableNumber(event.target.value));
              }}
              className="mt-0.5 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
            />
          </div>
        </div>
        <label className="flex min-h-7 items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={filters.includeUnknownAtk}
            onChange={(event) => {
              updateFilter('includeUnknownAtk', event.target.checked);
            }}
            className="h-4 w-4 shrink-0"
          />
          <span>Include ? ATK</span>
        </label>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="font-medium">DEF range</legend>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-def-min" className="block text-xs text-[var(--text-muted)]">
              Min DEF
            </label>
            <input
              id="filter-def-min"
              type="number"
              min={0}
              step={100}
              value={filters.defMin ?? ''}
              onChange={(event) => {
                updateFilter('defMin', parseNullableNumber(event.target.value));
              }}
              className="mt-0.5 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
            />
          </div>
          <div>
            <label htmlFor="filter-def-max" className="block text-xs text-[var(--text-muted)]">
              Max DEF
            </label>
            <input
              id="filter-def-max"
              type="number"
              min={0}
              step={100}
              value={filters.defMax ?? ''}
              onChange={(event) => {
                updateFilter('defMax', parseNullableNumber(event.target.value));
              }}
              className="mt-0.5 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
            />
          </div>
        </div>
        <label className="flex min-h-7 items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={filters.includeUnknownDef}
            onChange={(event) => {
              updateFilter('includeUnknownDef', event.target.checked);
            }}
            className="h-4 w-4 shrink-0"
          />
          <span>Include ? DEF</span>
        </label>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor="filter-archetype" className="block font-medium">
          Archetype
        </label>
        <select
          id="filter-archetype"
          value={filters.archetypes[0] ?? ''}
          onChange={(event) => {
            const val = event.target.value;
            updateFilter('archetypes', val.length > 0 ? [val] : []);
          }}
          className="w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5"
        >
          <option value="">Any</option>
          {availableArchetypes.map((arch) => (
            <option key={arch} value={arch}>
              {arch}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="space-y-2">
        <legend className="font-medium">Banlist status</legend>
        <div className="grid grid-cols-2 gap-2">
          {BANLIST_OPTIONS.map((option) => (
            <label key={option.value} className="flex min-h-7 items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={filters.banlistStatuses.includes(option.value)}
                onChange={() => {
                  updateFilter(
                    'banlistStatuses',
                    toggleValue(filters.banlistStatuses, option.value),
                  );
                }}
                className="h-4 w-4 shrink-0"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="font-medium">Format legality</legend>
        <div className="grid grid-cols-2 gap-2">
          {LEGALITY_OPTIONS.map((option) => (
            <label key={option.value} className="flex min-h-7 items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={filters.legalities.includes(option.value)}
                onChange={() => {
                  updateFilter('legalities', toggleValue(filters.legalities, option.value));
                }}
                className="h-4 w-4 shrink-0"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

import * as Dialog from '@radix-ui/react-dialog';
import type { SandboxState, TokenSpec, ZoneRef } from '@ygo-gaia/deck-core';
import { useState } from 'react';

export interface TokenDialogProps {
  open: boolean;
  state: SandboxState;
  onOpenChange: (open: boolean) => void;
  onSpawnToken: (target: ZoneRef, spec: TokenSpec) => void;
}

const PRESETS: ReadonlyArray<TokenSpec> = [
  { name: 'Sheep Token', atk: 0, def: 0, level: 1, attribute: 'EARTH', monsterType: 'Beast' },
  { name: 'Swordsoul Token', atk: 0, def: 0, level: 4, attribute: 'WATER', monsterType: 'Wyrm' },
  {
    name: 'Primal Being Token',
    atk: 3000,
    def: 3000,
    level: 11,
    attribute: 'LIGHT',
    monsterType: 'Rock',
  },
];

/** Radix Dialog for creating preset or custom Tokens in an open Monster Zone. */
export function TokenDialog({ open, state, onOpenChange, onSpawnToken }: TokenDialogProps) {
  const openZones: Array<{ label: string; ref: ZoneRef; value: string }> = [];
  state.mmz.forEach((slot, idx) => {
    if (slot === null) {
      openZones.push({
        label: `MMZ ${String(idx + 1)}`,
        ref: { zone: 'mmz', index: idx as 0 | 1 | 2 | 3 | 4 },
        value: `mmz:${String(idx)}`,
      });
    }
  });
  state.emz.forEach((slot, idx) => {
    if (slot === null) {
      openZones.push({
        label: `EMZ ${String(idx + 1)}`,
        ref: { zone: 'emz', index: idx as 0 | 1 },
        value: `emz:${String(idx)}`,
      });
    }
  });

  const [name, setName] = useState('Token');
  const [atk, setAtk] = useState('0');
  const [def, setDef] = useState('0');
  const [level, setLevel] = useState('1');
  const [zoneValue, setZoneValue] = useState(openZones[0]?.value ?? '');

  const effectiveZone = openZones.find((z) => z.value === zoneValue) ?? openZones[0] ?? null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Dialog.Title className="text-lg font-bold">Create Token</Dialog.Title>
              <Dialog.Description className="text-xs text-[var(--text-muted)]">
                Choose a preset or custom stats and place the token into an open Monster Zone.
              </Dialog.Description>
            </div>
            <Dialog.Close className="rounded border border-[var(--border)] px-2 py-1 text-xs">
              Close
            </Dialog.Close>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setName(preset.name);
                  setAtk(String(preset.atk));
                  setDef(String(preset.def));
                  setLevel(String(preset.level));
                }}
                className="rounded border border-[var(--border)] px-2 py-1 text-xs hover:bg-[var(--surface-elevated)]"
              >
                {preset.name}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (effectiveZone === null) {
                return;
              }
              onSpawnToken(effectiveZone.ref, {
                name: name.trim() || 'Token',
                atk: Math.max(0, Number(atk) || 0),
                def: Math.max(0, Number(def) || 0),
                level: Math.max(1, Number(level) || 1),
              });
              onOpenChange(false);
            }}
            className="mt-4 space-y-3 text-xs"
          >
            <div>
              <label htmlFor="sb-token-name" className="mb-1 block font-medium">
                Token Name
              </label>
              <input
                id="sb-token-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                }}
                className="w-full rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="sb-token-atk" className="mb-1 block font-medium">
                  ATK
                </label>
                <input
                  id="sb-token-atk"
                  type="number"
                  value={atk}
                  onChange={(e) => {
                    setAtk(e.target.value);
                  }}
                  className="w-full rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-1.5"
                />
              </div>
              <div>
                <label htmlFor="sb-token-def" className="mb-1 block font-medium">
                  DEF
                </label>
                <input
                  id="sb-token-def"
                  type="number"
                  value={def}
                  onChange={(e) => {
                    setDef(e.target.value);
                  }}
                  className="w-full rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-1.5"
                />
              </div>
              <div>
                <label htmlFor="sb-token-lv" className="mb-1 block font-medium">
                  Level
                </label>
                <input
                  id="sb-token-lv"
                  type="number"
                  min={1}
                  max={12}
                  value={level}
                  onChange={(e) => {
                    setLevel(e.target.value);
                  }}
                  className="w-full rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-1.5"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sb-token-zone" className="mb-1 block font-medium">
                Target Monster Zone
              </label>
              {openZones.length === 0 ? (
                <p className="text-amber-600 dark:text-amber-400">
                  No open Monster Zones available.
                </p>
              ) : (
                <select
                  id="sb-token-zone"
                  value={effectiveZone?.value ?? ''}
                  onChange={(e) => {
                    setZoneValue(e.target.value);
                  }}
                  className="w-full rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-1.5"
                >
                  {openZones.map((z) => (
                    <option key={z.value} value={z.value}>
                      {z.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="submit"
                disabled={effectiveZone === null}
                className="rounded-md bg-[var(--accent)] px-3 py-1.5 font-medium text-[var(--accent-text)] disabled:opacity-50"
              >
                Spawn Token
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

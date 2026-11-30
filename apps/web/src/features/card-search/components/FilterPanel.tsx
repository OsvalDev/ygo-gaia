import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';

import { FilterControls } from './FilterControls.js';

export interface FilterPanelProps {
  availableArchetypes: ReadonlyArray<string>;
}

/** Desktop persistent filter sidebar and mobile Radix UI bottom sheet. */
export function FilterPanel({ availableArchetypes }: FilterPanelProps) {
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <>
      <aside
        aria-label="Card filters"
        className="hidden w-72 shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-4 lg:block"
      >
        <FilterControls availableArchetypes={availableArchetypes} />
      </aside>

      <div className="lg:hidden">
        <Dialog.Root open={sheetOpen} onOpenChange={setSheetOpen}>
          <Dialog.Trigger asChild>
            <button
              type="button"
              className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm font-medium hover:border-[var(--accent)]"
            >
              Filters
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
            <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-2xl border-t border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <Dialog.Title className="text-base font-semibold">Filter cards</Dialog.Title>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Close filters"
                    className="rounded border border-[var(--border)] px-2.5 py-1 text-xs font-medium"
                  >
                    Done
                  </button>
                </Dialog.Close>
              </div>
              <Dialog.Description className="sr-only">
                Filter the card catalog by type, attribute, stats, banlist, and archetype.
              </Dialog.Description>
              <FilterControls availableArchetypes={availableArchetypes} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </>
  );
}

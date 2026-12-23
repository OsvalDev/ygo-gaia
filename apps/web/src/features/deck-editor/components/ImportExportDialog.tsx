import * as Dialog from '@radix-ui/react-dialog';
import {
  analyzeImportedPasscodes,
  encodeShareFragment,
  getFormatRules,
  MAX_DECK_INPUT_BYTES,
  parseYdk,
  parseYdke,
  serializeYdk,
  serializeYdke,
  validateDeck,
  type Card,
  type Deck,
  type DeckLists,
  type ImportReport,
  type UpcomingBanlists,
} from '@ygo-gaia/deck-core';
import { useMemo, useState, type ChangeEvent } from 'react';

import { formatCodecError, formatValidationMessage } from '../../../lib/messages.js';

export interface ImportExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeDeck: Deck | null;
  cardIndex: ReadonlyMap<number, Card>;
  upcomingBanlists?: UpcomingBanlists;
  initialRawText?: string;
  initialDeckName?: string;
  onApplyImport: (lists: DeckLists, mode: 'new' | 'replace', name?: string) => Promise<void>;
  onAnnounce: (message: string) => void;
}

/** Accessible Radix dialog for `.ydk` / `ydke://` import preview, export, and share links. */
export function ImportExportDialog({
  open,
  onOpenChange,
  activeDeck,
  cardIndex,
  upcomingBanlists,
  initialRawText = '',
  initialDeckName = '',
  onApplyImport,
  onAnnounce,
}: ImportExportDialogProps) {
  const [rawInput, setRawInput] = useState(initialRawText);
  const [importName, setImportName] = useState(initialDeckName);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [clipboardFeedback, setClipboardFeedback] = useState<string | null>(null);

  const parsedPreview = useMemo<{
    report: ImportReport | null;
    errorText: string | null;
  }>(() => {
    if (sizeError !== null) {
      return { report: null, errorText: sizeError };
    }
    const trimmed = rawInput.trim();
    if (trimmed.length === 0) {
      return { report: null, errorText: null };
    }

    const res = trimmed.startsWith('ydke://') ? parseYdke(trimmed) : parseYdk(trimmed);
    if (!res.ok) {
      return { report: null, errorText: formatCodecError(res.error) };
    }
    return {
      report: analyzeImportedPasscodes(res.value, cardIndex),
      errorText: null,
    };
  }, [cardIndex, rawInput, sizeError]);

  const previewValidation = useMemo(() => {
    if (parsedPreview.report === null) {
      return null;
    }
    const format = activeDeck?.format ?? 'tcg';
    return validateDeck(
      parsedPreview.report.lists,
      cardIndex,
      getFormatRules(format, upcomingBanlists),
    );
  }, [activeDeck?.format, cardIndex, parsedPreview.report, upcomingBanlists]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    if (file.size > MAX_DECK_INPUT_BYTES) {
      setSizeError('Selected file exceeds the 256 KB maximum size limit.');
      return;
    }
    setSizeError(null);
    const text = await file.text();
    setRawInput(text);
    if (importName.trim().length === 0) {
      setImportName(file.name.replace(/\.ydk$/iu, ''));
    }
  };

  const handleDownloadYdk = () => {
    if (activeDeck === null) {
      return;
    }
    const content = serializeYdk(activeDeck);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeDeck.name.replace(/[^\w.-]+/gu, '_')}.ydk`;
    link.click();
    URL.revokeObjectURL(url);
    onAnnounce(`Downloaded ${activeDeck.name}.ydk.`);
  };

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setClipboardFeedback(`${label} copied to clipboard.`);
      onAnnounce(`${label} copied to clipboard.`);
    } catch {
      setClipboardFeedback(`Clipboard unavailable. Copy manually: ${value}`);
    }
  };

  const shareUrl =
    activeDeck !== null && typeof window !== 'undefined'
      ? `${window.location.origin}/deck${encodeShareFragment(activeDeck)}`
      : '';

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content className="deck-editor-dialog fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[min(94vw,42rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-bold">Import &amp; Export Deck</Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-[var(--text-muted)]">
                Import `.ydk` files or `ydke://` links, or export/share your active deck.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
              >
                Close
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-5 space-y-6">
            {activeDeck !== null ? (
              <section
                aria-label="Export active deck"
                className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
              >
                <h3 className="text-sm font-semibold">Export &amp; Share ({activeDeck.name})</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadYdk}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
                  >
                    Download .ydk
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopy(serializeYdke(activeDeck), 'ydke:// link');
                    }}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
                  >
                    Copy ydke://
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopy(shareUrl, 'Share link');
                    }}
                    className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
                  >
                    Copy link
                  </button>
                </div>
                {clipboardFeedback !== null ? (
                  <p role="status" className="break-all text-xs text-[var(--text-muted)]">
                    {clipboardFeedback}
                  </p>
                ) : null}
              </section>
            ) : null}

            <section aria-label="Import deck" className="space-y-3">
              <h3 className="text-sm font-semibold">Import (.ydk or ydke://)</h3>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="import-ydk-file" className="block text-xs font-medium">
                    Choose .ydk file
                  </label>
                  <input
                    id="import-ydk-file"
                    type="file"
                    accept=".ydk,text/plain"
                    onChange={(event) => {
                      void handleFileChange(event);
                    }}
                    className="import-deck-file mt-1 block w-full text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="import-deck-name" className="block text-xs font-medium">
                    New deck name
                  </label>
                  <input
                    id="import-deck-name"
                    type="text"
                    value={importName}
                    onChange={(event) => {
                      setImportName(event.target.value);
                    }}
                    placeholder="Imported Deck"
                    className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="import-raw-text" className="block text-xs font-medium">
                  Paste .ydk content or ydke:// URL
                </label>
                <textarea
                  id="import-raw-text"
                  rows={5}
                  value={rawInput}
                  onChange={(event) => {
                    setSizeError(null);
                    setRawInput(event.target.value);
                  }}
                  placeholder="#main&#10;89631139&#10;#extra&#10;!side"
                  className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] p-2.5 font-mono text-xs"
                />
              </div>

              {parsedPreview.errorText !== null ? (
                <p
                  role="alert"
                  className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
                >
                  {parsedPreview.errorText}
                </p>
              ) : null}

              {parsedPreview.report !== null ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs"
                >
                  <p className="font-semibold">
                    Import preview: Main {String(parsedPreview.report.lists.main.length)} · Extra{' '}
                    {String(parsedPreview.report.lists.extra.length)} · Side{' '}
                    {String(parsedPreview.report.lists.side.length)}
                  </p>
                  {parsedPreview.report.unknownPasscodes.length > 0 ? (
                    <p className="text-amber-700 dark:text-amber-300">
                      Unknown passcodes ({String(parsedPreview.report.unknownPasscodes.length)}):{' '}
                      {parsedPreview.report.unknownPasscodes.join(', ')}
                    </p>
                  ) : null}
                  {previewValidation !== null && previewValidation.issues.length > 0 ? (
                    <ul className="max-h-24 space-y-0.5 overflow-y-auto text-[11px] text-[var(--text-muted)]">
                      {previewValidation.issues.slice(0, 6).map((issue, i) => (
                        <li key={`${issue.code}-${String(i)}`}>
                          • {formatValidationMessage(issue)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-emerald-700 dark:text-emerald-300">
                      Deck passes validation.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const report = parsedPreview.report;
                        if (report === null) return;
                        void onApplyImport(report.lists, 'new', importName);
                        onOpenChange(false);
                      }}
                      className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
                    >
                      Import as new deck
                    </button>
                    {activeDeck !== null ? (
                      <button
                        type="button"
                        onClick={() => {
                          const report = parsedPreview.report;
                          if (report === null) return;
                          void onApplyImport(report.lists, 'replace');
                          onOpenChange(false);
                        }}
                        className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
                      >
                        Replace active deck
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

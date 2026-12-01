import type { SandboxRecord, SandboxReplay, SandboxSnapshot } from '@ygo-gaia/deck-core';
import { useState } from 'react';

import { exportSandboxRecordJson } from '../storage.js';

export interface SnapshotReplayBarProps {
  records: ReadonlyArray<SandboxRecord>;
  activeReplay: SandboxReplay | null;
  replayIndex: number;
  isReplayPlaying: boolean;
  importError: string | null;
  onSaveSnapshot: (name: string) => void;
  onSaveReplay: (name: string) => void;
  onLoadSnapshot: (snapshot: SandboxSnapshot) => void;
  onStartReplay: (replay: SandboxReplay) => void;
  onStepReplay: (delta: number) => void;
  onToggleReplayPlay: () => void;
  onExitReplay: () => void;
  onDeleteRecord: (id: string) => void;
  onImportJson: (raw: string) => void;
}

/** Snapshot & replay manager with IndexedDB persistence, step/play controls, and JSON import/export. */
export function SnapshotReplayBar({
  records,
  activeReplay,
  replayIndex,
  isReplayPlaying,
  importError,
  onSaveSnapshot,
  onSaveReplay,
  onLoadSnapshot,
  onStartReplay,
  onStepReplay,
  onToggleReplayPlay,
  onExitReplay,
  onDeleteRecord,
  onImportJson,
}: SnapshotReplayBarProps) {
  const [nameInput, setNameInput] = useState('');
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);

  const handleDownload = (record: SandboxRecord) => {
    const blob = new Blob([exportSandboxRecordJson(record)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${record.name.toLowerCase().replace(/[^a-z0-9]+/gu, '-') || record.kind}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Snapshots and replays"
      className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs"
    >
      {activeReplay !== null ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--accent)] bg-[var(--accent)]/10 p-2">
          <span className="font-semibold">
            Replay: {activeReplay.name} — Step {String(replayIndex)} /{' '}
            {String(activeReplay.actions.length)}
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                onStepReplay(-1);
              }}
              disabled={replayIndex <= 0}
              className="rounded border border-[var(--border)] px-2 py-1 disabled:opacity-50"
            >
              Step Back
            </button>
            <button
              type="button"
              onClick={onToggleReplayPlay}
              className="rounded bg-[var(--accent)] px-2.5 py-1 font-medium text-[var(--accent-text)]"
            >
              {isReplayPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                onStepReplay(1);
              }}
              disabled={replayIndex >= activeReplay.actions.length}
              className="rounded border border-[var(--border)] px-2 py-1 disabled:opacity-50"
            >
              Step Forward
            </button>
            <button
              type="button"
              onClick={onExitReplay}
              className="rounded border border-[var(--border)] px-2 py-1"
            >
              Exit Replay
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            aria-label="Snapshot or replay name"
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value);
            }}
            placeholder="Snapshot / replay name…"
            className="w-44 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
          />
          <button
            type="button"
            disabled={activeReplay !== null}
            onClick={() => {
              onSaveSnapshot(nameInput);
              setNameInput('');
            }}
            className="rounded border border-[var(--border)] px-2.5 py-1 font-medium hover:bg-[var(--surface)] disabled:opacity-50"
          >
            Save Snapshot
          </button>
          <button
            type="button"
            disabled={activeReplay !== null}
            onClick={() => {
              onSaveReplay(nameInput);
              setNameInput('');
            }}
            className="rounded border border-[var(--border)] px-2.5 py-1 font-medium hover:bg-[var(--surface)] disabled:opacity-50"
          >
            Save Replay
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowImport((prev) => !prev);
          }}
          className="rounded border border-[var(--border)] px-2.5 py-1 font-medium hover:bg-[var(--surface)]"
        >
          {showImport ? 'Hide JSON Import' : 'Import JSON'}
        </button>
      </div>

      {showImport ? (
        <div className="space-y-2 rounded border border-[var(--border)] bg-[var(--surface)] p-2">
          <textarea
            aria-label="Sandbox JSON import"
            rows={3}
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
            }}
            placeholder="Paste exported snapshot or replay JSON…"
            className="w-full rounded border border-[var(--border)] bg-[var(--surface-elevated)] p-2 font-mono text-[11px]"
          />
          {importError !== null ? (
            <p role="alert" className="text-red-600 dark:text-red-400">
              {importError}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => {
              onImportJson(importText);
              setImportText('');
            }}
            className="rounded bg-[var(--accent)] px-2.5 py-1 font-medium text-[var(--accent-text)]"
          >
            Import Record
          </button>
        </div>
      ) : null}

      {records.length > 0 ? (
        <ul className="space-y-1.5">
          {records.map((rec) => (
            <li
              key={rec.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5"
            >
              <span>
                <span className="font-semibold">{rec.name}</span>{' '}
                <span className="rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--text-muted)]">
                  {rec.kind}
                </span>
              </span>
              <div className="flex flex-wrap gap-1">
                {rec.kind === 'snapshot' ? (
                  <button
                    type="button"
                    onClick={() => {
                      onLoadSnapshot(rec);
                    }}
                    className="rounded border border-[var(--border)] px-2 py-0.5 hover:bg-[var(--surface-elevated)]"
                  >
                    Load
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onStartReplay(rec);
                    }}
                    className="rounded border border-[var(--border)] px-2 py-0.5 hover:bg-[var(--surface-elevated)]"
                  >
                    Play Replay
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleDownload(rec);
                  }}
                  className="rounded border border-[var(--border)] px-2 py-0.5 hover:bg-[var(--surface-elevated)]"
                >
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteRecord(rec.id);
                  }}
                  className="rounded border border-red-500/40 px-2 py-0.5 text-red-600 dark:text-red-400"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[var(--text-muted)]">No saved snapshots or replays for this deck yet.</p>
      )}
    </section>
  );
}

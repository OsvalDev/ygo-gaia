import { describe, expect, it } from 'vitest';

import {
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
} from './history.js';

describe('UndoHistory', () => {
  it('FR-002: supports at least 50 undo/redo steps and clears future on new push', () => {
    let history = createHistory(0, 60);
    expect(canUndo(history)).toBe(false);
    expect(canRedo(history)).toBe(false);

    for (let step = 1; step <= 65; step += 1) {
      history = pushHistory(history, step);
    }

    expect(history.present).toBe(65);
    expect(history.past).toHaveLength(60);
    expect(canUndo(history)).toBe(true);

    for (let i = 0; i < 55; i += 1) {
      history = undoHistory(history);
    }
    expect(history.present).toBe(10);
    expect(canRedo(history)).toBe(true);

    for (let i = 0; i < 5; i += 1) {
      history = redoHistory(history);
    }
    expect(history.present).toBe(15);

    let small = createHistory(0, 2);
    small = pushHistory(pushHistory(small, 1), 2);
    small = undoHistory(small);
    small = pushHistory({ ...small, past: [0, 1] }, 3);
    expect(small.past).toHaveLength(2);

    history = pushHistory(history, 999);
    expect(history.present).toBe(999);
    expect(canRedo(history)).toBe(false);
  });

  it('returns identical history on no-op push, undo at start, or redo at end', () => {
    const h = createHistory('a');
    expect(pushHistory(h, 'a')).toBe(h);
    expect(undoHistory(h)).toBe(h);
    expect(redoHistory(h)).toBe(h);
  });
});

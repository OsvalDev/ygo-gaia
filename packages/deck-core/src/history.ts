export interface UndoHistory<T> {
  past: ReadonlyArray<T>;
  present: T;
  future: ReadonlyArray<T>;
  maxSteps: number;
}

export function createHistory<T>(initial: T, maxSteps = 100): UndoHistory<T> {
  return {
    past: [],
    present: initial,
    future: [],
    maxSteps: Math.max(1, maxSteps),
  };
}

export function canUndo<T>(history: UndoHistory<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: UndoHistory<T>): boolean {
  return history.future.length > 0;
}

export function pushHistory<T>(history: UndoHistory<T>, next: T): UndoHistory<T> {
  if (Object.is(history.present, next)) {
    return history;
  }
  const nextPast = [...history.past, history.present];
  const trimmedPast =
    nextPast.length > history.maxSteps
      ? nextPast.slice(nextPast.length - history.maxSteps)
      : nextPast;
  return {
    past: trimmedPast,
    present: next,
    future: [],
    maxSteps: history.maxSteps,
  };
}

export function undoHistory<T>(history: UndoHistory<T>): UndoHistory<T> {
  if (history.past.length === 0) {
    return history;
  }
  const previous = history.past[history.past.length - 1];
  if (previous === undefined) {
    return history;
  }
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    maxSteps: history.maxSteps,
  };
}

export function redoHistory<T>(history: UndoHistory<T>): UndoHistory<T> {
  if (history.future.length === 0) {
    return history;
  }
  const next = history.future[0];
  if (next === undefined) {
    return history;
  }
  const nextPast = [...history.past, history.present];
  const trimmedPast =
    nextPast.length > history.maxSteps
      ? nextPast.slice(nextPast.length - history.maxSteps)
      : nextPast;
  return {
    past: trimmedPast,
    present: next,
    future: history.future.slice(1),
    maxSteps: history.maxSteps,
  };
}

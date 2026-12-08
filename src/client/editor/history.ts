// Undo and redo over whole snapshots of the design. An edit made in steps
// (a slider drag, a brush stroke, an item being moved) is previewed and then
// committed as one entry; quick edits of the same field merge into one.

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** The snapshot before an uncommitted preview began. */
  base: T | null;
  lastKey: string | null;
  lastAt: number;
}

/** The next snapshot, or how to make it from the present one. */
type Next<T> = T | ((present: T) => T);

const resolve = <T>(next: Next<T>, present: T): T =>
  typeof next === "function" ? (next as (present: T) => T)(present) : next;

type HistoryAction<T> =
  | { type: "change"; next: Next<T>; key?: string; now: number }
  | { type: "preview"; next: Next<T> }
  | { type: "commit" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "load"; present: T };

const MERGE_MS = 1000;

export function startHistory<T>(present: T): History<T> {
  return {
    past: [],
    present,
    future: [],
    base: null,
    lastKey: null,
    lastAt: 0,
  };
}

function commit<T>(state: History<T>): History<T> {
  if (state.base === null) return state;
  if (state.base === state.present) return { ...state, base: null };
  return {
    ...state,
    past: [...state.past, state.base],
    future: [],
    base: null,
    lastKey: null,
  };
}

export function historyReducer<T>(
  state: History<T>,
  action: HistoryAction<T>,
): History<T> {
  switch (action.type) {
    case "load":
      return startHistory(action.present);
    case "preview":
      return {
        ...state,
        base: state.base ?? state.present,
        present: resolve(action.next, state.present),
      };
    case "commit":
      return commit(state);
    case "change": {
      const settled = commit(state);
      const next = resolve(action.next, settled.present);
      if (next === settled.present) return settled;
      const merge =
        action.key !== undefined &&
        action.key === settled.lastKey &&
        action.now - settled.lastAt < MERGE_MS &&
        settled.past.length > 0;
      return {
        ...settled,
        past: merge ? settled.past : [...settled.past, settled.present],
        present: next,
        future: [],
        lastKey: action.key ?? null,
        lastAt: action.now,
      };
    }
    case "undo": {
      const settled = commit(state);
      const previous = settled.past.at(-1);
      if (previous === undefined) return settled;
      return {
        ...settled,
        past: settled.past.slice(0, -1),
        present: previous,
        future: [settled.present, ...settled.future],
        lastKey: null,
      };
    }
    case "redo": {
      const settled = commit(state);
      const [next, ...rest] = settled.future;
      if (next === undefined) return settled;
      return {
        ...settled,
        past: [...settled.past, settled.present],
        present: next,
        future: rest,
        lastKey: null,
      };
    }
  }
}

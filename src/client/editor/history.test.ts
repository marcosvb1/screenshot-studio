import { describe, expect, it } from "vitest";
import { historyReducer, startHistory, type History } from "./history";

const run = (
  state: History<number>,
  ...actions: Parameters<typeof historyReducer<number>>[1][]
) => actions.reduce(historyReducer<number>, state);

describe("history", () => {
  it("steps back without limit and forward again", () => {
    let state = startHistory(0);
    for (let i = 1; i <= 500; i++)
      state = run(state, { type: "change", next: i, now: i * 5000 });
    for (let i = 0; i < 500; i++) state = run(state, { type: "undo" });
    expect(state.present).toBe(0);
    expect(run(state, { type: "undo" }).present).toBe(0);
    for (let i = 0; i < 500; i++) state = run(state, { type: "redo" });
    expect(state.present).toBe(500);
  });

  it("records a preview as one entry when committed", () => {
    const state = run(
      startHistory(0),
      { type: "preview", next: 1 },
      { type: "preview", next: 2 },
      { type: "commit" },
    );
    expect(state.present).toBe(2);
    expect(run(state, { type: "undo" }).present).toBe(0);
  });

  it("merges quick edits of one field, not of two", () => {
    const merged = run(
      startHistory(0),
      { type: "change", next: 1, key: "a", now: 1 },
      { type: "change", next: 2, key: "a", now: 2 },
    );
    expect(run(merged, { type: "undo" }).present).toBe(0);
    const apart = run(
      startHistory(0),
      { type: "change", next: 1, key: "a", now: 1 },
      { type: "change", next: 2, key: "b", now: 2 },
    );
    expect(run(apart, { type: "undo" }).present).toBe(1);
  });

  it("drops the redo branch after a new edit", () => {
    const state = run(
      startHistory(0),
      { type: "change", next: 1, now: 1 },
      { type: "undo" },
      { type: "change", next: 5, now: 2 },
    );
    expect(state.future).toEqual([]);
    expect(run(state, { type: "redo" }).present).toBe(5);
  });
});

import type { DesignSettings, Item } from "@/lib/design";

/** One snapshot of the design: what undo and redo step between. */
export interface Doc {
  settings: DesignSettings;
  /** Address of the screenshot: a saved file or a local blob. */
  screenshot: string | null;
  /** Address of the member's uploaded background, if any. */
  background: string | null;
}

export type DocChange = (doc: Doc) => Doc;

export const withSettings =
  (change: (settings: DesignSettings) => DesignSettings): DocChange =>
  (doc) => ({ ...doc, settings: change(doc.settings) });

export const updateItem = (id: string, change: Partial<Item>): DocChange =>
  withSettings((s) => ({
    ...s,
    items: s.items.map((item) =>
      item.id === id ? { ...item, ...change } : item,
    ),
  }));

/** Ids for items made in the browser; no secure context is needed. */
export function newItemId() {
  return Math.random().toString(36).slice(2, 12);
}

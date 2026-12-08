import { useEffect, useState } from "react";

// Loaded images by address, so undo and redo back to one draw at once.
const cache = new Map<string, HTMLImageElement>();

/** The loaded image at `src`, or null while it loads or when there is none. */
export function useImage(src: string | null): HTMLImageElement | null {
  const [, setLoaded] = useState(0);
  useEffect(() => {
    if (!src || cache.has(src)) return;
    let live = true;
    const img = new Image();
    img.onload = () => {
      cache.set(src, img);
      if (live) setLoaded((n) => n + 1);
    };
    img.src = src;
    return () => {
      live = false;
    };
  }, [src]);
  return src ? (cache.get(src) ?? null) : null;
}

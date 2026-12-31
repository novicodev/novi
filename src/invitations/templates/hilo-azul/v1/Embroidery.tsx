"use client";

import { useEffect, useRef } from "react";
import type { Facts } from "./facts";

/** Sews the page it is in once fonts and photograph are ready. The embroidery is brought with `import()` so that the guests of other designs do not download it. */
export function Embroidery({ facts }: { facts: Facts }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = marker.current?.parentElement;
    let gone = false, undo: (() => void) | undefined;
    if (root) import("./embroidery/stage").then(({ mountEmbroidery }) => { if (!gone) undo = mountEmbroidery(root, facts); }, () => undefined);
    return () => { gone = true; undo?.(); };
  }, [facts]);
  return <span hidden ref={marker} />;
}

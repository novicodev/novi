"use client";

import { useEffect, useRef } from "react";
import type { Facts, SceneId } from "./facts";
import { mountScenes, type Scenes, type Timed } from "./stage";

/**
 * Mounts a design's scenes on the page it is in. `load` brings them with `import()` from the
 * design's own client file, and never with an `import` at the top: every sold invitation shares one
 * route, so what a client file imports there is downloaded by the guests of every other design too.
 * If they do not arrive, the page stays readable, as the server sent it. `load` must be a constant
 * of its module, because a new function mounts the scenes again.
 */
export function LiveScenes<F extends Timed = Facts, Id extends string = SceneId>({ facts, load }: { facts: F; load: () => Promise<Scenes<F, Id>> }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = marker.current?.parentElement;
    let gone = false, undo: (() => void) | undefined;
    if (root) load().then((scenes) => { if (!gone) undo = mountScenes(root, scenes, facts); }, () => undefined);
    return () => { gone = true; undo?.(); };
  }, [facts, load]);
  return <span hidden ref={marker} />;
}

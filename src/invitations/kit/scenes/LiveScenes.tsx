"use client";

import { useEffect, useRef } from "react";
import type { Facts, SceneId } from "./facts";
import { mountScenes, type Scenes, type Timed } from "./stage";

/** Mounts a design's scenes on the page it is in. Each template imports its own scenes from a client file and hands them over. */
export function LiveScenes<F extends Timed = Facts, Id extends string = SceneId>({ facts, scenes }: { facts: F; scenes: Scenes<F, Id> }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = marker.current?.parentElement;
    return root ? mountScenes(root, scenes, facts) : undefined;
  }, [facts, scenes]);
  return <span hidden ref={marker} />;
}

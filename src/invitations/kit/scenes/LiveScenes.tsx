"use client";

import { useEffect, useRef } from "react";
import type { Facts } from "./facts";
import { mountScenes, type Scenes } from "./stage";

/** Mounts a design's scenes on the page it is in. Each template imports its own scenes from a client file and hands them over. */
export function LiveScenes({ facts, scenes }: { facts: Facts; scenes: Scenes }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = marker.current?.parentElement;
    return root ? mountScenes(root, scenes, facts) : undefined;
  }, [facts, scenes]);
  return <span hidden ref={marker} />;
}

"use client";

import { useEffect, useRef } from "react";
import type { Facts } from "./facts";
import { scenes } from "./scenes";
import { mountScenes } from "./stage";

/** Mounts the scenes on the page it is in. */
export function LiveScenes({ facts }: { facts: Facts }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = marker.current?.parentElement;
    return root ? mountScenes(root, scenes, facts) : undefined;
  }, [facts]);
  return <span hidden ref={marker} />;
}

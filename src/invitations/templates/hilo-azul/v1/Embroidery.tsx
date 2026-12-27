"use client";

import { useEffect, useRef } from "react";
import { mountEmbroidery } from "./embroidery/stage";
import type { Facts } from "./facts";

/** Sews the page it is in once fonts and photograph are ready. */
export function Embroidery({ facts }: { facts: Facts }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = marker.current?.parentElement;
    return root ? mountEmbroidery(root, facts) : undefined;
  }, [facts]);
  return <span hidden ref={marker} />;
}

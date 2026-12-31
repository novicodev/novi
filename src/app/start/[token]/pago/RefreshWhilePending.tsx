"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

const EVERY_MS = 8_000;
const TIMES = 30;

/** Asks again for about four minutes, only while the page is being looked at. */
export function RefreshWhilePending() {
  const router = useRouter();
  const [left, setLeft] = useState(TIMES);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => {
      if (document.visibilityState === "visible") router.refresh();
      setLeft((value) => value - 1);
    }, EVERY_MS);
    return () => clearTimeout(timer);
  }, [left, router]);
  return left > 0
    ? <p role="status" className="text-muted-foreground">Buscando la respuesta del banco…</p>
    : <Button type="button" variant="outline" size="lg" className="min-h-12 w-full text-base" onClick={() => { router.refresh(); setLeft(TIMES); }}>Revisar de nuevo</Button>;
}

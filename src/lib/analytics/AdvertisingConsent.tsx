"use client";
import { useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { advertisingChoice, chooseAdvertising, subscribeAdvertising } from "./advertising-choice";
export function AdvertisingConsent() {
  const pathname = usePathname();
  const choice = useSyncExternalStore(subscribeAdvertising, advertisingChoice, () => null);
  const [open, setOpen] = useState(false);
  if (!publicAnalyticsPath(pathname) || !process.env.NEXT_PUBLIC_META_PIXEL_ID) return null;
  if (choice && !open) return <div className="px-4 py-2 text-center"><Button variant="link" onClick={() => setOpen(true)}>Preferencias de privacidad</Button></div>;
  const choose = (value: "granted" | "denied") => { chooseAdvertising(value); setOpen(false); };
  return <aside aria-label="Preferencias de privacidad" className="mx-auto my-4 flex w-full max-w-3xl flex-col gap-3 rounded-xl border bg-background p-4 text-foreground">
    <h2 className="font-medium">Medición publicitaria opcional</h2>
    <p className="text-sm text-muted-foreground">Con tu permiso, usamos Meta Pixel y su API para medir visitas, solicitudes y ventas y relacionarlas con nuestros anuncios. Compartimos identificadores publicitarios y datos de navegación y valor de venta. Puedes seguir usando Novi si eliges solo lo necesario y cambiar tu elección aquí.</p>
    <div className="flex flex-wrap gap-3">
      <Button type="button" variant="outline" size="lg" className="min-h-11" onClick={() => choose("denied")}>Solo necesarias</Button>
      <Button type="button" variant="outline" size="lg" className="min-h-11" onClick={() => choose("granted")}>Permitir medición</Button>
    </div>
  </aside>;
}
export function publicAnalyticsPath(path: string) {
  return path === "/" || path === "/request" || path === "/invitaciones" || path.startsWith("/invitaciones/");
}

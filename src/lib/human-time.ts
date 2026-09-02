export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const diff = Date.now() - d.getTime();
  const abs = Math.abs(diff);
  const future = diff < 0;
  const mins = Math.floor(abs / 60000);
  if (mins < 1) return future ? "en instantes" : "hace instantes";
  if (mins < 60) return future ? `en ${mins} min` : `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return future ? `en ${hours}h` : `hace ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return future ? `en ${days} días` : `hace ${days} días`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return future ? `en ${weeks} sem` : `hace ${weeks} sem`;
  return d.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateEsCO(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-CO", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

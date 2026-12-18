import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EnvelopeLab } from "./EnvelopeLab";

export const metadata: Metadata = { title: "Envelope lab · Novi", robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const q = await searchParams;
  const speed = Number(first(q.speed));
  return (
    <EnvelopeLab
      initialVariant={["stationery", "fourfold"].includes(first(q.variant) ?? "") ? (first(q.variant) as "stationery" | "fourfold") : "fullscreen"}
      initialKeepsake={first(q.keepsake) !== "0"}
      initialPalette={first(q.palette)}
      initialSpeed={Number.isFinite(speed) && speed > 0 ? speed : 1}
      showPanel={first(q.panel) !== "0"}
    />
  );
}

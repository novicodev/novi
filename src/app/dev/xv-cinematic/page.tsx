import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cinematic } from "./Cinematic";

export const metadata: Metadata = {
  title: "Alma · Estudio cinematográfico XV | Novi",
  robots: { index: false, follow: false },
};

export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Cinematic />;
}

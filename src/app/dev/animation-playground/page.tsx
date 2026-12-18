import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnimationPlayground } from "./AnimationPlayground";

export const metadata: Metadata = {
  title: "Animation Playground · Novi lab",
  robots: { index: false, follow: false },
};

export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <AnimationPlayground />;
}

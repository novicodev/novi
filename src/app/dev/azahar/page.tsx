import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { WeddingData } from "@/invitations/kit/scenes/wedding";
import { weddingSamples } from "@/invitations/kit/scenes/weddingSamples";
import Invitation from "@/invitations/templates/azahar/v1/Invitation";

export const metadata: Metadata = { title: "Azahar · revisión de diseño", robots: { index: false, follow: false } };

/** How an order can ask for the answer: by WhatsApp in the samples, kept by Novi, or not at all. */
const replies: Record<string, WeddingData["capabilities"]> = { novi: { ...weddingSamples.normal.capabilities, whatsappRsvp: undefined, noviRsvp: { payload: { greeting: true } } }, ninguna: { countdown: weddingSamples.normal.capabilities.countdown } };

/** Design review with invented data: in local development and in the preview of a pull request, never in production. */
export default async function Page({ searchParams }: { searchParams: Promise<{ caso?: string; respuesta?: string }> }) {
  if (process.env.NODE_ENV !== "development" && process.env.VERCEL_ENV !== "preview") notFound();
  const { caso = "normal", respuesta = "" } = await searchParams, data = Object.hasOwn(weddingSamples, caso) ? weddingSamples[caso] : weddingSamples.normal;
  return <Invitation data={Object.hasOwn(replies, respuesta) ? { ...data, capabilities: { ...replies[respuesta], music: data.capabilities.music } } : data} />;
}

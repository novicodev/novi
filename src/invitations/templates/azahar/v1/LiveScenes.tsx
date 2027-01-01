"use client";

import { LiveScenes as Live } from "@/invitations/kit/scenes/LiveScenes";
import type { WeddingFacts } from "@/invitations/kit/scenes/wedding";
import type { SectionId } from "./copy";

const load = () => import("./scenes").then(async ({ ready, scenes }) => { await ready(); return scenes; });

/** The scenes are functions, so they are brought here, on the client, and only for this design. Without the wall they do not start. */
export const LiveScenes = ({ facts }: { facts: WeddingFacts }) => <Live<WeddingFacts, SectionId> facts={facts} load={load} />;

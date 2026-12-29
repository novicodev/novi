"use client";

import { LiveScenes as Live } from "@/invitations/kit/scenes/LiveScenes";
import type { WeddingFacts } from "@/invitations/kit/scenes/wedding";

const load = () => import("./scenes").then(({ scenes }) => scenes);

/** The scenes are functions, so they are brought here, on the client, and only for this design. */
export const LiveScenes = ({ facts }: { facts: WeddingFacts }) => <Live facts={facts} load={load} />;

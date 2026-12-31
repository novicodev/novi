"use client";

import type { Facts } from "@/invitations/kit/scenes/facts";
import { LiveScenes as Live } from "@/invitations/kit/scenes/LiveScenes";

const load = () => import("./scenes").then(({ scenes }) => scenes);
const loadWithPortrait = () => import("./scenes").then(({ scenesWithPortrait }) => scenesWithPortrait);

/** The scenes are functions, so they are brought here, on the client, and only for this design. An order with a photograph has one more stop. */
export const LiveScenes = ({ facts, portrait }: { facts: Facts; portrait: boolean }) => <Live facts={facts} load={portrait ? loadWithPortrait : load} />;

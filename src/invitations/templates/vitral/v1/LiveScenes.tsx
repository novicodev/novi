"use client";

import type { Facts } from "@/invitations/kit/scenes/facts";
import { LiveScenes as Live } from "@/invitations/kit/scenes/LiveScenes";

const load = () => import("./scenes").then(({ scenes }) => scenes);

/** The scenes are functions, so they are brought here, on the client, and only for this design. */
export const LiveScenes = ({ facts }: { facts: Facts }) => <Live facts={facts} load={load} />;

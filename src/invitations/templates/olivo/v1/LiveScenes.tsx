"use client";

import { LiveScenes as Live } from "@/invitations/kit/scenes/LiveScenes";
import type { WeddingFacts } from "@/invitations/kit/scenes/wedding";
import { scenes } from "./scenes";

/** The scenes are functions, so they are imported here, on the client. */
export const LiveScenes = ({ facts }: { facts: WeddingFacts }) => <Live facts={facts} scenes={scenes} />;

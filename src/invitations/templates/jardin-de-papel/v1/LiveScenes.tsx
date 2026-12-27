"use client";

import type { Facts } from "@/invitations/kit/scenes/facts";
import { LiveScenes as Live } from "@/invitations/kit/scenes/LiveScenes";
import { scenes, scenesWithPortrait } from "./scenes";

/** The scenes are functions, so they are imported here, on the client. An order with a photograph has one more stop. */
export const LiveScenes = ({ facts, portrait }: { facts: Facts; portrait: boolean }) => <Live facts={facts} scenes={portrait ? scenesWithPortrait : scenes} />;

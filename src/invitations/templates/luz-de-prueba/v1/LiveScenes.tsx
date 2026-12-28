"use client";

import type { Facts } from "@/invitations/kit/scenes/facts";
import { LiveScenes as Live } from "@/invitations/kit/scenes/LiveScenes";
import { scenes } from "./scenes";

/** The scenes are functions, so they are imported here, on the client. */
export const LiveScenes = ({ facts }: { facts: Facts }) => <Live facts={facts} scenes={scenes} />;

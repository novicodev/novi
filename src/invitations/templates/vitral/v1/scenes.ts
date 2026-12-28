import type { Scenes } from "@/invitations/kit/scenes/stage";
import { ceremony, colors, dress, gifts, note, rsvp, transport } from "./glass/detailScenes";
import { gallery } from "./glass/galleryScene";
import { countdown, cover, date, message, reception } from "./glass/mainScenes";

/** Stained glass, lead and sun: every section is a window, or the light that falls from one. */
export const scenes: Scenes = { cover, message, countdown, date, ceremony, reception, transport, gallery, dress, colors, gifts, note, rsvp };

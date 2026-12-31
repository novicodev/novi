import type { Scenes } from "@/invitations/kit/scenes/stage";
import { ceremony, colors, dress, gifts, note, rsvp, transport } from "./paper/detailStops";
import { gallery } from "./paper/galleryStop";
import { walk } from "./paper/journey";
import { countdown, cover, date, message, portrait, reception } from "./paper/mainStops";

const walkWith = (photo: boolean): Scenes => ({
  cover: walk("cover", [{ id: "cover", build: cover, front: true }, ...(photo ? [{ id: "portrait" as const, build: portrait }] : [])], photo),
  ...Object.fromEntries(Object.entries({ message, countdown, date, ceremony, reception, transport, gallery, dress, colors, gifts, note, rsvp }).map(([id, build]) => [id, walk(id as keyof Scenes, [{ id: id as keyof Scenes, build }], photo)])),
});
/** Cut paper: the page is a walk through its layers, and every section is a clearing where the camera stops. */
export const scenes = walkWith(false), scenesWithPortrait = walkWith(true);

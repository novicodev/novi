import type { Scenes } from "@/invitations/kit/scenes/stage";
import { ceremony, colors, dress, gifts, note, rsvp, transport } from "./flower/detailStops";
import { gallery } from "./flower/galleryStop";
import { walk } from "./flower/journey";
import { countdown, cover, date, message, portrait, reception } from "./flower/mainStops";

const walkWith = (photo: boolean): Scenes => ({
  cover: walk("cover", [{ id: "cover", build: cover }, ...(photo ? [{ id: "portrait" as const, build: portrait }] : [])], photo),
  ...Object.fromEntries(Object.entries({ message, countdown, date, ceremony, reception, transport, gallery, dress, colors, gifts, note, rsvp }).map(([id, build]) => [id, walk(id as keyof Scenes, [{ id: id as keyof Scenes, build }], photo)])),
});
/** One giant flower goes through the whole invitation, and the page changes color behind it. */
export const scenes = walkWith(false), scenesWithPortrait = walkWith(true);

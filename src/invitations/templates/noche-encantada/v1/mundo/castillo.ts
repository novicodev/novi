import type { Facts, SceneId } from "@/invitations/kit/scenes/facts";
import { clamp, lerp, part } from "./medidas";
import { distant, figures, flies, garden, glow, isWide, lay, pictures, place, random, sky, skyward, spark, spread, sprinkle, TAU, tufts, twinkles, type Camera, type Ink, type View } from "./noche";

/** What comes after the date: the clock, the ride by the lake, the castle inside and the slipper. */
const NIGHT = "#0d0e33";
type Name = keyof typeof pictures;
/** One frame of a sheet with `columns`, in a box. */
function frame(c: Ink, name: Name, n: number, columns: number, rows: number, x: number, y: number, w: number, h: number) { const sheet = pictures[name]; if (!sheet) return; const fw = sheet.width / columns, fh = sheet.height / rows; c.drawImage(sheet, (n % columns) * fw, Math.floor(n / columns) * fh, fw, fh, x, y, w, h); }
const image = lay;
function fade(c: Ink, x: number, y: number, w: number, h: number, stops: ReadonlyArray<readonly [number, number]>, color = "10,11,40") { const g = c.createLinearGradient(0, y, 0, y + h); stops.forEach(([at, light]) => g.addColorStop(at, `rgba(${color},${light})`)); c.fillStyle = g; c.fillRect(x, y, w, h); }

/* ---------- the clock tower ---------- */
/** Where the drawing of the tower is when the camera has arrived. `U` is the radius of the clock face. */
export function towerPlace({ W, H, full }: View) { const wide = W > full * 0.8, U = wide ? full / 6.9 : Math.min(H / 6.35, Math.max(W / 3.95, full / 8.1)); return { U, x: W / 2, y: wide ? 2.5 * U : Math.min(3.0 * U, H - 3.62 * U) }; }
/** `k` from 0, the sky of the date, to 1, in front of the clock. `hour` in hours of the tale. */
export function tower(c: Ink, view: View, k: number, time: number, hour: number, strike = 0) {
  const { W, full } = view, camera = skyward(view, 1), from = distant(view, camera), end = towerPlace(view), CX = -1.97, CZ = 2.9, face = 0.0543;
  const e = part(k, 0, 1), zoom = Math.exp(Math.log(end.U / face / from.m) * e), m = from.m * zoom, go = part(k, 0, 0.62), X = lerp(from.x(CX), end.x, go), Y = lerp(from.y(CZ), end.y, go);
  const far = { m, x: (x: number) => X + (x - CX) * m, y: (z: number) => Y - (z - CZ) * m }, U = m * face;
  // The sky stays; the moon grows much less than the tower and ends as its halo.
  const slow = from.m * zoom ** 0.36, mx = lerp(from.x(-1.66), W / 2 + 0.05 * W, go), my = lerp(from.y(2.4), end.y + 0.1 * end.U, go), away = { m: slow, x: (x: number) => mx + (x + 1.66) * slow, y: (z: number) => my - (z - 2.4) * slow };
  if (k <= 0) { sky(c, view, camera, time, 1); garden(c, view, camera, time); figures(c, view, 3.45, time, camera); return; }
  // Before the far drawing has to grow, three sharp ones take its place: what is behind the tower, the tower and what is in front of it.
  const sharp = pictures["cas-atras"] && pictures["cas-frente"] && pictures.torre ? part(zoom, 1.02, 1.3) : 0, hills = sharp > 0 ? 1 - part(zoom, 1.9, 3.6) : 1, leave = part(zoom, 3.6, 9.5);
  sky(c, view, camera, time, 1, away, hills, far, 1 - part(zoom, 1.6, 4.5));
  const near = 1 - part(k, 0.02, 0.3);
  if (near > 0) { c.save(); c.globalAlpha = near; c.translate(X, Y); c.scale(zoom ** 1.5, zoom ** 1.5); c.translate(-from.x(CX), -from.y(CZ)); garden(c, view, camera, time); figures(c, view, 3.45, time, camera); c.restore(); }
  if (sharp > 0) {
    // The front goes down and past the camera, and lets the board of the tower be seen.
    const slip = leave * 4.6 * U, body = (name: Name, y: number, light: number) => { if (light <= 0) return; c.save(); c.globalAlpha = light; image(c, name, far.x(-2.5), far.y(3.55) + y, 2.4 * m, 1.7 * m); c.restore(); };
    body("cas-atras", 0, sharp * (1 - leave));
    c.save(); c.globalAlpha = sharp; image(c, "torre", X - 2.5 * U, Y - 7.97 * U, 5 * U, 13 * U); c.restore();
    glow(c, X, Y, U * 2.2, "255,214,150", 0.13 * sharp);
    hands(c, X, Y, U, hour, time, sharp, strike);
    body("cas-frente", slip, sharp * (1 - part(zoom, 6.5, 11)));
    // Mist closes the foot of the castle, and of the tower until it no longer fits on the screen.
    const fog = 1 - hills, castle = far.y(2.62) + slip, tall = Y + (2.9 + 3 * part(e, 0.93, 1)) * U, foot = lerp(castle, Math.min(tall, castle), part(zoom, 3.2, 5)), soft = Math.max(1.9 * U, 0.45 * m * (1 - leave));
    if (fog > 0 && foot < full) { const night = part(zoom, 4, 11), tint = [lerp(142, 58, night), lerp(116, 46, night), lerp(186, 112, night)].map(Math.round).join(","); fade(c, 0, foot, W, soft, [[0, 0], [0.35, 0.3 * fog], [0.75, 0.88 * fog], [1, fog]], tint); fade(c, 0, foot + soft - 1, W, Math.max(1, full - foot - soft + 2), [[0, fog], [1, fog]], tint); for (let i = 0; i < 16; i++) { const row = i % 4, r = W * (0.2 + 0.05 * row) * (W > full ? 0.6 : 1); glow(c, ((i * 0.618 + time * 0.006 * (1 + row)) % 1.2 - 0.1) * W, foot + soft * 0.75 + row * 0.3 * r + 5 * Math.sin(time * 0.5 + i), r, "186,158,226", 0.15 * fog); } }
  }
  if (e > 0.6) { c.save(); c.globalAlpha = part(e, 0.6, 1); sprinkle(c, view, time); c.restore(); }
}
function hands(c: Ink, x: number, y: number, U: number, hour: number, time: number, light: number, strike: number) {
  const hand = (turn: number, long: number, wide: number, curl: number) => {
    c.save(); c.translate(x, y); c.rotate(turn * TAU); c.lineCap = "round"; c.lineJoin = "round";
    const shape = () => { c.beginPath(); c.moveTo(-wide * 0.5, U * 0.14); c.lineTo(wide * 0.5, U * 0.14); c.lineTo(wide * 0.42, -long * 0.56); c.lineTo(wide * 1.5, -long * 0.7); c.lineTo(0, -long); c.lineTo(-wide * 1.5, -long * 0.7); c.lineTo(-wide * 0.42, -long * 0.56); c.closePath(); };
    c.save(); c.translate(U * 0.02, U * 0.03); c.globalAlpha = 0.28 * light; c.fillStyle = "#3a2050"; shape(); c.fill(); c.restore();
    c.globalAlpha = light; c.fillStyle = "#2a1c55"; shape(); c.fill(); c.strokeStyle = "#c8923f"; c.lineWidth = U * 0.012; c.stroke();
    if (curl) { c.lineWidth = U * 0.026; c.strokeStyle = "#2a1c55"; for (const s of [-1, 1]) { c.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * 1.35 * TAU, r = curl * (1 - (i / 26) * 0.8); const px = s * (curl + wide * 0.3 - r * Math.cos(a)), py = -long * 0.46 - r * Math.sin(a); if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); } }
    c.restore();
  };
  hand((hour % 12) / 12, U * 0.55, U * 0.05, U * 0.075); hand(hour % 1, U * 0.8, U * 0.036, 0);
  c.save(); c.globalAlpha = light; c.translate(x, y); c.rotate(((Math.floor(time) + part(time % 1, 0, 0.18)) / 60) * TAU); c.strokeStyle = "#d1475a"; c.lineWidth = U * 0.012; c.beginPath(); c.moveTo(0, U * 0.2); c.lineTo(0, -U * 0.9); c.stroke(); c.fillStyle = "#c8923f"; c.beginPath(); c.arc(0, 0, U * 0.052, 0, TAU); c.fill(); c.restore();
  // Twelve o'clock: rings of light leave the face.
  if (strike > 0 && strike < 1) { c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < 3; i++) { const q = clamp(strike * 1.7 - i * 0.3); if (q <= 0 || q >= 1) continue; c.strokeStyle = `rgba(255,214,140,${(0.75 * (1 - q)).toFixed(3)})`; c.lineWidth = U * 0.09 * (1 - q) + 1; c.beginPath(); c.arc(x, y, U * (1.1 + 3.2 * q), 0, TAU); c.stroke(); } const roll = random(31); for (let i = 0; i < 150; i++) { const a = roll() * TAU, r = U * (1.1 + strike * (0.6 + roll() * 3.4)); spark(c, x + r * Math.cos(a), y + r * Math.sin(a) + strike * strike * U * 0.6, U * (0.03 + 0.05 * roll()), Math.sin(strike * Math.PI) * (0.4 + 0.6 * roll()), i % 5 === 0); } c.restore(); }
}

/* ---------- the ride ---------- */
const SPAN = 10.24, SMALL = 0.6;
/** Where the carriage stops: the clearing of each garden, one after the other. */
export const stopAt = (n: number) => SPAN * n + 0.9;
/** The carriage with its wheels turning; `x` is its middle and `z` the floor. */
function carriage(c: Ink, view: View, camera: Camera, x: number, z: number, size: number, time: number, moving: number, turn = x) {
  const whole = pictures["carroza-nitida"], w = 3.04 * size * camera.m, [X, Y] = place(view, camera, x - 1.52 * size, z + 2.98 * size), h = 3.1 * size * camera.m, bob = moving * Math.sin(time * 9) * 0.008 * camera.m, cut = 1.8 / 3.1;
  const [sx, sy] = place(view, camera, x, z); c.save(); c.translate(sx, sy); c.scale(1, 0.16); const g = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.52); g.addColorStop(0, "rgba(8,8,30,.6)"); g.addColorStop(1, "rgba(8,8,30,0)"); c.fillStyle = g; c.fillRect(-w, -w, 2 * w, 2 * w); c.restore();
  glow(c, X + w / 2, Y + h * 0.5, w * 0.8, "255,150,70", 0.24);
  const n = (((Math.floor((turn / size / 0.314) * 6) % 6) + 6) % 6);
  if (pictures.ruedas) frame(c, "ruedas", 5 - n, 2, 3, X, Y + h * cut, w, h * (1 - cut)); else if (whole) c.drawImage(whole, whole.width / 2, whole.height * cut, whole.width / 2, whole.height * (1 - cut), X, Y + h * cut, w, h * (1 - cut));
  if (whole) c.drawImage(whole, whole.width / 2, 0, whole.width / 2, whole.height * cut + 2, X, Y + bob, w, h * cut + 1);
}
/** The light goes ahead and pulls the carriage with threads of dust. */
function guide(c: Ink, view: View, camera: Camera, x: number, z: number, size: number, time: number, moving: number) {
  if (moving < 0.02) return;
  const roll = random(17), hx = x + 2.15 * size + 0.12 * Math.sin(time * 1.7), hz = z + 1.5 * size + 0.12 * Math.sin(time * 2.3);
  c.save(); c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 120; i++) { const q = roll(), side = roll() < 0.5 ? 0.55 : 1.15, wave = 0.1 * Math.sin(q * 9 - time * 6 + side * 5) * q, sx = lerp(hx, x + 0.95 * size, q), sz = lerp(hz, z + side * size, q) + wave, [X, Y] = place(view, camera, sx, sz); spark(c, X, Y, camera.m * (0.012 + 0.03 * roll()), moving * (0.35 + 0.65 * Math.abs(Math.sin(time * 4 + i)))); }
  for (let i = 0; i < 70; i++) { const lag = roll(), [X, Y] = place(view, camera, x - 1.2 * size - lag * 1.6 * moving, z + 0.08 + roll() * 0.5 * (1 - lag)); spark(c, X, Y, camera.m * 0.03 * (1 - lag * 0.6), moving * (1 - lag) * Math.abs(Math.sin(time * 3 + i))); }
  const [X, Y] = place(view, camera, hx, hz); spark(c, X, Y, camera.m * 0.26, moving); spark(c, X, Y, camera.m * 0.32, moving, true); c.restore(); glow(c, X, Y, camera.m * 1.1, "255,190,96", 0.28 * moving);
}
/** What waits at each stop. */
export type Stops = ReadonlyArray<"transport" | "ceremony">;
export const stopsOf = (facts: Facts): Stops => [...(facts.transport ? ["transport" as const] : []), ...(facts.ceremony ? ["ceremony" as const] : [])];
/** The shore with the carriage at `x`. `moving` from 0, stopped, to 1. */
export function shore(c: Ink, view: View, stops: Stops, x: number, moving: number, time: number) {
  const { W, full } = view, wide = isWide(view), tall = wide ? 6 : 7.1, m = full / tall, camera: Camera = { x: x + (wide ? -1.35 : 0), z: -0.82 + tall / 2, m }, far = distant(view, camera, W * (wide ? 0.7 : 0.6) - ((x - 0.9) / SPAN) * W * 0.16);
  sky(c, view, camera, time, 1, far);
  const edge = W / 2 / m, first = Math.floor((camera.x - edge + 5.62) / SPAN), last = Math.floor((camera.x + edge + 5.62) / SPAN);
  for (let tile = first; tile <= last; tile++) { const [X, Y] = place(view, camera, tile * SPAN - 5.62, 4.75); image(c, "orilla", X, Y, SPAN * m + 1, 5.6 * m); }
  const [, up] = place(view, camera, 0, 1.75), [, low] = place(view, camera, 0, 0.35); fade(c, 0, up, W, low - up, [[0, 0], [0.55, 0.13], [1, 0]], "206,176,232");
  flies(c, view, { ...camera, x: ((camera.x + 5) % 10) - 5 }, time, false);
  stops.forEach((kind, i) => {
    const X = stopAt(i);
    if (Math.abs(X - camera.x) > W / 2 / m + 3) return;
    if (kind === "ceremony") { const s = 0.72, [a, b] = place(view, camera, X + 0.42 - 2.05 * s, 0.2 + 4.85 * s); image(c, "capilla", a, b, 3.9 * s * m, 5.3 * s * m); const [gx, gy] = place(view, camera, X + 0.4, 1.1); glow(c, gx, gy, 1.5 * m, "255,190,110", 0.2); }
    else { const s = wide ? 0.92 : 0.8, [a, b] = place(view, camera, X + 0.62 - 0.525 * s, 0.12 + 4.03 * s); image(c, "farol", a, b, 1.75 * s * m, 4.1 * s * m); const [gx, gy] = place(view, camera, X + 0.62, 0.12 + 3.3 * s); glow(c, gx, gy, 1.7 * m, "255,196,120", 0.34 + 0.04 * Math.sin(time * 3)); }
  });
  const cx = x - (wide ? 0.95 : 0.62), cz = -0.06;
  carriage(c, view, camera, cx, cz, SMALL, time, moving); guide(c, view, camera, cx, cz, SMALL, time, moving);
  for (let tile = first; tile <= last; tile++) tufts(c, view, { ...camera, x: camera.x - tile * SPAN + 0.5 });
  if (moving < 1) twinkles(c, view, camera, cx, 0.95, 1.4, 1.3, 3, time, 1 - moving);
  flies(c, view, { ...camera, x: ((camera.x + 5) % 10) - 5 }, time, true);
}

/* ---------- the door of the castle ---------- */
/** `t`: the carriage crosses and the door calls; `near` from 0 to 1, the camera goes towards the door. */
export function gate(c: Ink, view: View, t: number, near: number, time: number) {
  const { W, full } = view, wide = isWide(view), tall = lerp(wide ? 7.5 : 9.3, wide ? 5.6 : 6.2, near), m = full / tall, camera: Camera = { x: 0, z: lerp(wide ? 0.55 : 0.42, 0.95, near), m };
  sky(c, view, camera, time, 1, distant(view, { ...camera, m: m * 1.05 }, W * (wide ? 0.24 : 0.2)));
  const [x, y] = place(view, camera, -8.17, 5.75), w = 16.34 * m, h = 8.6 * m, bottom = y + h;
  if (bottom < full) { c.fillStyle = "#10123a"; c.fillRect(0, bottom - 2, W, full - bottom + 2); }
  spread(c, "puerta", x, y, w, h, W);
  if (bottom < full + 40) fade(c, 0, bottom - 1.3 * m, W, 1.3 * m + 1, [[0, 0], [1, 1]], "16,18,58");
  for (const [lx, lz, r] of [[-3.55, 0.95, 1], [3.6, 0.95, 1], [-2.32, 2.05, 0.8], [2.3, 2.05, 0.8]] as const) { const [X, Y] = place(view, camera, lx, lz); glow(c, X, Y, r * 1.2 * m, "255,196,120", 0.3 + 0.05 * Math.sin(time * 2.6 + lx)); }
  const [dx, dy] = place(view, camera, 0, 1.25); glow(c, dx, dy, (2.6 + 2.4 * near) * m, "255,206,130", 0.24 + 0.24 * near); c.save(); c.translate(dx, place(view, camera, 0, -0.9)[1]); c.scale(1, 0.34); glow(c, 0, 0, 3 * m, "255,196,120", 0.3); c.restore();
  // The carriage crosses in front; on a wide screen it waits by the steps.
  const cx = wide ? lerp(-9.5, -4.1, part(t, 0, 1)) : lerp(-4.4, 4.8, t), moving = wide ? 1 - part(t, 0.75, 1) : 1;
  if (t < 1 || wide) { const before = 1 - part(near, 0, 0.5); c.save(); c.globalAlpha = wide ? 1 : before; carriage(c, view, camera, cx, wide ? -1.55 : -1.75, 0.8, time, moving); guide(c, view, camera, cx, wide ? -1.55 : -1.75, 0.8, time, moving); c.restore(); }
  sprinkle(c, view, time);
}

/* ---------- the hall ---------- */
const BAY = 3, FLOOR = -1.75, CEIL = 5.25;
type Kind = "liso" | "marco" | "arco" | "ventana";
type Place = { id: SceneId; kind: Kind; photo?: number };
const photos = new Map<string, HTMLImageElement>();
function photoOf(src: string) { let found = photos.get(src); if (!found) { found = new Image(); photos.set(src, found); found.src = src; void found.decode().catch(() => {}); } return found.naturalWidth ? found : null; }
/** The walls of this invitation: one for each photo and one for each thing that was answered. */
export const wake = (facts: Facts) => { facts.gallery.forEach(({ src }) => photoOf(src)); };
export function wallsOf(facts: Facts): Place[] {
  return [
    ...facts.gallery.map((_, photo) => ({ id: "gallery" as const, kind: "marco" as const, photo })), ...(facts.dress ? [{ id: "dress" as const, kind: "arco" as const }] : []), ...(facts.colors ? [{ id: "colors" as const, kind: "ventana" as const }] : []),
    ...(facts.gifts ? [{ id: "gifts" as const, kind: "liso" as const }] : []), ...(facts.note ? [{ id: "note" as const, kind: "liso" as const }] : []),
  ];
}
export type Hall = { x: number; close: number };
/** In front of a wall: its middle, and how close the camera is. */
export const inFront = (walls: Place[], id: SceneId, last = false): Hall => { const all = walls.map((wall, i) => ({ wall, i })).filter(({ wall }) => wall.id === id), { i } = last ? all[all.length - 1] : all[0]; return { x: i * BAY, close: id === "gifts" || id === "note" ? 1 : 0 }; };
export function hallCamera(view: View, { x, close }: Hall) {
  const wide = isWide(view), m = lerp(view.full / (wide ? 6.1 : 6.35), wide ? view.full / 5.5 : Math.min(view.W / 2.06, view.full / 4.95), close), low = lerp(-1.62, wide ? -1.1 : -1.35, close);
  return { m, X: (at: number) => view.W / 2 + (at - x) * m, Y: (s: number) => view.full - (s - low) * m };
}
type HallCamera = ReturnType<typeof hallCamera>;
/** The openings, in meters from the middle of the wall: x, low, width, height. */
export const OPEN = { marco: [-0.78, 1.395, 1.56, 2.03], arco: [-1.04, 0, 2.08, 3.85], ventana: [-0.82, 0.5, 1.64, 3.4], liso: [-0.87, 0.98, 1.74, 2.72] } as const;
export const openBox = (camera: HallCamera, at: number, kind: Kind) => { const [x, low, w, h] = OPEN[kind]; return { x: camera.X(at + x), y: camera.Y(low + h), w: w * camera.m, h: h * camera.m }; };
/** `now` is the section on screen and `t` how far it is; the walls before it are finished and the ones after have not started. */
export function hall(c: Ink, view: View, facts: Facts, walls: Place[], spot: Hall, now: SceneId, t: number, time: number) {
  const { W, full } = view, camera = hallCamera(view, spot), { m, X, Y } = camera, first = Math.floor((spot.x - W / 2 / m) / BAY + 0.5), end = Math.ceil((spot.x + W / 2 / m) / BAY - 0.5), order = walls.map(({ id }) => id), here = order.indexOf(now);
  c.fillStyle = "#1c1d5c"; c.fillRect(0, 0, W, full);
  const done = (i: number) => (walls[i].id === now ? t : i < here ? 1 : 0);
  for (let i = first; i <= end; i++) {
    const wall = walls[i], kind = wall?.kind ?? "liso", at = i * BAY, box = openBox(camera, at, kind);
    if (kind !== "liso") {
      c.save(); c.beginPath(); c.rect(box.x - 1, box.y - 1, box.w + 2, box.h + 2); c.clip();
      if (kind === "marco") framed(c, photoOf(facts.gallery[wall.photo!].src), box, clamp(1.35 - (Math.max(0, at - spot.x) / BAY) * 1.35), time, i);
      if (kind === "arco") ballroom(c, view, box, m, (spot.x - at) * m, time);
      if (kind === "ventana") outside(c, view, box, m, (spot.x - at) * m, time);
      c.restore();
    }
    image(c, kind, X(at - 1.5) - 0.5, Y(CEIL), BAY * m + 1, (CEIL - FLOOR) * m);
  }
  for (let i = first; i <= end + 1; i++) { const x = X(i * BAY - 1.5), flick = 0.3 + 0.05 * Math.sin(time * 7 + i * 5) * Math.sin(time * 3.1 + i); glow(c, x, Y(2.62), 1.25 * m, "255,190,110", flick); for (const s of [-0.2, 0.2]) { c.save(); c.globalCompositeOperation = "lighter"; spark(c, x + s * m, Y(2.625 + 0.004 * Math.sin(time * 9 + i)), 0.1 * m, 0.8); c.restore(); } }
  walls.forEach((wall, i) => {
    const at = i * BAY;
    if (at < spot.x - W / 2 / m - BAY || at > spot.x + W / 2 / m + BAY) return;
    if (wall.kind === "arco") { c.save(); c.translate(X(at), Y(-0.45)); c.scale(1, 0.3); glow(c, 0, 0, 1.9 * m, "255,190,110", 0.4); c.restore(); }
    if (wall.kind === "ventana" && facts.colors) silks(c, camera, at, facts.colors.known.map(({ hex }) => hex), done(i), time);
    if (wall.id === "gifts" && facts.gifts) { if (facts.gifts.mode === "cash_envelopes" || facts.gifts.mode === "transfer") letters(c, camera, at, done(i), time, facts.gifts.mode === "transfer" ? 5 : 26); else pile(c, camera, at, done(i), time); }
  });
  sprinkle(c, view, time);
}
/** A photo in its frame: it wakes up when the camera comes. */
function framed(c: Ink, photo: HTMLImageElement | null, { x, y, w, h }: { x: number; y: number; w: number; h: number }, light: number, time: number, seed: number) {
  c.fillStyle = "#191a50"; c.fillRect(x - 2, y - 2, w + 4, h + 4);
  if (photo) { const k = Math.max(w / photo.naturalWidth, h / photo.naturalHeight) * lerp(1.12, 1.02, clamp(light)), sw = w / k, sh = h / k; c.drawImage(photo, (photo.naturalWidth - sw) / 2, (photo.naturalHeight - sh) * 0.25, sw, sh, x, y, w, h); }
  const veil = 0.78 * (1 - part(light, 0.35, 1)); if (veil > 0.01) { c.fillStyle = `rgba(20,20,70,${veil.toFixed(3)})`; c.fillRect(x, y, w, h); }
  fade(c, x, y, w, h * 0.16, [[0, 0.5], [1, 0]]);
  const roll = random(40 + seed), burst = Math.sin(clamp((light - 0.3) / 0.7) * Math.PI); if (burst > 0.02) { c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < 40; i++) spark(c, x + roll() * w, y + roll() * h, w * (0.012 + 0.03 * roll()), burst * Math.abs(Math.sin(time * 3 + i)), i % 4 === 0); c.restore(); }
}
/** The ballroom behind the arch: two dresses that turn under the lamps. */
function ballroom(c: Ink, view: View, { x, y, w, h }: { x: number; y: number; w: number; h: number }, m: number, moved: number, time: number) {
  const slide = clamp(moved, -0.62 * m, 0.62 * m), tall = h * 1.08, wide = tall * (420 / 738) * 1.1; c.fillStyle = "#241f52"; c.fillRect(x, y, w, h); image(c, "baile", x + w / 2 - wide / 2 + slide * 0.35, y - h * 0.05, wide, tall);
  glow(c, x + w / 2 + slide * 0.35, y + h * 0.36, w * 0.9, "255,196,120", 0.24);
  const couple = (row: number, cx: number, floor: number, size: number, rate: number, depth: number) => { const at = (((time * rate) % 10) + 10) % 10, n = Math.floor(at), mix = part(at - n, 0.3, 0.7), px = x + w / 2 + cx * w + slide * depth, s = size * m; c.save(); glow(c, px, y + h - floor * h - s * 0.4, s * 0.8, "255,170,90", 0.12); frame(c, "parejas", row * 10 + n, 5, 4, px - s / 2, y + h - floor * h - s * 0.93, s, s); if (mix > 0.04) { c.globalAlpha = mix; frame(c, "parejas", row * 10 + ((n + 1) % 10), 5, 4, px - s / 2, y + h - floor * h - s * 0.93, s, s); } c.restore(); };
  const sway = 0.05 * Math.sin(time * 0.35); couple(1, 0.2 + sway, 0.17, 1.15, 2.1, 0.3); couple(0, -0.13 - sway * 1.4, 0.06, 1.75, 2.6, 0.15);
}
/** The night, through the window. */
function outside(c: Ink, view: View, { x, y, w, h }: { x: number; y: number; w: number; h: number }, m: number, slide: number, time: number) {
  const small: View = { W: w, H: h, full: h }, scale = h / 3.6; c.translate(x, y); const far = { m: scale, x: (v: number) => w * 0.5 + slide * 0.3 + (v + 1.72) * scale, y: (z: number) => h * 0.8 - (z - 1.45) * scale };
  sky(c, small, { x: 0, z: 0, m: scale }, time, 1, far);
}
/** The folds of a silk: light and shade that go over any color. */
let folds: HTMLCanvasElement | null = null;
function fold() { if (!folds) { folds = document.createElement("canvas"); folds.width = 96; folds.height = 1; const c = folds.getContext("2d")!; for (let i = 0; i < 96; i++) { const q = i / 95, v = 0.55 * Math.sin(q * 21) + 0.3 * Math.sin(q * 34 + 1) + 0.5 * Math.sin(q * 8.5 - 0.6), edge = Math.max(0, 1 - Math.min(q, 1 - q) * 14); c.fillStyle = v > 0 && edge < 0.5 ? `rgba(255,250,238,${(v * 0.26).toFixed(3)})` : `rgba(26,18,62,${Math.min(0.5, Math.abs(v) * 0.26 + edge * 0.22).toFixed(3)})`; c.fillRect(i, 0, 1, 1); } } return folds; }
/** Long silks in front of the window. The light comes down each one and leaves it dyed. */
function silks(c: Ink, camera: HallCamera, at: number, colors: string[], t: number, time: number) {
  const { m, X, Y } = camera, n = colors.length; if (!n) return;
  const w = Math.min(0.44, 1.75 / n) * m, gap = n > 1 ? Math.min(0.72 * m, (2.36 * m - w) / (n - 1)) : 0, top = Y(4.62), long = 3.6 * m, rows = 54, tall = long / rows;
  colors.forEach((color, i) => {
    const x0 = X(at) + (i - (n - 1) / 2) * gap, k = clamp((t - (i / n) * 0.62) / 0.36), cut = top + (long + 0.1 * m) * k;
    const middle = (q: number) => x0 + (Math.sin(q * 4.2 - time * 1.1 + i * 1.7) * 0.045 * q + Math.sin(q * 9 - time * 1.7 + i) * 0.012 * q) * m, half = (q: number) => (w / 2) * (0.86 + 0.14 * q + 0.05 * Math.sin(q * 6 + time * 0.9 + i));
    c.save(); c.fillStyle = "rgba(8,8,34,.34)"; c.beginPath(); for (let j = 0; j <= 12; j++) c.lineTo(middle(j / 12) - half(j / 12) + 0.06 * m, top + (long * j) / 12); for (let j = 12; j >= 0; j--) c.lineTo(middle(j / 12) + half(j / 12) + 0.07 * m, top + (long * j) / 12); c.fill(); c.restore();
    for (let j = 0; j < rows; j++) {
      const q = j / rows, y = top + long * q, h = tall + 0.7, x = middle(q) - half(q), W = half(q) * 2; c.fillStyle = y + tall / 2 < cut && k > 0 ? color : "#e4def2"; c.fillRect(x, y, W, h); c.drawImage(fold(), 0, 0, 96, 1, x, y, W, tall);
    }
    // The hem ends in a point, with a gold thread and a tassel.
    const x = middle(1) - half(1), W = half(1) * 2, low = top + long, tip = low + 0.16 * m; c.fillStyle = k >= 1 ? color : "#e4def2"; c.beginPath(); c.moveTo(x, low - 1); c.lineTo(x + W, low - 1); c.lineTo(x + W / 2, tip); c.closePath(); c.fill(); c.strokeStyle = "#d39a45"; c.lineWidth = 0.018 * m; c.lineCap = "round"; c.beginPath(); c.moveTo(x, low); c.lineTo(x + W / 2, tip); c.lineTo(x + W, low); c.stroke(); c.lineWidth = 0.035 * m; c.beginPath(); c.moveTo(x + W / 2, tip); c.lineTo(x + W / 2, tip + 0.09 * m); c.stroke();
    fade(c, middle(0) - half(0), top, half(0) * 2, 0.3 * m, [[0, 0.42], [1, 0]]);
    c.lineWidth = 0.03 * m; c.beginPath(); c.moveTo(middle(0) - half(0) - 0.03 * m, top); c.lineTo(middle(0) + half(0) + 0.03 * m, top); c.stroke();
    if (k > 0 && k < 1) { const q = clamp((cut - top) / long), at = middle(q), roll = random(60 + i), g = c.createLinearGradient(0, cut - 0.2 * m, 0, cut + 0.05 * m); g.addColorStop(0, "rgba(255,226,160,0)"); g.addColorStop(0.8, "rgba(255,236,190,.9)"); g.addColorStop(1, "rgba(255,226,160,0)"); c.fillStyle = g; c.fillRect(at - half(q), cut - 0.2 * m, half(q) * 2, 0.25 * m); c.save(); c.globalCompositeOperation = "lighter"; for (let j = 0; j < 30; j++) spark(c, at + (roll() - 0.5) * w * 1.8, cut - roll() * 0.5 * m, 0.035 * m * (0.4 + roll()), Math.abs(Math.sin(time * 5 + j))); spark(c, at, cut, 0.3 * m, 1); spark(c, at, cut, 0.36 * m, 1, true); c.restore(); }
  });
}
/** It rains envelopes, and they stay on the floor. */
function letters(c: Ink, camera: HallCamera, at: number, t: number, time: number, count: number) {
  const { m, X, Y } = camera, roll = random(count + 5), picture = pictures.sobre; if (!picture || t <= 0) return;
  for (let i = 0; i < count; i++) {
    const q = i / count, start = roll() * 0.5, size = lerp(0.34, 0.62, q) * (count < 9 ? 1.25 : 1) * m, side = (i + roll()) / count, far = lerp(-0.15, -1.05, q), landing = far, x = at + (((i * 0.618) % 1) - 0.5) * 3.1 + (side - 0.5) * 0.1, k = clamp((t - start) / 0.5), fall = k * k * (1.6 - 0.6 * k), drift = 0.3 * Math.sin(k * 5 + i) * (1 - k), s = lerp(5.4, landing, fall), turn = (roll() - 0.5) * 1.1 + (1 - k) * 3 * (roll() - 0.5), flip = k >= 1 ? 1 : Math.cos((1 - k) * (5 + 5 * roll())), lie = lerp(1, 0.5, part(k, 0.82, 1));
    if (k <= 0) { roll(); continue; }
    if (k > 0.7) { c.save(); c.globalAlpha = part(k, 0.7, 1) * 0.5; c.fillStyle = "#070822"; c.beginPath(); c.ellipse(X(x + drift), Y(landing - 0.03), size * 0.56, size * 0.14, 0, 0, TAU); c.fill(); c.restore(); }
    c.save(); c.translate(X(x + drift), Y(s)); c.scale(1, lie); c.rotate(turn); c.scale(Math.abs(flip) < 0.08 ? 0.08 : flip, 1); c.drawImage(picture, -size / 2, -size * 0.35, size, size * 0.703); if (flip < 0) { c.globalAlpha = 0.22; c.fillStyle = "#2a2460"; c.fillRect(-size * 0.47, -size * 0.32, size * 0.94, size * 0.64); } c.restore();
  }
  void time;
}
/** The gifts: the light leaves them on the floor. */
function pile(c: Ink, camera: HallCamera, at: number, t: number, time: number) {
  const { m, X, Y } = camera, k = part(t, 0.1, 0.8), w = 1.7 * m, h = w * (482 / 560), x = X(at) - w / 2, y = Y(-1.06) - h; if (k <= 0) return;
  c.save(); c.globalAlpha = k * 0.6; c.fillStyle = "#070822"; c.beginPath(); c.ellipse(X(at), Y(-0.98), w * 0.5, w * 0.1, 0, 0, TAU); c.fill(); c.restore();
  const picture = pictures.regalos, cut = 1 - k; if (picture) { c.save(); c.drawImage(picture, 0, picture.height * cut, picture.width, picture.height * k, x, y + h * cut, w, h * k); c.restore(); }
  if (k < 1) { const roll = random(9); c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < 80; i++) spark(c, x + roll() * w, y + h * cut + (roll() - 0.5) * 0.3 * m, 0.04 * m * (0.4 + roll()), Math.abs(Math.sin(time * 5 + i)), i % 6 === 0); c.restore(); }
}

/* ---------- the slipper ---------- */
/** `lift`: pixels that everything goes up. `answer`: seconds since the guest answered, and what. */
export function steps(c: Ink, view: View, near: number, time: number, lift = 0, answer: { at: number; coming: boolean } | null = null) {
  const { W, full } = view, wide = isWide(view), tall = lerp(wide ? 6.9 : 8.3, wide ? 6.3 : 7.7, near), m = Math.max(full / tall, W / 10.6), camera: Camera = { x: 0, z: (wide ? 4.45 : 4.75 - 0.75 * clamp((660 - view.H) / 110)) - (full / 2 + lift) / m, m }, top = place(view, camera, 0, 3.32)[1], size = (wide ? 0.62 : 0.72) * m;
  sky(c, view, camera, time, 1, { m: size, x: (x) => W * (wide ? 0.5 : 0.5) + (x + 1.62) * size, y: (z) => top - (z - 2.02) * size });
  const [x, y] = place(view, camera, -5.3375, 4.67), bottom = y + 6.1 * m; if (bottom < full) { c.fillStyle = "#090a26"; c.fillRect(0, bottom - 2, W, full - bottom + 2); }
  c.fillStyle = "#26245c"; c.fillRect(0, top + 0.5 * m, W, Math.max(0, bottom - top - 0.5 * m)); image(c, "escalera", x, y, 10.675 * m, 6.1 * m); fade(c, 0, bottom - 1.5 * m, W, 1.5 * m + 1, [[0, 0], [1, 1]], "9,10,38");
  for (const [lx, lz, r] of [[-3.48, 2.38, 1], [3.48, 2.38, 1], [-2.63, 3.66, 0.8], [2.65, 3.66, 0.8], [-2.17, 4.32, 0.6], [2.18, 4.32, 0.6]] as const) { const [X, Y] = place(view, camera, lx, lz); glow(c, X, Y, r * m, "255,196,120", 0.42 + 0.05 * Math.sin(time * 2.4 + lx)); }
  const [sx, sy] = place(view, camera, -0.02, 1.0), t = answer ? clamp(answer.at / 2.6) : 0, joy = answer?.coming ? part(answer.at, 0, 0.9) : 0, sad = answer && !answer.coming ? part(answer.at, 0, 1.2) : 0;
  glow(c, sx, sy, (1.5 + 1.1 * joy) * m, joy ? "255,220,150" : "190,214,255", 0.24 + 0.05 * Math.sin(time * 1.3) + 0.4 * joy - 0.12 * sad);
  twinkles(c, view, camera, -0.02, 1.0, 1.9, 1.3, 19, time, 1 - 0.7 * sad); twinkles(c, view, camera, 0.3, 0.9, 1.4, 0.9, 23, time * 1.2, 1 - 0.7 * sad);
  if (answer?.coming) { const roll = random(71); c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < 240; i++) { const late = roll() * 0.5, q = clamp((t - late) / 0.5), a = roll() * TAU + q * 5, r = (0.2 + roll() * 1.4) * Math.sin(q * Math.PI * 0.6), up = q * (1.5 + roll() * 3); if (q > 0 && q < 1) spark(c, sx + r * Math.cos(a) * m, sy - up * m + r * 0.3 * Math.sin(a) * m, m * (0.03 + 0.07 * roll()), Math.sin(q * Math.PI), i % 4 === 0); } c.restore(); }
  sprinkle(c, view, time);
}
export { NIGHT };

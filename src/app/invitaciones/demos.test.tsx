import { text } from "node:stream/consumers";
import { prerenderToNodeStream } from "react-dom/static";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const demos = {
  "luz-de-gracia": () => import("./luz-de-gracia/demo/page"), "cuento-de-hadas": () => import("./cuento-de-hadas/demo/page"), "vino-editorial": () => import("./vino-editorial/demo/page"),
  "hilo-azul": () => import("./hilo-azul/demo/page"), vitral: () => import("./vitral/demo/page"), "jardin-de-papel": () => import("./jardin-de-papel/demo/page"), "dalia-coral": () => import("./dalia-coral/demo/page"), olivo: () => import("./olivo/demo/page"), "noche-encantada": () => import("./noche-encantada/demo/page"), azahar: () => import("./azahar/demo/page"),
};

describe("public demos", () => {
  it.each(Object.entries(demos))("%s closes with the signature that a sold one has", async (_slug, load) => {
    const { default: Demo } = await load();
    const { prelude } = await prerenderToNodeStream(await Demo());
    expect((await text(prelude)).match(/data-signature=""/g)).toHaveLength(1);
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const demos = {
  "luz-de-gracia": () => import("./luz-de-gracia/demo/page"), "cuento-de-hadas": () => import("./cuento-de-hadas/demo/page"), "vino-editorial": () => import("./vino-editorial/demo/page"),
  "hilo-azul": () => import("./hilo-azul/demo/page"), vitral: () => import("./vitral/demo/page"), "jardin-de-papel": () => import("./jardin-de-papel/demo/page"), "dalia-coral": () => import("./dalia-coral/demo/page"), olivo: () => import("./olivo/demo/page"),
};

describe("public demos", () => {
  it.each(Object.entries(demos))("%s closes with the signature that a sold one has", async (_slug, load) => {
    const { default: Demo } = await load();
    expect(renderToStaticMarkup(await Demo()).match(/data-signature=""/g)).toHaveLength(1);
  });
});

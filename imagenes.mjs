import { emit, jpg } from "./lib.mjs"; import { readdirSync } from "node:fs";
for (const f of readdirSync("test-results", { recursive: true })) if (/(azahar|olivo)-.*\.png$|test-failed.*png$/.test(f)) emit(f.split("/").pop().replace(".png", "") + (Math.random() * 1e3 | 0), await jpg("test-results/" + f, 900));

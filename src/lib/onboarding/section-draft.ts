import type { AnswersTree, FormField } from "./types";
import { extractMapsUrl } from "@/lib/forms/maps";
import { completePhone } from "@/lib/forms/phone";

/** Unsaved answers by section. They only hold while the server revision is the same. */
export type SectionDrafts = Record<string, AnswersTree>;
type Stored = { revision: number; sections: SectionDrafts };

/** Some in-app browsers block localStorage: going back must work there too. */
const memory = new Map<string, string>();
const storageKey = (id: string) => `novi:borrador:${id}`;

function load(id: string): string | null {
  const kept = memory.get(id);
  if (kept !== undefined) return kept;
  try { return localStorage.getItem(storageKey(id)); } catch { return null; }
}

export function readDrafts(id: string, revision: number): SectionDrafts {
  try {
    const stored = JSON.parse(load(id) ?? "null") as Stored | null;
    if (!stored || stored.revision !== revision || typeof stored.sections !== "object" || !stored.sections) return {};
    return Object.fromEntries(Object.entries(stored.sections).map(([section, values]) => [section, Object.fromEntries(
      Object.entries(values ?? {}).filter(([, value]) => typeof value === "string" || typeof value === "boolean"),
    )]));
  } catch { return {}; }
}

export function writeDrafts(id: string, revision: number, sections: SectionDrafts): void {
  const empty = Object.keys(sections).length === 0;
  const value = JSON.stringify({ revision, sections } satisfies Stored);
  if (empty) memory.delete(id); else memory.set(id, value);
  try {
    if (empty) localStorage.removeItem(storageKey(id)); else localStorage.setItem(storageKey(id), value);
  } catch { /* Kept in memory for this visit. */ }
}

/** Completes what a person usually leaves out: the country code, or the text around a map link. */
export function tidyAnswer(field: FormField, value: unknown): unknown {
  if (typeof value !== "string") return value;
  if (field.control === "phone") return completePhone(value) ?? value;
  if (field.control === "maps") return extractMapsUrl(value);
  return value;
}

import type { AnswersTree } from "@/lib/onboarding/types";
import { validateProductionAnswers } from "@/lib/onboarding/production";
import type { CompileLuzInput } from "./compile";

/** Project-owned answers are the only factual source; no template defaults. */
export function luzFactsFromAnswers(answers: AnswersTree): CompileLuzInput["facts"] {
  const issues = validateProductionAnswers("first-communion", [], answers);
  if (issues.length) throw new Error(issues[0].message);
  const value = (key: string) => typeof answers[key] === "string" ? (answers[key] as string).trim() : "";
  const moment = (kind: "ceremony" | "reception") => ({
    date: value(`${kind}Date`), time: value(`${kind}Time`),
    venueName: value(`${kind}Venue`), address: value(`${kind}Address`),
    ...(value(`${kind}MapsUrl`) ? { map: { provider: "google-maps" as const, href: value(`${kind}MapsUrl`) } } : {}),
  });
  return {
    protagonist: value("celebrant"),
    ...(value("rsvpPhone") ? { rsvpPhone: value("rsvpPhone") } : {}),
    ...(value("parents") ? { hosts: value("parents") } : {}),
    ...(value("message") ? { message: value("message") } : {}),
    ...(value("godparents") ? { note: `Padrinos: ${value("godparents")}` } : {}),
    ...(answers.celebrationMoments !== "reception" ? { ceremony: moment("ceremony") } : {}),
    ...(answers.celebrationMoments !== "ceremony" ? { reception: moment("reception") } : {}),
  };
}

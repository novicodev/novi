import { resolveFormDefinition } from "./filter";
import { evaluateRoute } from "./graph";
import { getEventFormDefinition } from "./registry";
import { formatLongDate, formatShortTime } from "@/lib/forms/wheel";
import type { AnswersTree, FormField } from "./types";

export type AnswerSummarySection = { id: string; label: string; rows: { id: string; label: string; value: string; state: "received" | "pending" | "absent" }[] };

function labelAnswer(field: FormField | undefined, value: string | boolean): string {
  if (typeof value === "boolean") return value ? "Sí" : "No";
  const options = new Map(field?.options?.map((option) => [option.value, option.label]));
  return field?.control === "color-choice" || field?.control === "picture-choice"
    ? value.split("|").map((item) => options.get(item) ?? item).join(", ")
    : options.get(value) ?? value;
}

/** What the client reads back: option names, long dates and 12-hour times. */
export function readableAnswer(field: FormField, value: string | boolean): string {
  const text = typeof value === "string" && (field.control === "date" ? formatLongDate(value) : field.control === "time" ? formatShortTime(value) : "");
  return text ? text[0].toUpperCase() + text.slice(1) : labelAnswer(field, value);
}

/** Read-only: preserve recorded historical answers, while only current reachable
 * questions can be pending. Never infer completion from project lifecycle. */
export function summarizeAnswers(eventType: string, answers: AnswersTree, capabilities: string[], catalogDesignId?: string | null): AnswerSummarySection[] {
  const definition = resolveFormDefinition(eventType, capabilities, catalogDesignId);
  const reachable = new Set(evaluateRoute(definition, answers).reachableFieldIds);
  const historical = getEventFormDefinition(eventType);
  const seen = new Set<string>();
  const sections: AnswerSummarySection[] = historical.sections.map((section) => ({
    id: section.id, label: section.label,
    rows: section.fields.flatMap<AnswerSummarySection["rows"][number]>((field) => {
      seen.add(field.id);
      const value = answers[field.id];
      if (value !== undefined && value !== "") return [{ id: field.id, label: field.label, value: labelAnswer(field, value), state: "received" as const }];
      if (!reachable.has(field.id)) return [];
      return [{ id: field.id, label: field.label, value: field.required ? "Pendiente de respuesta" : "Sin respuesta registrada", state: field.required ? "pending" as const : "absent" as const }];
    }),
  }));
  const remaining = Object.entries(answers).filter(([id, value]) => !seen.has(id) && value !== "");
  if (remaining.length) sections.push({ id: "historical", label: "Otros datos registrados", rows: remaining.map(([id, value]) => ({ id, label: id, value: labelAnswer(undefined, value), state: "received" })) });
  return sections.filter((section) => section.rows.length > 0);
}

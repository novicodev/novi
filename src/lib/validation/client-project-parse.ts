export type ParsedClientProjectFormData = {
  customer?: unknown;
  packageId?: string;
  templateId?: string;
  answers?: unknown;
  brief?: unknown;
  idempotencyKey?: string;
  honeypot?: string;
  files?: File[];
  error?: string;
  code?: string;
};

function safeJsonParse(value: string | null, label: string): { data?: unknown; error?: string } {
  if (value === null) return { error: `${label} missing` };
  try {
    return { data: JSON.parse(value) };
  } catch {
    return { error: `${label} invalid json` };
  }
}

export function parseCreateClientProjectFormData(formData: FormData): ParsedClientProjectFormData {
  const customerRaw = formData.get("customer");
  const packageId = formData.get("packageId") as string | null;
  const templateId = formData.get("templateId") as string | null;
  const answersRaw = formData.get("answers");
  const briefRaw = formData.get("brief");
  const idempotencyKey = formData.get("idempotencyKey") as string | null;
  const honeypot = (formData.get("honeypot") as string | null) ?? "";

  if (typeof customerRaw === "string") {
    const p = safeJsonParse(customerRaw, "customer");
    if (p.error) return { error: p.error, code: "VALIDATION_ERROR" };
    const aRaw = typeof answersRaw === "string" ? answersRaw : null;
    const aParsed = safeJsonParse(aRaw, "answers");
    if (aParsed.error) return { error: aParsed.error, code: "VALIDATION_ERROR" };
    const bRaw = typeof briefRaw === "string" ? briefRaw : null;
    const bParsed = safeJsonParse(bRaw, "brief");
    if (bParsed.error) return { error: bParsed.error, code: "VALIDATION_ERROR" };

    const files: File[] = [];
    for (const v of formData.getAll("files")) {
      if (typeof File !== "undefined" && v instanceof File) files.push(v as File);
      else if (typeof Blob !== "undefined" && v instanceof Blob) {
        const blob = v as Blob & { name?: string };
        files.push(blob as unknown as File);
      }
    }

    return {
      customer: p.data,
      packageId: packageId ?? undefined,
      templateId: templateId ?? undefined,
      answers: aParsed.data,
      brief: bParsed.data,
      idempotencyKey: idempotencyKey ?? undefined,
      honeypot,
      files,
    };
  }

  if (customerRaw !== null) {
    return { error: "customer invalid json", code: "VALIDATION_ERROR" };
  }
  return { error: "customer missing", code: "VALIDATION_ERROR" };
}

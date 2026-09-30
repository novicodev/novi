import { afterAll, describe, expect, it, vi } from "vitest";
import { createProjectDraft } from "../../src/lib/actions/events";
import { resolveServerOnboardingAnswers } from "../../src/lib/onboarding/correction";
import { resolveFormDefinition } from "../../src/lib/onboarding/filter";
import { loadTestEnv } from "../helpers/test-env";
import { serviceClient } from "./helpers";

describe("registered onboarding graph integration", () => {
  vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "integration-only-secret-with-enough-entropy");
  const env = loadTestEnv();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", env.NEXT_PUBLIC_SUPABASE_URL);
  vi.stubEnv("SUPABASE_SECRET_KEY", env.SUPABASE_SECRET_KEY);

  afterAll(() => vi.unstubAllEnvs());

  it("re-resolves the real boda graph and rejects a stale branch answer", () => {
    const definition = resolveFormDefinition("boda", []);

    expect(resolveServerOnboardingAnswers({
      definition,
      answers: { guestCount: "120", largePartyNotes: "Salón principal" },
      definitionVersion: 1,
    }).route.path).toEqual(["contact", "essentials", "logistics", "large-party", "story", "details", "review"]);

    expect(() => resolveServerOnboardingAnswers({
      definition,
      answers: { guestCount: "20", largePartyNotes: "stale" },
      definitionVersion: 1,
    })).toThrow(/unreachable/i);
  });

  it("submits the intimate branch through the production action and persists only reachable answers", async () => {
    const service = serviceClient();
    const packageRow = await service.from("packages").select("id").eq("slug", "basico").single();
    const templateRow = await service.from("templates").select("id").eq("slug", "basic-event").single();
    expect(packageRow.error).toBeNull();
    expect(templateRow.error).toBeNull();

    const result = await createProjectDraft({
      customer: { name: `Branch integration ${Date.now()}`, email: `branch-${Date.now()}@example.com`, phone: "+5491100000000" },
      packageId: packageRow.data!.id,
      templateId: templateRow.data!.id,
      answers: {
        type: "boda",
        coupleNames: "Ana y Luis",
        date: "2030-06-15",
        guestCount: "50",
        intimatePartyNotes: "Una reunión familiar",
      },
      definitionVersion: 1,
      idempotencyKey: `branch-intimate-${Date.now()}`,
    });

    expect(result.success, JSON.stringify(result)).toBe(true);
    if (!result.success) return;
    const event = await service.from("events").select("form_answers").eq("project_id", result.data.projectId).single();
    expect(event.error).toBeNull();
    expect(event.data!.form_answers).toMatchObject({ guestCount: "50", intimatePartyNotes: "Una reunión familiar" });
    expect(event.data!.form_answers).not.toHaveProperty("largePartyNotes");
  });

  it("rejects a tampered final payload with an answer from the abandoned branch before the RPC", async () => {
    const service = serviceClient();
    const packageRow = await service.from("packages").select("id").eq("slug", "basico").single();
    const templateRow = await service.from("templates").select("id").eq("slug", "basic-event").single();
    expect(packageRow.error).toBeNull();
    expect(templateRow.error).toBeNull();
    const email = `tampered-${Date.now()}@example.com`;

    const result = await createProjectDraft({
      customer: { name: "Tampered branch", email, phone: "+5491100000000" },
      packageId: packageRow.data!.id,
      templateId: templateRow.data!.id,
      activePath: ["contact", "essentials", "logistics", "large-party", "story", "details", "review"],
      answers: {
        type: "boda",
        coupleNames: "Ana y Luis",
        date: "2030-06-15",
        guestCount: "50",
        largePartyNotes: "forged branch data",
      },
      definitionVersion: 1,
      idempotencyKey: `branch-tampered-${Date.now()}`,
    });

    expect(result).toMatchObject({ success: false, code: "INVALID_ROUTE" });
    const customers = await service.from("customers").select("id").eq("email", email);
    expect(customers.data).toEqual([]);
  });
});
vi.mock("server-only", () => ({}));

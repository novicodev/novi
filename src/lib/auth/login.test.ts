import { describe, expect, it } from "vitest";
import { getLoginErrorMessage } from "./login";

describe("getLoginErrorMessage", () => {
  it("returns the same generic message for provider errors", () => {
    expect(getLoginErrorMessage(new Error("invalid login credentials"))).toBe(
      "No pudimos iniciar sesión. Revisa tu correo y contraseña.",
    );
  });

  it("does not expose arbitrary provider or configuration details", () => {
    const secret = "SUPABASE_SERVICE_ROLE_KEY=do-not-leak";
    expect(getLoginErrorMessage(secret)).not.toContain(secret);
    expect(getLoginErrorMessage(secret)).toBe(
      "No pudimos iniciar sesión. Revisa tu correo y contraseña.",
    );
  });
});

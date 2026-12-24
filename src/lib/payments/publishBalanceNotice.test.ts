import { describe, expect, it } from "vitest";
import { publishBalanceNotice } from "./publishBalanceNotice";

describe("publishBalanceNotice", () => {
  it("names the amount still due", () => {
    expect(publishBalanceNotice({ balance: 45000 })).toMatch(/Saldo pendiente: \$\s?45\.000\./);
  });

  it("stays silent when nothing is due or no total was agreed", () => {
    expect(publishBalanceNotice({ balance: 0 })).toBeNull();
    expect(publishBalanceNotice({ balance: null })).toBeNull();
  });

  it("says so when the balance could not be read", () => {
    expect(publishBalanceNotice(null)).toContain("No pudimos verificar el saldo");
  });
});

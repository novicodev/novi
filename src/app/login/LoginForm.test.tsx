import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { LoginForm } from "./LoginForm";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

describe("LoginForm", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders password sign-in fields and a generic error region", () => {
    const html = renderToStaticMarkup(<LoginForm />);

    expect(html).toContain('type="email"');
    expect(html).toContain('type="password"');
    expect(html).toContain("Iniciar sesión");
    expect(html).toContain('role="alert"');
  });
});

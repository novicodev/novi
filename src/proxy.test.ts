import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy, config } from "./proxy";
import { updateSession } from "@/lib/supabase/middleware";

vi.mock("@/lib/supabase/middleware", () => ({
  updateSession: vi.fn(async (request: NextRequest) => request),
}));

describe("Next.js proxy", () => {
  it("refreshes Supabase sessions through the shared updater", async () => {
    const request = new NextRequest("http://localhost:3000/admin/projects");

    await proxy(request);

    expect(updateSession).toHaveBeenCalledWith(request);
  });

  it("runs for application routes while excluding static assets", () => {
    expect(config.matcher).toEqual([
      "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    ]);
  });
});

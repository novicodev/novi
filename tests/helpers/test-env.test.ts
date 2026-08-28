import { describe, it, expect, vi } from "vitest";
import {
  GuardError,
  TEST_ENV_FILE,
  isLocalSupabaseUrl,
  parseEnvFile,
  loadTestEnv,
  assertLocalNoviStack,
} from "./test-env";

const LOCAL_ENV = {
  SUPABASE_URL: "http://127.0.0.1:55321",
  SUPABASE_ANON_KEY: "local-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "local-service-role-key",
  TEST_ADMIN_EMAIL: "admin@novi.test",
  TEST_ADMIN_PASSWORD: "novi-test-admin-password",
  BASE_URL: "http://127.0.0.1:3100",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local",
  SUPABASE_SECRET_KEY: "local-secret-key",
  SERVICE_REQUEST_HMAC_SECRET: "local-hmac-secret",
};

type Route = { match: (url: string) => boolean; status: number; body: unknown };

/** House-style fake: plain route table instead of network. */
function fetchStub(routes: Route[]) {
  return vi.fn(async (input: string | URL | Request) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const route = routes.find((r) => r.match(url));
    if (!route) throw new Error(`fetchStub: no route for ${url}`);
    return new Response(JSON.stringify(route.body), {
      status: route.status,
      headers: { "content-type": "application/json" },
    });
  });
}

const NOVI_STACK_ROUTES: Route[] = [
  {
    match: (u) => u.includes("/rest/v1/service_requests"),
    status: 200,
    body: [],
  },
  {
    match: (u) => u.includes("/storage/v1/bucket"),
    status: 200,
    body: [{ id: "invitation-assets", name: "invitation-assets", public: true }],
  },
];

/**
 * Fresh local stacks (current Supabase CLI) no longer auto-grant table
 * privileges, so the service-key read answers 403/42501 even on the REAL
 * novi stack. A foreign stack answers 404/PGRST205 instead. Live-probed.
 */
const NOVI_UNGRANTED_ROUTES: Route[] = [
  {
    match: (u) => u.includes("/rest/v1/service_requests"),
    status: 403,
    body: { code: "42501", message: "permission denied for table service_requests" },
  },
  NOVI_STACK_ROUTES[1],
];

function expectGuardError(err: unknown, check: string) {
  expect(err).toBeInstanceOf(GuardError);
  const guardErr = err as GuardError;
  expect(guardErr.check).toBe(check);
  expect(guardErr.message.length).toBeGreaterThan(0);
}

describe("isLocalSupabaseUrl", () => {
  it("accepts loopback hosts (127.0.0.1, localhost, ::1)", () => {
    expect(isLocalSupabaseUrl("http://127.0.0.1:55321")).toBe(true);
    expect(isLocalSupabaseUrl("http://localhost:54321")).toBe(true);
    expect(isLocalSupabaseUrl("http://[::1]:55321")).toBe(true);
  });

  it("rejects hosted or malformed URLs", () => {
    expect(isLocalSupabaseUrl("https://hidrohuertos-app.supabase.co")).toBe(false);
    expect(isLocalSupabaseUrl("https://example.com/rest/v1")).toBe(false);
    expect(isLocalSupabaseUrl("not-a-url")).toBe(false);
    expect(isLocalSupabaseUrl("")).toBe(false);
  });
});

describe("assertLocalNoviStack", () => {
  it("allows operating when the local novi markers respond", async () => {
    const fetchFn = fetchStub(NOVI_STACK_ROUTES);
    await expect(
      assertLocalNoviStack(LOCAL_ENV, { fetch: fetchFn }),
    ).resolves.toBeUndefined();
    // Both identity probes ran against the configured stack.
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("accepts permission-denied (42501) as proof the novi table exists", async () => {
    const fetchFn = fetchStub(NOVI_UNGRANTED_ROUTES);
    await expect(
      assertLocalNoviStack(LOCAL_ENV, { fetch: fetchFn }),
    ).resolves.toBeUndefined();
  });

  it("aborts when a 403 carries a different code (not our marker)", async () => {
    const fetchFn = fetchStub([
      {
        match: () => true,
        status: 403,
        body: { code: "PGRST301", message: "JWT expired" },
      },
    ]);
    const err = await assertLocalNoviStack(LOCAL_ENV, { fetch: fetchFn }).then(
      () => null,
      (e) => e,
    );
    expectGuardError(err, "service_requests");
  });

  it("aborts a transport failure with an accurate message (not 'foreign project')", async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const err = await assertLocalNoviStack(LOCAL_ENV, { fetch: fetchFn }).then(
      () => null,
      (e) => e,
    );
    expectGuardError(err, "connection");
    expect((err as GuardError).message).not.toContain("foreign project");
    expect((err as GuardError).message).toMatch(/reach|connection|up\b/i);
  });

  it("rejects a hosted URL even when the stack would answer 42501 (host check first)", async () => {
    const fetchFn = fetchStub([
      {
        match: () => true,
        status: 403,
        body: { code: "42501", message: "permission denied" },
      },
    ]);
    const hosted = { ...LOCAL_ENV, SUPABASE_URL: "https://novi-prod.supabase.co" };
    const err = await assertLocalNoviStack(hosted, { fetch: fetchFn }).then(
      () => null,
      (e) => e,
    );
    expectGuardError(err, "local-host");
    // The identity probe never ran — host check precedes any request.
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("aborts when the bucket endpoint answers 200 with a non-array body", async () => {
    const fetchFn = fetchStub([
      {
        match: (u) => u.includes("/rest/v1/service_requests"),
        status: 200,
        body: [],
      },
      {
        match: (u) => u.includes("/storage/v1/bucket"),
        status: 200,
        body: { message: "unexpected object payload" },
      },
    ]);
    const err = await assertLocalNoviStack(LOCAL_ENV, { fetch: fetchFn }).then(
      () => null,
      (e) => e,
    );
    expectGuardError(err, "invitation-assets");
  });

  it("aborts writes when service_requests is missing (foreign local stack)", async () => {
    const fetchFn = fetchStub([
      { match: () => true, status: 404, body: { message: "relation not found" } },
    ]);
    const err = await assertLocalNoviStack(LOCAL_ENV, { fetch: fetchFn }).then(
      () => null,
      (e) => e,
    );
    expectGuardError(err, "service_requests");
    expect((err as GuardError).message).toContain("service_requests");
  });

  it("aborts writes when the invitation-assets bucket is missing", async () => {
    const fetchFn = fetchStub([
      {
        match: (u) => u.includes("/rest/v1/service_requests"),
        status: 200,
        body: [],
      },
      {
        match: (u) => u.includes("/storage/v1/bucket"),
        status: 200,
        body: [{ id: "some-other-bucket", name: "some-other-bucket" }],
      },
    ]);
    const err = await assertLocalNoviStack(LOCAL_ENV, { fetch: fetchFn }).then(
      () => null,
      (e) => e,
    );
    expectGuardError(err, "invitation-assets");
    expect((err as GuardError).message).toContain("invitation-assets");
  });

  it("aborts non-local URLs before sending any request", async () => {
    const fetchFn = fetchStub([]);
    const hosted = { ...LOCAL_ENV, SUPABASE_URL: "https://novi-prod.supabase.co" };
    const err = await assertLocalNoviStack(hosted, { fetch: fetchFn }).then(
      () => null,
      (e) => e,
    );
    expectGuardError(err, "local-host");
    // Nothing was sent anywhere — the hosted project is never contacted.
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("aborts a transport failure with an accurate message (not 'foreign project')", async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const err = await assertLocalNoviStack(LOCAL_ENV, { fetch: fetchFn }).then(
      () => null,
      (e) => e,
    );
    expectGuardError(err, "connection");
    expect((err as GuardError).message).not.toContain("foreign project");
    expect((err as GuardError).message).toMatch(/reach|connection|up\b/i);
  });
});

describe("parseEnvFile", () => {
  it("parses KEY=VALUE pairs, skipping comments and blank lines", () => {
    const contents = [
      "# a comment",
      "",
      "SUPABASE_URL=http://127.0.0.1:55321",
      "  TEST_ADMIN_EMAIL=admin@novi.test  ",
      'BASE_URL="http://127.0.0.1:3100"',
    ].join("\n");
    expect(parseEnvFile(contents)).toEqual({
      SUPABASE_URL: "http://127.0.0.1:55321",
      TEST_ADMIN_EMAIL: "admin@novi.test",
      BASE_URL: "http://127.0.0.1:3100",
    });
  });

  it("keeps values containing '=' intact", () => {
    expect(parseEnvFile("TOKEN=a=b=c")).toEqual({ TOKEN: "a=b=c" });
  });
});

describe("loadTestEnv", () => {
  it("reads ONLY .env.test.local — never .env.local", () => {
    const readFile = vi.fn((path: string) => {
      if (path.endsWith(TEST_ENV_FILE)) {
        return Object.entries(LOCAL_ENV)
          .map(([k, v]) => `${k}=${v}`)
          .join("\n");
      }
      throw new Error(`unexpected read: ${path}`);
    });
    const env = loadTestEnv({ rootDir: "/repo", readFile });
    expect(env).toEqual(LOCAL_ENV);
    expect(readFile).toHaveBeenCalledTimes(1);
    expect(readFile).toHaveBeenCalledWith("/repo/.env.test.local");
  });

  it("aborts when .env.test.local is missing", () => {
    const readFile = vi.fn(() => {
      const err = new Error("ENOENT") as NodeJS.ErrnoException;
      err.code = "ENOENT";
      throw err;
    });
    try {
      loadTestEnv({ rootDir: "/repo", readFile });
      expect.unreachable("expected GuardError");
    } catch (err) {
      expectGuardError(err, "missing-file");
    }
  });

  it("aborts when required variables are absent", () => {
    const readFile = vi.fn((path: string) =>
      path.endsWith(TEST_ENV_FILE) ? "SUPABASE_URL=http://127.0.0.1:55321\n" : "",
    );
    try {
      loadTestEnv({ rootDir: "/repo", readFile });
      expect.unreachable("expected GuardError");
    } catch (err) {
      expectGuardError(err, "incomplete-env");
      expect((err as GuardError).message).toContain("TEST_ADMIN_PASSWORD");
    }
  });
});

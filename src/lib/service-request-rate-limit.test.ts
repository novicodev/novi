import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20260824000004_service_request_rate_limit.sql"), "utf8");

describe("service request distributed rate limit migration", () => {
  it("stores only hashed fingerprints and exposes an atomic service-role RPC", () => {
    expect(migration).toContain("create table if not exists public.service_request_rate_limits");
    expect(migration).toContain("fingerprint_hash text primary key");
    expect(migration).toContain("consume_service_request_rate_limit");
    expect(migration).toContain("security definer");
    expect(migration).toContain("grant execute on function public.consume_service_request_rate_limit");
    expect(migration).toContain("to service_role");
    expect(migration).not.toContain("contact_value");
    expect(migration).not.toContain("ip_address");
  });
  it("retains rate-limit evidence for a bounded operational window", () => {
    expect(migration).toContain("rate_limit_retention_days");
    expect(migration).toContain("delete from public.service_request_rate_limits");
  });
});

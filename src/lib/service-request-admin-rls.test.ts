import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const migrationPath = new URL("../../supabase/migrations/20260824000003_grant_service_request_admin_access.sql", import.meta.url);
const anonymousBoundaryMigrationPath = new URL(
  "../../supabase/migrations/20260824000005_close_service_request_anonymous_insert.sql",
  import.meta.url,
);

describe("service_requests admin access migration", () => {
  it("grants authenticated admins the privileges required by the inbox", async () => {
    const sql = await readFile(migrationPath, "utf8");

    expect(sql).toMatch(/grant\s+select,\s*update\s+on\s+public\.service_requests\s+to\s+authenticated/i);
    expect(sql).toMatch(/create policy\s+"service_requests authenticated select"[\s\S]*?for select\s+to authenticated[\s\S]*?app_metadata[\s\S]*?role[\s\S]*?admin/i);
    expect(sql).toMatch(/create policy\s+"service_requests authenticated update"[\s\S]*?for update\s+to authenticated[\s\S]*?app_metadata[\s\S]*?role[\s\S]*?admin/i);
  });

  it("keeps anonymous reads/mutations and authenticated deletes closed", async () => {
    const sql = await readFile(migrationPath, "utf8");

    expect(sql).toMatch(/revoke\s+select,\s*update,\s*delete\s+on\s+public\.service_requests\s+from\s+anon/i);
    expect(sql).toMatch(/revoke\s+insert,\s*delete\s+on\s+public\.service_requests\s+from\s+authenticated/i);
    expect(sql).toMatch(/grant\s+insert\s*\([\s\S]*?source\)\s+on\s+public\.service_requests\s+to\s+service_role/i);
    expect(sql).not.toMatch(/create policy\s+"service_requests anon/i);
  });

  it("closes the remote anonymous insert drift while preserving the service-role intake grant", async () => {
    const sql = await readFile(anonymousBoundaryMigrationPath, "utf8");

    expect(sql).toMatch(/revoke\s+insert\s+on\s+public\.service_requests\s+from\s+anon/i);
    expect(sql).toMatch(
      /revoke\s+insert\s*\([\s\S]*?updated_at\)\s+on\s+public\.service_requests\s+from\s+anon/i,
    );
    expect(sql).toMatch(/drop policy\s+if exists\s+"service_requests anonymous validated insert"\s+on\s+public\.service_requests/i);
    expect(sql).toMatch(
      /grant\s+insert\s*\([\s\S]*?source\)\s+on\s+public\.service_requests\s+to\s+service_role/i,
    );
  });

  it("does not remove the existing authenticated admin policies", async () => {
    const sql = await readFile(anonymousBoundaryMigrationPath, "utf8");
    const adminMigration = await readFile(migrationPath, "utf8");

    expect(sql).not.toMatch(/drop policy[\s\S]*service_requests authenticated (select|update)/i);
    expect(adminMigration).toMatch(/create policy\s+"service_requests authenticated select"/i);
    expect(adminMigration).toMatch(/create policy\s+"service_requests authenticated update"/i);
  });
});

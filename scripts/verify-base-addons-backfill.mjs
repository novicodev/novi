// LOCAL ONLY: fixtures before migration, equivalence/grants after migration.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const [mode, workdir, snapshot] = process.argv.slice(2);
assert(["before", "after"].includes(mode) && workdir && snapshot,
  "Usage: node scripts/verify-base-addons-backfill.mjs before|after LOCAL_WORKDIR SNAPSHOT_FILE");
const status = JSON.parse(execFileSync("supabase", ["status", "--output", "json", "--workdir", workdir], { encoding: "utf8", stdio: "pipe" }));
const url = new URL(status.DB_URL);
assert(["localhost", "127.0.0.1", "::1"].includes(url.hostname) && /^553\d\d$/.test(url.port), "Local 553xx database required");
function sql(query) {
  return execFileSync("psql", [status.DB_URL, "-At", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const snapshotQuery = `select jsonb_build_object('slug',p.slug,'package',p.package_id,'template',p.template_id,'answers',e.form_answers,'access',a.token_hash) from public.projects p join public.events e on e.project_id=p.id join public.project_onboarding_access a on a.project_id=p.id where p.slug like 'fixture-%' order by p.slug`;
if (mode === "before") {
  assert.equal(sql("select count(*) from public.projects where slug like 'fixture-%'"), "0", "Use an empty isolated stack");
  sql(readFileSync(new URL("../tests/fixtures/base-addons-legacy-before.sql", import.meta.url), "utf8"));
  writeFileSync(snapshot, sql(snapshotQuery));
  console.log("Snapshot of seven fictional historical projects saved locally.");
} else {
  assert.equal(sql(snapshotQuery), readFileSync(snapshot, "utf8").trim(), "Historical facts, package/template and access changed");
  const grants = sql(`select p.slug||':'||coalesce(string_agg(g.entitlement,',' order by g.entitlement),'') from public.projects p left join public.project_entitlement_grants g on g.project_id=p.id where p.slug like 'fixture-%' group by p.slug order by p.slug`);
  assert.equal(grants, ["catalina", "kelly", "martha", "mary", "sara", "test-one", "test-two"].map((name) => `fixture-${name}:${["catalina", "kelly", "mary", "sara"].includes(name) ? "guestManagement,noviRsvp" : ""}`).join("\n"));
  assert.equal(sql("select count(*) from public.projects where slug like 'fixture-%' and public.onboarding_commercial_ready(id)"), "7");
  assert.equal(sql("select count(*) from public.project_payments pay join public.projects p on p.id=pay.project_id where p.slug like 'fixture-%'"), "0");
  assert.equal(sql("select public.guest_management_allowed(slug) from public.organizer_accounts where slug='fixture-maria-jose' and project_id is null"), "t");
  assert.equal(sql("select count(*) from public.projects where slug in ('fixture-catalina','fixture-sara','fixture-mary','fixture-kelly') and public.private_guest_management_allowed(slug)"), "4");
  console.log("PASS: seven unchanged legacy projects, four evidenced grant pairs, zero fabricated payments, independent organizer preserved.");
}

import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";
import { testEnv } from "./helpers";

it("#61 denies non-API privileges and makes new postgres objects opt-in", () => {
  const status = JSON.parse(execFileSync("supabase", ["status", "-o", "json",
    ...(process.env.NOVI_TEST_SUPABASE_WORKDIR ? ["--workdir", process.env.NOVI_TEST_SUPABASE_WORKDIR] : []),
  ], { encoding: "utf8", stdio: "pipe" }));
  // Never allow the SQL probe to resolve a different stack than the REST tests.
  expect(status.API_URL).toBe(testEnv().SUPABASE_URL);
  const url = new URL(status.DB_URL);
  expect(url.hostname).toBe("127.0.0.1");
  expect(url.port).toMatch(/^553\d{2}$/);
  const result = execFileSync("psql", [status.DB_URL, "-XAt", "-v", "ON_ERROR_STOP=1", "-c", `
    begin;
    create table public.issue61_privilege_probe(id bigint generated always as identity);
    create function public.issue61_privilege_probe() returns integer language sql as 'select 1';
    do $$
    declare r text; c record; p text;
    begin
      foreach r in array array['anon','authenticated','service_role'] loop
        if has_table_privilege(r,'public.issue61_privilege_probe','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
          or has_sequence_privilege(r,'public.issue61_privilege_probe_id_seq','USAGE,SELECT,UPDATE')
          or has_function_privilege(r,'public.issue61_privilege_probe()','EXECUTE') then
          raise exception 'unexpected default grant to %',r;
        end if;
      end loop;
      foreach r in array array['anon','authenticated'] loop
        for c in select oid from pg_class where relnamespace='public'::regnamespace and relkind in ('r','v','p') loop
          foreach p in array array['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'] loop
            if has_table_privilege(r,c.oid,p) then raise exception 'excess grant % % %',r,c.oid::regclass,p; end if;
          end loop;
        end loop;
      end loop;
      -- PUBLIC is a pseudo-role: inspect ACL grantee 0, not pg_roles.
      if exists (
        select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
        where p.pronamespace='public'::regnamespace and a.grantee=0 and a.privilege_type='EXECUTE'
      ) then raise exception 'PUBLIC still executes a public function'; end if;
    end $$;
    rollback;
  `], { encoding: "utf8", stdio: "pipe" });
  expect(result).toContain("ROLLBACK");
});

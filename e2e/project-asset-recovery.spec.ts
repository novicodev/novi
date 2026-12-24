import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadTestEnv, assertLocalNoviStack } from "../tests/helpers/test-env";
import { syntheticNoviOrder as buildOrderSnapshot } from "../tests/helpers/commercial-fixtures";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { loginAsAdmin } from "./helpers/auth";

test.use({ channel: "chromium" });
// Fail actual local SQL for THIS fixture, without a production fault switch.
function sql(statement: string) {
  const config = readFileSync(resolve(process.env.NOVI_TEST_SUPABASE_WORKDIR ?? process.cwd(), "supabase/config.toml"), "utf8");
  const project = /^project_id = "([a-zA-Z0-9_-]+)"/m.exec(config)?.[1];
  if (!project) throw new Error("Local Supabase project ID required");
  execFileSync("docker", ["exec", "-i", `supabase_db_${project}`, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1"], { input: statement, stdio: ["pipe", "pipe", "pipe"] });
}
for (const surface of ["admin", "onboarding"] as const) {
  test(`${surface}: partial upload and delete errors remain retryable and converge`, async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    const env = loadTestEnv(); await assertLocalNoviStack(env);
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const run = crypto.randomUUID(); const suffix = run.replaceAll("-", "");
    const token = suffix.repeat(2); const filename = `recovery-${run}.png`;
    const checkName = `recovery_upload_${suffix}`; const trigger = `recovery_delete_${suffix}`;
    const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cLp8AAAAASUVORK5CYII=", "base64");
    let projectId: string | undefined; let requestId: string | undefined; let orderId: string | undefined; let customerId: string | undefined;
    try {
      const users = await service.auth.admin.listUsers({ perPage: 1000 }); const admin = users.data.users.find((u) => u.email === env.TEST_ADMIN_EMAIL)!;
      const request = await service.from("service_requests").insert({ public_ref: `sol-${suffix.slice(0, 12)}`, idempotency_hash: hashOnboardingToken(token), contact_name: "Recovery synthetic", contact_channel: "email", contact_value: `${run}@novi.test`, event_type: "xv", status: "qualified", consent_at: new Date().toISOString(), source: "e2e", catalog_design_id: "rosa-ceremonial" }).select("id,updated_at").single();
      expect(request.error).toBeNull(); requestId = request.data!.id;
      const converted = await service.rpc("confirm_base_invitation_request", { p_request_id: requestId, p_event_name: "Recovery synthetic", p_catalog_design_id: "rosa-ceremonial", p_total: 100, p_deposit: 100, p_confirmed_addons: [], p_commercial_snapshot: buildOrderSnapshot({ eventName: "Recovery synthetic", catalogDesignId: "rosa-ceremonial", confirmedAddonIds: [], agreedTotal: 100, adjustmentReason: "Synthetic fixture" }), p_expected_updated_at: request.data!.updated_at, p_actor_user_id: admin.id });
      expect(converted.error).toBeNull(); projectId = converted.data.project_id;
      const project = await service.from("projects").select("order_id,customer_id").eq("id", projectId!).single(); orderId = project.data!.order_id; customerId = project.data!.customer_id;
      expect((await service.from("project_payments").insert({ project_id: projectId, amount: 100, payment_type: "full", method: "other", status: "confirmed", paid_at: new Date().toISOString(), source: "gateway", provider: "local-fixture", external_id: run })).error).toBeNull();
      const order = await service.from("orders").select("updated_at").eq("id", orderId!).single();
      expect((await service.rpc("activate_paid_onboarding", { p_project_id: projectId, p_expected_updated_at: order.data!.updated_at, p_token_hash: hashOnboardingToken(token), p_actor_user_id: admin.id })).error).toBeNull();
      expect((await service.from("project_onboarding_access").update({ current_step: "assets" }).eq("project_id", projectId!)).error).toBeNull();
      sql(`alter table public.project_assets add constraint ${checkName} check(filename <> '${filename}') not valid;`);
      if (surface === "admin") {
        await loginAsAdmin(page); await page.goto(`/admin/projects/${projectId}?tab=datos`);
        await page.getByLabel("Subir archivo", { exact: true }).setInputFiles({ name: filename, mimeType: "image/png", buffer: bytes });
        await page.getByLabel("Uso del archivo").selectOption("reference");
      } else {
        await page.goto(`/start/${token}`); await expect(page.getByTestId("production-assets")).toBeVisible();
        await page.locator("#production-photo").setInputFiles({ name: filename, mimeType: "image/png", buffer: bytes });
      }
      const upload = surface === "admin" ? page.locator('button[type="submit"]').filter({ hasText: "Subir archivo" }) : page.getByRole("button", { name: "Reintentar", exact: true });
      if (surface === "admin") await upload.click();
      else await page.getByLabel("Autorizo el uso de mis fotos en la invitación.").check(); // starts the held upload
      await expect(page.getByText(surface === "admin" ? "El archivo está pendiente de registro." : "Tuvimos un problema al guardar la foto.", { exact: false })).toBeVisible();
      let pending = await service.from("project_asset_operations").select("id,metadata,state").eq("project_id", projectId!).single();
      // The client's failed attempts are discarded; the admin's wait for the operator.
      expect(pending.error).toBeNull(); expect(pending.data!.state).toBe(surface === "admin" ? "pending" : "deleted");
      const partial = await service.storage.from("project-assets").download(pending.data!.metadata.storage_path);
      if (surface === "admin") expect(partial.error).toBeNull(); else expect(partial.error).not.toBeNull();
      await page.screenshot({ path: testInfo.outputPath(`${surface}-upload-error.png`), fullPage: true });
      sql(`alter table public.project_assets drop constraint ${checkName};`);
      let lostReply = false;
      await page.route("**/*", async (route) => {
        if (!lostReply && route.request().method() === "POST" && route.request().headers()["next-action"]) {
          lostReply = true;
          await route.fetch();
          await route.abort("failed");
        } else await route.continue();
      });
      await upload.click();
      await expect(page.getByText(surface === "admin" ? "No pudimos confirmar la operación." : "Se cortó la conexión", { exact: false })).toBeVisible();
      expect(lostReply).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`${surface}-lost-reply.png`), fullPage: true });
      await page.unrouteAll({ behavior: "wait" });
      await upload.click();
      await expect.poll(async () => (await service.from("project_assets").select("id").eq("project_id", projectId!)).data?.length).toBe(1);
      await expect(page.getByText(surface === "admin" ? `Subido: ${pending.data!.metadata.storage_path}` : "Foto guardada.", { exact: true })).toBeVisible();
      pending = await service.from("project_asset_operations").select("id,metadata,state").eq("project_id", projectId!).eq("state", "ready").single();
      const deletePhoto = page.getByRole("button", { name: surface === "admin" ? "Eliminar" : "Eliminar foto principal", exact: true });
      sql(`create function public.${trigger}() returns trigger language plpgsql as $$ begin raise exception 'Controlled fixture deletion failure'; end $$;
        create trigger ${trigger} before delete on public.project_assets for each row when (old.id = '${pending.data!.id}'::uuid) execute function public.${trigger}();`);
      await deletePhoto.click();
      if (surface === "admin") await page.getByRole("button", { name: "Confirmar", exact: true }).click();
      await expect(page.getByText(surface === "admin" ? "El borrado está pendiente de registro." : "No pudimos eliminar la foto.", { exact: false })).toBeVisible();
      expect((await service.from("project_assets").select("id").eq("id", pending.data!.id).single()).data?.id).toBe(pending.data!.id);
      expect((await service.storage.from("project-assets").download(pending.data!.metadata.storage_path)).error).not.toBeNull();
      await page.screenshot({ path: testInfo.outputPath(`${surface}-delete-error.png`), fullPage: true });
      sql(`drop trigger ${trigger} on public.project_assets; drop function public.${trigger}();`);
      await deletePhoto.click();
      if (surface === "admin") await page.getByRole("button", { name: "Confirmar", exact: true }).click();
      await expect.poll(async () => (await service.from("project_assets").select("id").eq("project_id", projectId!)).data?.length).toBe(0);
      expect((await service.from("project_asset_operations").select("state").eq("id", pending.data!.id).single()).data?.state).toBe("deleted");
      await page.screenshot({ path: testInfo.outputPath(`${surface}-converged.png`), fullPage: true });
    } finally {
      sql(`alter table public.project_assets drop constraint if exists ${checkName}; drop trigger if exists ${trigger} on public.project_assets; drop function if exists public.${trigger}();`);
      if (projectId) {
        const ops = await service.from("project_asset_operations").select("metadata").eq("project_id", projectId);
        const paths = ops.data?.map((o) => o.metadata.storage_path) ?? [];
        if (paths.length) await service.storage.from("project-assets").remove(paths);
        await service.from("project_payments").delete().eq("project_id", projectId);
        await service.from("project_assets").delete().eq("project_id", projectId);
        if (requestId) await service.from("service_requests").delete().eq("id", requestId);
        await service.from("project_onboarding_access").delete().eq("project_id", projectId);
        await service.from("events").delete().eq("project_id", projectId);
        await service.from("project_activity").delete().eq("project_id", projectId);
        await service.from("projects").delete().eq("id", projectId);
      }
      if (orderId) await service.from("orders").delete().eq("id", orderId);
      if (customerId) await service.from("customers").delete().eq("id", customerId);
    }
  });
}

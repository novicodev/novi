import { createHash, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { syntheticAstroOrder } from "../tests/helpers/commercial-fixtures";
import { loadTestEnv } from "../tests/helpers/test-env";
import { loginAsAdmin } from "./helpers/auth";

const APP = "http://127.0.0.1:3102";
test.use({ channel: "chromium", baseURL: APP, viewport: { width: 390, height: 844 } });
test.describe.configure({ mode: "serial" });

type Transaction = { id: string; reference: string; status: string; amount_in_cents: number; currency: string; payment_method_type: string };
const transactions = new Map<string, Transaction>();
let wompi: Server;
test.beforeAll(async () => {
  wompi = createServer((request, response) => {
    const found = transactions.get(decodeURIComponent(request.url!.split("/").pop()!));
    const status = request.headers.authorization !== "Bearer prv_test_e2e" || !found ? 404 : 200;
    response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(status === 200 ? { data: found } : { error: {} }));
  });
  await new Promise<void>((resolve) => wompi.listen(4010, "127.0.0.1", resolve));
});
test.afterAll(() => new Promise<void>((resolve) => { wompi.close(() => resolve()); }));

const service = () => { const env = loadTestEnv(); return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }); };

async function confirmedOrder(half = false) {
  const db = service(), run = randomUUID();
  const users = await db.auth.admin.listUsers({ perPage: 1000 });
  const admin = users.data.users.find((user) => user.email === loadTestEnv().TEST_ADMIN_EMAIL)!;
  const request = await db.from("service_requests").insert({ public_ref: `sol-${run.replaceAll("-", "").slice(0, 12)}`, idempotency_hash: createHash("sha256").update(run).digest("hex"),
    contact_name: "Valentina", contact_channel: "email", contact_value: `wompi-${run}@novi.test`, event_type: "xv", status: "qualified", consent_at: new Date().toISOString(),
    source: "e2e", catalog_design_id: "rosa-ceremonial" }).select("id,updated_at").single();
  expect(request.error).toBeNull();
  const snapshot = syntheticAstroOrder({ eventName: "XV de Valentina", catalogDesignId: "rosa-ceremonial", confirmedAddonIds: ["music"], paymentMode: half ? "half" : "full" });
  const result = await db.rpc("confirm_base_invitation_request", { p_request_id: request.data!.id, p_event_name: "XV de Valentina", p_catalog_design_id: "rosa-ceremonial",
    p_total: snapshot.agreedTotal, p_deposit: snapshot.payment.amount, p_confirmed_addons: ["music"], p_commercial_snapshot: snapshot,
    p_expected_updated_at: request.data!.updated_at, p_actor_user_id: admin.id });
  expect(result.error).toBeNull();
  return { projectId: result.data.project_id as string, total: snapshot.agreedTotal };
}

async function createLink(page: Page, projectId: string) {
  await loginAsAdmin(page);
  await page.goto(`/admin/projects/${projectId}?tab=pagos`);
  const panel = page.getByRole("region", { name: "Cobro con Wompi" });
  await expect(panel).toContainText("Modo de prueba");
  await panel.getByRole("button", { name: "Crear enlace de pago" }).click();
  await expect(panel.getByRole("button", { name: "Copiar enlace de pago" })).toBeVisible();
  const url = (await panel.locator("p.font-mono").textContent())!;
  expect(url).toMatch(/^http:\/\/127\.0\.0\.1:3102\/start\/[A-Za-z0-9_-]{43}\/pago$/);
  return { panel, url };
}

/** Presses Pagar and returns what Novi asked Wompi to charge. */
async function goToCheckout(page: Page) {
  await page.route("https://checkout.wompi.co/**", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Wompi simulado</h1>" }));
  await page.getByLabel("Soy mayor de edad y acepto las condiciones de venta.").check();
  await page.getByRole("button", { name: /^Pagar .* con Wompi$/ }).click();
  await page.waitForURL("https://checkout.wompi.co/**");
  const query = new URL(page.url()).searchParams;
  const signature = createHash("sha256").update(`${query.get("reference")}${query.get("amount-in-cents")}COP${query.get("expiration-time")}test_integrity_e2e`).digest("hex");
  expect(query.get("signature:integrity")).toBe(signature);
  const transaction: Transaction = { id: `e2e-${randomUUID()}`, reference: query.get("reference")!, status: "PENDING",
    amount_in_cents: Number(query.get("amount-in-cents")), currency: "COP", payment_method_type: "PSE" };
  transactions.set(transaction.id, transaction);
  return { transaction, back: `${query.get("redirect-url")}?id=${transaction.id}&env=test` };
}

async function notify(page: Page, transaction: Transaction, secret = "test_events_e2e") {
  const timestamp = Math.floor(Date.now() / 1000);
  const checksum = createHash("sha256").update(`${transaction.id}${transaction.status}${transaction.amount_in_cents}${timestamp}${secret}`).digest("hex");
  return (await page.request.post("/api/wompi/events", { data: { event: "transaction.updated", data: { transaction }, environment: "test", timestamp,
    signature: { properties: ["transaction.id", "transaction.status", "transaction.amount_in_cents"], checksum } } })).status();
}

test("pays with PSE, gets the form in the same link, and a refund closes it", async ({ page, browser }, info) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const { projectId, total } = await confirmedOrder();
  const { panel, url } = await createLink(page, projectId);
  await panel.screenshot({ path: info.outputPath("admin-enlace.png") });

  const client = await (await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: APP })).newPage();
  client.on("pageerror", (error) => errors.push(error.message));
  // The form's address leads to the payment while nothing is paid.
  await client.goto(url.replace(/\/pago$/, ""));
  await expect(client).toHaveURL(url);
  await expect(client.getByRole("region", { name: "Tu pedido" })).toContainText("Música");
  await client.screenshot({ path: info.outputPath("cliente-pagar.png"), fullPage: true });
  await client.setViewportSize({ width: 1280, height: 860 });
  await client.reload({ waitUntil: "networkidle" });
  await client.screenshot({ path: info.outputPath("cliente-pagar-escritorio.png"), fullPage: true });
  await client.setViewportSize({ width: 390, height: 844 });

  const { transaction, back } = await goToCheckout(client);
  expect(transaction.amount_in_cents).toBe(total * 100);
  await client.goto(back);
  await expect(client).toHaveURL(url);
  await expect(client.getByRole("heading", { name: "Estamos confirmando tu pago" })).toBeVisible();
  await expect(client.getByRole("button", { name: /con Wompi/ })).toHaveCount(0);
  await client.screenshot({ path: info.outputPath("cliente-confirmando.png"), fullPage: true });

  transaction.status = "APPROVED";
  expect(await notify(client, transaction, "someone-else")).toBe(401);
  expect(await notify(client, transaction)).toBe(200);
  expect(await notify(client, transaction)).toBe(200);
  // The page finds out by itself.
  await expect(client.getByRole("heading", { name: "Pago recibido" })).toBeVisible({ timeout: 20_000 });
  await client.screenshot({ path: info.outputPath("cliente-recibido.png"), fullPage: true });
  await client.getByRole("link", { name: "Llenar el formulario" }).click();
  await expect(client.getByText("1 de 6")).toBeVisible();

  const payments = await service().from("project_payments").select("amount,status,method,provider").eq("project_id", projectId);
  expect(payments.data).toEqual([{ amount: total, status: "confirmed", method: "pse", provider: "wompi" }]);

  await page.reload();
  await expect(page.getByLabel("Historial de pagos")).toContainText("PSE con Wompi");
  await page.screenshot({ path: info.outputPath("admin-pagado.png"), fullPage: true });
  await page.getByRole("button", { name: "Marcar devuelto" }).click();
  await page.getByLabel("Motivo", { exact: true }).fill("El cliente canceló su fiesta.");
  await page.getByRole("button", { name: "Marcar devuelto" }).click();
  await expect(page.getByLabel("Historial de pagos")).toContainText("Reembolsado");
  await client.goto(url.replace(/\/pago$/, ""));
  await expect(client).toHaveURL(url);
  await expect(client.getByRole("button", { name: /con Wompi/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a declined payment can be tried again, and a deposit opens the form and leaves the balance", async ({ page }, info) => {
  test.setTimeout(90_000);
  const { projectId, total } = await confirmedOrder(true);
  const { url } = await createLink(page, projectId);
  await page.goto(url);
  const first = await goToCheckout(page);
  first.transaction.status = "DECLINED";
  await page.goto(first.back);
  await expect(page.getByText("Tu último pago no se aprobó")).toBeVisible();
  await page.screenshot({ path: info.outputPath("cliente-rechazado.png"), fullPage: true });

  // No notice at all: returning from Wompi is enough.
  const second = await goToCheckout(page);
  expect(second.transaction.reference).not.toBe(first.transaction.reference);
  expect(second.transaction.amount_in_cents).toBe(Math.ceil(total / 2) * 100);
  second.transaction.status = "APPROVED";
  await page.goto(second.back);
  await expect(page.getByText("Recibimos tu anticipo")).toBeVisible();
  await expect(page.getByRole("button", { name: /con Wompi/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath("cliente-anticipo.png"), fullPage: true });
  await page.getByRole("link", { name: "Llenar el formulario" }).click();
  await expect(page.getByText("1 de 6")).toBeVisible();
});

test("nothing about Wompi exists while it is off", async ({ page }) => {
  const { projectId } = await confirmedOrder();
  const { url } = await createLink(page, projectId);
  const off = url.replace(":3102", ":3100");
  await page.goto(off);
  await expect(page.getByRole("heading", { name: "Enlace no disponible" })).toBeVisible();
  expect((await page.request.post("http://127.0.0.1:3100/api/wompi/events", { data: {} })).status()).toBe(404);
});

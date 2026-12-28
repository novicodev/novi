import { test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { seedReactRsvpProject } from "../tests/helpers/react-rsvp-fixture";
const values: Record<string, string> = { xvDisplayName: "Valentina", xvDate: "2027-03-20", ceremonyVenue: "Capilla San José", ceremonyAddress: "Calle 10 # 5-20", ceremonyTime: "16:00", ceremonyMapsUrl: "https://maps.google.com/?q=capilla", receptionVenue: "Jardín Las Rosas", receptionAddress: "Carrera 7 # 80-12", receptionTime: "18:30", receptionMapsUrl: "https://maps.app.goo.gl/Sintetico1", xvHosts: "Marta y Juan Pérez", xvWelcome: "Será una alegría compartir contigo esta noche tan especial.", xvRsvpPhone: "+57 300 123 4567", xvRsvpDeadline: "2027-03-01" };
for (const width of [390, 1440]) test(`capturas ${width}`, async ({ page }) => {
  test.setTimeout(180_000);
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const actor = (await service.auth.admin.listUsers({ perPage: 1000 })).data.users.find((user) => user.email === env.TEST_ADMIN_EMAIL)!;
  const fixture = await seedReactRsvpProject(service, actor.id, "rosa-ceremonial", false, { seedAnswers: false });
  const shot = async (name: string, fullPage = true) => { await page.evaluate(() => document.fonts.ready); if (fullPage) await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); }); await page.mouse.move(1, 1); await page.waitForTimeout(500); await page.screenshot({ path: `capturas/${width}-${name}.png`, fullPage }); };
  const next = async () => { await page.getByRole("button", { name: "Continuar", exact: true }).click(); await page.waitForTimeout(1500); };
  const fill = async () => { for (const [id, value] of Object.entries(values)) if (await page.locator(`#${id}`).count()) await page.locator(`#${id}`).fill(value); };
  try {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`/invitaciones/rosa-ceremonial/configurar?variant=tul-floral&eventType=xv`);
    await page.getByRole("button", { name: "Rechazar", exact: true }).click(); await shot("0a-configurar");
    await page.goto(`/request?family=rosa-ceremonial&variant=tul-floral&eventType=xv&configured=1`); await shot("0b-solicitud");
    await page.goto(`/start/${fixture.onboardingToken}`); await shot("1-datos-vacio", false);
    await fill(); await shot("1-datos"); await next();
    await page.getByRole("radio", { name: "Sí", exact: true }).first().check(); await fill(); await shot("2-celebracion"); await next();
    if (await page.locator("#xvRsvpPhone").count() === 0) { await fill(); await shot("3-mensaje"); await next(); }
    await next(); await shot("4-falta", false);
    await page.getByRole("radio", { name: /^Formal/ }).check();
    await page.getByRole("radiogroup", { name: /colores reservados/ }).getByRole("radio", { name: "Sí", exact: true }).check();
    await page.getByRole("button", { name: "Blanco", exact: true }).click(); await page.getByRole("button", { name: "Dorado", exact: true }).click();
    await page.getByRole("radio", { name: /Lluvia de sobres/ }).check(); await fill(); await shot("4-contenido");
    await page.locator("#xvReservedColorsOther").scrollIntoViewIfNeeded(); await shot("4-contenido-vista", false); await next();
    await page.getByLabel("Autorizo el uso de mis fotos en la invitación.").check();
    await page.locator("#production-photo").setInputFiles("tests/fixtures/runtime/media/portrait-a.webp");
    await page.getByRole("button", { name: "Cambiar foto" }).waitFor(); await shot("5-fotos"); await next();
    await shot("6-revision"); await page.getByTestId("complete-onboarding").click();
    await page.getByRole("heading", { name: /Información recibida/ }).waitFor(); await shot("7-recibida");
  } finally { await fixture.cleanup(); }
});

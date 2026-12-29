import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { organizerEmail } from "../src/lib/organizer/credentials";

test.use({ channel: "chromium" });
const env = loadTestEnv();
const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
async function fixture(withGuests = true) {
  const slug = `organizer-ui-${crypto.randomUUID().slice(0, 8)}`;
  const password = "Organizer-fixture-123";
  const user = await service.auth.admin.createUser({
    email: organizerEmail(slug),
    password,
    email_confirm: true,
  });
  expect(user.error).toBeNull();
  expect(
    (await service.from("organizer_accounts").insert({ user_id: user.data.user!.id, slug })).error,
  ).toBeNull();
  const event = await service
    .from("events")
    .insert({ name: "Celebración de prueba", slug, type: "event" })
    .select("id")
    .single();
  expect(event.error).toBeNull();
  if (withGuests) {
    const rows = await service.from("guests").insert([
      {
        name: "José y María",
        slug,
        token: crypto.randomUUID().replaceAll("-", ""),
        phone: "+573001234567",
        email: "familia@novi.test",
        cupos: 3,
        status: "confirmed",
        treatment: "fam",
      },
      {
        name: "Familia Ríos",
        slug,
        token: crypto.randomUUID().replaceAll("-", ""),
        phone: "3007654321",
        cupos: 2,
        status: "pending",
      },
      {
        name: "Alma",
        slug,
        token: crypto.randomUUID().replaceAll("-", ""),
        cupos: 1,
        status: "declined",
      },
    ]);
    expect(rows.error).toBeNull();
  }
  return {
    slug,
    password,
    async cleanup() {
      await service.from("guests").delete().eq("slug", slug);
      await service.from("events").delete().eq("id", event.data!.id);
      await service.auth.admin.deleteUser(user.data.user!.id);
    },
  };
}
async function login(page: Page, data: Awaited<ReturnType<typeof fixture>>) {
  await page.goto("/organizer");
  // Regression: the login card used to collapse to min-content (~95px) because
  // `mx-auto` cancels the body flex-column stretch and the shadcn Card's
  // container-query children report no intrinsic width.
  const card = page.locator('[data-slot="card"]');
  await expect(card).toBeVisible();
  const cardBox = (await card.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(cardBox.width).toBeGreaterThanOrEqual(Math.min(400, viewport.width - 48) - 1);
  await page.getByLabel("Usuario", { exact: true }).fill(data.slug);
  await page.getByLabel("Contraseña", { exact: true }).fill(data.password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Celebración de prueba", exact: true }),
  ).toBeVisible();
}

for (const width of [320, 390, 768, 1440]) {
  test(`manages guests and individual WhatsApp links at ${width}px`, async ({ page }, testInfo) => {
    const data = await fixture();
    try {
      await page.setViewportSize({ width, height: 950 });
      await login(page, data);
      const search = page.getByRole("searchbox", { name: "Buscar invitados" });
      const summary = page.getByRole("definition");
      await expect(summary).toHaveText(["3", "2", "1"]);
      const jose = page.getByRole("article", { name: "Invitado: José y María", exact: true });
      const guest = (
        await service
          .from("guests")
          .select("token")
          .eq("slug", data.slug)
          .eq("name", "José y María")
          .single()
      ).data!;
      await expect(jose.getByRole("link", { name: "Abrir WhatsApp" })).toHaveAttribute(
        "href",
        "https://wa.me/573001234567",
      );
      const old = page.getByRole("article", { name: "Invitado: Familia Ríos", exact: true });
      await expect(old.getByRole("link", { name: "Enviar invitación", exact: true })).toHaveCount(0);
      await expect(
        old.getByRole("button", { name: "Compartir invitación", exact: true }),
      ).toBeEnabled();
      await expect(
        old.getByText("Revisa el indicativo del teléfono para usar WhatsApp."),
      ).toBeVisible();
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await jose.getByRole("button", { name: "Copiar enlace", exact: true }).click();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
        `/${data.slug}?invitacion=${guest.token}`,
      );
      await search.fill("jose maria");
      await expect(page.getByRole("article")).toHaveCount(1);
      await search.fill("300 123 4567");
      await expect(page.getByRole("article")).toHaveCount(1);
      await page.getByRole("button", { name: "Pendientes (1)", exact: true }).click();
      await expect(page.getByText("No hay coincidencias", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Limpiar filtros", exact: true }).click();
      await expect(page.getByRole("article")).toHaveCount(3);
      await page.screenshot({ path: testInfo.outputPath(`list-${width}.png`), fullPage: true });
      // The card clips what does not fit, so the last action says whether the row does.
      const edge = (await page.getByRole("article").first().boundingBox())!;
      const last = (await page.getByRole("article").first().getByRole("button", { name: "Editar", exact: true }).boundingBox())!;
      expect(last.x + last.width).toBeLessThanOrEqual(edge.x + edge.width);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);

      await page.getByRole("button", { name: "Añadir invitado", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Añadir invitado", exact: true });
      await dialog.getByRole("button", { name: "Añadir invitado", exact: true }).click();
      await expect(dialog.getByText("El nombre es requerido", { exact: true })).toBeVisible();
      await expect(dialog.getByLabel("Nombre del invitado", { exact: true })).toBeFocused();
      await dialog.getByLabel("Nombre del invitado", { exact: true }).fill("Ana de prueba");
      await dialog.getByLabel("Teléfono / WhatsApp (opcional)", { exact: true }).fill("3001112233");
      await expect(dialog.getByLabel(/Correo/)).toHaveCount(0);
      await dialog.getByLabel("Cupos asignados", { exact: true }).fill("2");
      await dialog.getByRole("button", { name: "Familia", exact: true }).click();
      await expect(dialog.getByRole("button", { name: "Familia", exact: true })).toHaveAttribute("aria-pressed", "true");
      // Capture the complete scrollable form; continue the interaction at the original height.
      await page.setViewportSize({ width, height: 1200 });
      await dialog.evaluate((element) => { element.scrollTop = 0; });
      await dialog.screenshot({ path: testInfo.outputPath(`form-${width}.png`) });
      await page.setViewportSize({ width, height: 950 });
      await dialog.getByRole("button", { name: "Añadir invitado", exact: true }).click();
      await expect(dialog).not.toBeVisible();
      const ana = page.getByRole("article", { name: "Invitado: Ana de prueba", exact: true });
      await expect(ana).toBeVisible();
      await expect(ana.getByRole("textbox")).toHaveCount(0);
      const send = new URL(
        (await ana
          .getByRole("link", { name: "Enviar invitación", exact: true })
          .getAttribute("href"))!,
      );
      expect(send.pathname).toBe("/573001112233");
      expect(send.searchParams.get("text")).toContain(`/${data.slug}?invitacion=`);
      expect(send.searchParams.get("text")).toContain("Celebración de prueba");
      await expect(ana.getByText("+573001112233", { exact: true })).toBeVisible();
      await expect(summary).toHaveText(["3", "4", "1"]);
      await ana.getByRole("button", { name: "Editar", exact: true }).click();
      const edit = page.getByRole("dialog", { name: "Editar invitado", exact: true });
      await edit.getByRole("button", { name: "Grupo", exact: true }).click();
      await edit.getByRole("button", { name: "Confirmado", exact: true }).click();
      await edit.getByRole("button", { name: "Guardar cambios", exact: true }).click();
      await expect(edit).not.toBeVisible();
      await expect(ana.getByText("Confirmado", { exact: true })).toBeVisible();
      await expect(summary).toHaveText(["5", "2", "1"]);
      expect(
        (
          await service
            .from("guests")
            .select("phone,cupos,treatment,status")
            .eq("slug", data.slug)
            .eq("name", "Ana de prueba")
            .single()
        ).data,
      ).toEqual({ phone: "+573001112233", cupos: 2, treatment: "grupo", status: "confirmed" });
      await ana.getByRole("button", { name: "Editar", exact: true }).click();
      await edit.getByLabel("Nombre del invitado", { exact: true }).fill("Borrador sin perder");
      await edit.getByRole("button", { name: "Eliminar invitado", exact: true }).click();
      const confirmation = page.getByRole("alertdialog");
      await confirmation.getByRole("button", { name: "Cancelar eliminación", exact: true }).click();
      await expect(edit.getByLabel("Nombre del invitado", { exact: true })).toHaveValue(
        "Borrador sin perder",
      );
      await edit.getByRole("button", { name: "Eliminar invitado", exact: true }).click();
      await confirmation
        .getByRole("button", { name: "Sí, eliminar invitado", exact: true })
        .click();
      await expect(ana).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Añadir invitado", exact: true }),
      ).toBeFocused();
      if (width === 1440) {
        await page.route("**/auth/v1/logout*", (route) =>
          route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({ message: "Simulated logout failure" }),
          }),
        );
        await page.getByRole("button", { name: "Salir", exact: true }).click();
        await expect(
          page.getByText("No pudimos cerrar la sesión. Inténtalo de nuevo.", { exact: true }),
        ).toBeVisible();
        await expect(page.getByRole("button", { name: "Salir", exact: true })).toBeEnabled();
        await page.unroute("**/auth/v1/logout*");
      }
      await page.getByRole("button", { name: "Salir", exact: true }).click();
      await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();
      await page.reload();
      await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();
      await expect(page.getByRole("article")).toHaveCount(0);
    } finally {
      await data.cleanup();
    }
  });
}

test("adds a pasted list once, even when the answer is lost", async ({ page }, testInfo) => {
  const data = await fixture();
  try {
    await page.setViewportSize({ width: 390, height: 950 });
    await login(page, data);
    await page.getByRole("button", { name: "Añadir varios", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Añadir varios invitados", exact: true });
    await dialog
      .getByLabel("Tu lista", { exact: true })
      .fill("Laura y Andrés, 2, 300 123 4567\nFamilia Pérez, 4\nTía Mónica\nAlma, 2");
    await expect(dialog.getByRole("status")).toHaveText(
      "3 invitados listos, 7 cupos. 1 por revisar",
    );
    await page.screenshot({ path: testInfo.outputPath("paste-390.png") });
    let lost = false;
    await page.route("**/rest/v1/guests*", async (route) => {
      if (route.request().method() === "POST" && !lost) {
        lost = true;
        expect((await route.fetch()).ok()).toBe(true);
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ message: "Simulated lost response" }),
        });
      } else await route.continue();
    });
    const add = dialog.getByRole("button", { name: "Añadir 3 invitados", exact: true });
    await add.click();
    await expect(dialog.getByText(/No pudimos guardar la lista/)).toBeVisible();
    await add.click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByText("Añadiste 3 invitados.", { exact: true })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(6);
    const saved = await service
      .from("guests")
      .select("name,cupos,phone,status")
      .eq("slug", data.slug)
      .in("name", ["Laura y Andrés", "Familia Pérez", "Tía Mónica"])
      .order("cupos");
    expect(saved.data).toEqual([
      { name: "Tía Mónica", cupos: 1, phone: null, status: "pending" },
      { name: "Laura y Andrés", cupos: 2, phone: "+573001234567", status: "pending" },
      { name: "Familia Pérez", cupos: 4, phone: null, status: "pending" },
    ]);
  } finally {
    await data.cleanup();
  }
});

test("follows an invitation from sending it to its answer", async ({ page }, testInfo) => {
  const data = await fixture(false);
  try {
    expect(
      (
        await service.from("guests").insert([
          { slug: data.slug, token: crypto.randomUUID().replaceAll("-", ""), name: "Laura y Andrés", phone: "+573001234567", cupos: 2 },
          { slug: data.slug, token: crypto.randomUUID().replaceAll("-", ""), name: "Tía Mónica", cupos: 1 },
        ])
      ).error,
    ).toBeNull();
    await page.setViewportSize({ width: 390, height: 950 });
    await page.context().route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp" }));
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (content: ShareData) => { (window as unknown as { sent: ShareData }).sent = content; },
      });
    });
    await login(page, data);
    const laura = page.getByRole("article", { name: "Invitado: Laura y Andrés", exact: true });
    const monica = page.getByRole("article", { name: "Invitado: Tía Mónica", exact: true });
    await expect(page.getByRole("button", { name: "Sin enviar (2)", exact: true })).toBeVisible();
    const chat = page.waitForEvent("popup");
    await laura.getByRole("link", { name: "Enviar invitación", exact: true }).click();
    await (await chat).close();
    const reminder = laura.getByRole("link", { name: "Enviar recordatorio", exact: true });
    expect(new URL((await reminder.getAttribute("href"))!).searchParams.get("text")).toContain(`/${data.slug}?invitacion=`);
    await monica.getByRole("button", { name: "Compartir invitación", exact: true }).click();
    await expect(monica.getByText(/^Compartida el/)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { sent: ShareData }).sent.text)).toContain("Tía Mónica");
    await expect(page.getByRole("button", { name: "Sin enviar (0)", exact: true })).toBeVisible();
    await page.reload();
    await expect(reminder).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("sent-390.png"), fullPage: true });
    await monica.getByRole("button", { name: "No la envié a Tía Mónica", exact: true }).click();
    await page.getByRole("button", { name: "Sin enviar (1)", exact: true }).click();
    await expect(page.getByRole("article")).toHaveCount(1);
    await page.getByRole("button", { name: "Todos (2)", exact: true }).click();
    // The answer arrives while the list is open.
    await service.from("guests").update({ status: "confirmed" }).eq("slug", data.slug).eq("name", "Laura y Andrés");
    await page.getByRole("button", { name: "Actualizar lista", exact: true }).click();
    await expect(laura.getByRole("link", { name: "Abrir WhatsApp", exact: true })).toHaveAttribute("href", "https://wa.me/573001234567");
    await expect(page.getByRole("definition")).toHaveText(["2", "1", "0"]);
    const file = page.waitForEvent("download");
    await page.getByRole("button", { name: "Descargar", exact: true }).click();
    expect((await file).suggestedFilename()).toBe(`invitados-${data.slug}.csv`);
  } finally {
    await data.cleanup();
  }
});

test("keeps a new guest draft and recovers a committed insert after a lost response", async ({
  page,
}) => {
  const data = await fixture(false);
  try {
    await login(page, data);
    await expect(page.getByText("Aún no hay invitados", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Añadir invitado", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Añadir invitado", exact: true });
    await dialog.getByLabel("Nombre del invitado", { exact: true }).fill("Alta recuperable");
    let lost = false;
    await page.route("**/rest/v1/guests*", async (route) => {
      if (route.request().method() === "POST" && !lost) {
        lost = true;
        const response = await route.fetch();
        expect(response.ok()).toBe(true);
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ message: "Simulated lost response" }),
        });
      } else await route.continue();
    });
    await dialog.getByRole("button", { name: "Añadir invitado", exact: true }).click();
    await expect(
      dialog.getByText("No pudimos guardar. Tus datos siguen aquí; inténtalo de nuevo.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(dialog.getByLabel("Nombre del invitado", { exact: true })).toHaveValue(
      "Alta recuperable",
    );
    await expect(
      dialog.getByRole("button", { name: "Añadir invitado", exact: true }),
    ).toBeEnabled();
    await dialog.getByRole("button", { name: "Añadir invitado", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(
      page.getByRole("article", { name: "Invitado: Alta recuperable", exact: true }),
    ).toBeVisible();
    expect((await service.from("guests").select("id").eq("slug", data.slug)).data).toHaveLength(1);
  } finally {
    await data.cleanup();
  }
});

test("distinguishes a loading failure from an empty list and never reports a zero-row edit as saved", async ({
  page,
}) => {
  const data = await fixture();
  try {
    let failLoad = true;
    await page.route("**/rest/v1/guests*", async (route) => {
      if (route.request().method() === "GET" && failLoad)
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ message: "Simulated load error" }),
        });
      else await route.continue();
    });
    await page.goto("/organizer");
    await page.getByLabel("Usuario", { exact: true }).fill(data.slug);
    await page.getByLabel("Contraseña", { exact: true }).fill(data.password);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.getByText("No pudimos cargar tus invitados", { exact: true })).toBeVisible();
    await expect(page.getByText("Aún no hay invitados", { exact: true })).toHaveCount(0);
    failLoad = false;
    await page.getByRole("button", { name: "Reintentar carga", exact: true }).click();
    await expect(page.getByRole("article")).toHaveCount(3);
    const row = page.getByRole("article", { name: "Invitado: José y María", exact: true });
    await row.getByRole("button", { name: "Editar", exact: true }).click();
    await service.from("guests").delete().eq("slug", data.slug).eq("name", "José y María");
    const dialog = page.getByRole("dialog", { name: "Editar invitado", exact: true });
    await dialog.getByRole("button", { name: "Guardar cambios", exact: true }).click();
    await expect(dialog.getByText(/No se guardaron cambios/)).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Guardar cambios", exact: true }),
    ).toBeEnabled();
    await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
    await page.evaluate(() => {
      navigator.clipboard.writeText = async () => {
        throw new Error("Clipboard denied");
      };
    });
    await page
      .getByRole("article", { name: "Invitado: Alma", exact: true })
      .getByRole("button", { name: "Copiar enlace", exact: true })
      .click();
    await expect(
      page.getByText(
        "No pudimos copiar el enlace. Comprueba el permiso del portapapeles e inténtalo de nuevo.",
        { exact: true },
      ),
    ).toBeVisible();
  } finally {
    await data.cleanup();
  }
});

test("keeps long names readable at 320px with reduced motion", async ({ page }, testInfo) => {
  const data = await fixture(false);
  const name = "Invitado".repeat(15);
  try {
    expect(
      (
        await service
          .from("guests")
          .insert({
            slug: data.slug,
            token: crypto.randomUUID().replaceAll("-", ""),
            name,
            phone: "+34612345678",
            cupos: 999,
          })
      ).error,
    ).toBeNull();
    await page.setViewportSize({ width: 320, height: 950 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await login(page, data);
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.getByRole("button", { name: "Editar", exact: true }).click();
    await expect(page.getByLabel("Nombre del invitado", { exact: true })).toHaveValue(name);
    await page.screenshot({ path: testInfo.outputPath("long-name-320.png"), fullPage: true });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Editar", exact: true })).toBeFocused();
  } finally {
    await data.cleanup();
  }
});

for (const outcome of ["denied", "unavailable"] as const) {
  test(`reports ${outcome} activation without a false empty list`, async ({ page }) => {
    const data = await fixture(false);
    try {
      await login(page, data);
      await page.route("**/rest/v1/rpc/private_guest_management_allowed", async (route) => {
        if (outcome === "unavailable") await route.abort();
        else await route.fulfill({ status: 200, contentType: "application/json", body: "false" });
      });
      await page.reload();
      await expect(page.getByText("No pudimos cargar tus invitados", { exact: true })).toBeVisible();
      await expect(page.getByText(outcome === "denied" ? /Pide al equipo de Novi que revise la activación/ : /No pudimos verificar tu acceso/)).toBeVisible();
      await expect(page.getByRole("button", { name: "Reintentar carga", exact: true })).toBeVisible();
    } finally {
      await data.cleanup();
    }
  });
}

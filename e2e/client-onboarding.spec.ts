import { test } from "@playwright/test";

/**
 * DEPRECATED (ADR-0011): el journey Event intake → Brief → Assets → Review → Project
 * ya no vive en /request (creaba jerarquía directa). Ahora /request solo crea
 * service_requests; el journey vive en /start/:token tras conversión admin.
 *
 * Este spec queda como skip para no duplicar con private-request-onboarding.spec.ts.
 * El nuevo flujo está cubierto allí.
 */
test.describe.skip("client continuous onboarding (deprecated public wizard)", () => {
  test.skip("full journey with no files submits the request and confirms next steps", async () => {});
  test.skip("back navigation preserves brief values and staged metadata", async () => {});
  test.skip("review snapshot renders brief and asset names", async () => {});
  test.skip("stale brief definition is rejected fail-closed (no submission created)", async () => {});
  test.skip("idempotency: the submitted request keeps a stable confirmation", async () => {});
});

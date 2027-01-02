import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { SendingNotice } from "./SendingNotice";

it("says what sending the form changes, before it is sent", () => {
  const html = renderToStaticMarkup(<SendingNotice action="Enviar a Novi" />);
  expect(html).toContain("Al tocar «Enviar a Novi» nos pides empezar tu invitación.");
  expect(html).toContain("href=\"/condiciones\"");
});

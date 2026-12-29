import { describe, expect, it } from "vitest";
import { guestAddressee } from "./addressee";

describe("how the invitation names its guest", () => {
  it.each([
    ["Laura", "a", "Querida Laura"],
    ["Andrés", "d", "Querido Andrés"],
    ["Laura y Andrés", "grupo", "Para Laura y Andrés"],
    ["Laura y Sofía", "grupo", "Para Laura y Sofía"],
    ["Laura e invitado", null, "Para Laura e invitado"],
    ["Los primos", null, "Para los primos"],
    ["Los primos", "fam", "Para los primos"],
    ["Las tías", "grupo", "Para las tías"],
    ["Los Pérez", null, "Para los Pérez"],
    ["Pérez Gómez", "fam", "Querida familia Pérez Gómez"],
    ["Familia Pérez Gómez", "fam", "Querida familia Pérez Gómez"],
    ["FLIA. Pérez", "fam", "Querida familia Pérez"],
    ["Los Pérez", "fam", "Querida familia Pérez"],
    ["Tía  Mónica ", null, "Para Tía Mónica"],
    ["Familia Pérez", null, "Para la familia Pérez"],
    ["Fabiola", "otro", "Para Fabiola"],
    ["  ", "a", ""],
  ])("%s with %s", (name, treatment, expected) => {
    expect(guestAddressee({ name, treatment })).toBe(expected);
  });

  it.each(["Andrea", "Guadalupe", "Alex", "Cruz", "Nicola", "Tía Mónica"])("does not suppose whether %s is a woman or a man", (name) => {
    for (const treatment of [null, "grupo"]) expect(guestAddressee({ name, treatment })).toBe(`Para ${name}`);
  });
});

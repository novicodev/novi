import { describe, expect, it } from "vitest";
import { guestAddressee } from "./addressee";

describe("how the invitation names its guest", () => {
  it.each([
    ["Laura", "a", "Querida Laura"],
    ["Andrés", "d", "Querido Andrés"],
    ["Laura y Andrés", "grupo", "Queridos Laura y Andrés"],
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
});

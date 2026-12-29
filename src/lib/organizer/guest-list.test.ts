import { describe, expect, it } from "vitest";
import { guestListCsv, parseGuestList } from "./guest-list";
import type { OrganizerGuest } from "./guests";

const read = (text: string, current: string[] = []) =>
  parseGuestList(text, current.map((name) => ({ name }))).map((row) => (row.ok ? [row.guest.name, row.guest.cupos, row.guest.phone, row.guest.treatment] : `${row.line}: ${row.reason}`));

describe("a pasted guest list", () => {
  it("reads names, seats and phones as people write them", () => {
    expect(read("Laura y Andrés, 2, 300 123 4567\n\n- Tía Mónica\n3. Familia Pérez (4)\nLos primos 5\nPérez, Laura\nJohn; +1 415 555 2671")).toEqual([
      ["Laura y Andrés", 2, "+573001234567", null],
      ["Tía Mónica", 1, null, null],
      ["Familia Pérez", 4, null, "fam"],
      ["Los primos", 5, null, null],
      ["Pérez, Laura", 1, null, null],
      ["John", 1, "+14155552671", null],
    ]);
  });
  it("reads the cells copied from a spreadsheet, without its header", () => {
    expect(read("Nombre\tCupos\tTeléfono\nLaura\t2\t3001234567\nAndrés\t\t")).toEqual([["Laura", 2, "+573001234567", null], ["Andrés", 1, null, null]]);
  });
  it("says what to check, and never adds a name twice", () => {
    expect(read("josé\nAna, 0\nAna, 2\nana\nLuis; primo\nEva, 6041234567", ["José"])).toEqual([
      "1: Ya está en tu lista.",
      "2: Los cupos van de 1 a 999.",
      ["Ana", 2, null, null],
      "4: Ya está en tu lista.",
      "5: No reconocemos «primo». Después del nombre van los cupos y el teléfono.",
      "6: Revisa el teléfono. Si no es de Colombia, escríbelo con + y su indicativo.",
    ]);
  });
});

it("exports the list for a spreadsheet, without the personal links", () => {
  const guest: OrganizerGuest = { id: "1", name: '=HOLA("x")', phone: "+573001234567", cupos: 3, treatment: "fam", status: "confirmed", token: "A".repeat(24) };
  const csv = guestListCsv([guest]);
  expect(csv).toBe(`\uFEFFNombre;Cupos;Respuesta;Teléfono\r\n"'=HOLA(""x"")";3;"Confirmado";"57 300 123 4567"\r\n`);
  expect(csv).not.toContain(guest.token);
});

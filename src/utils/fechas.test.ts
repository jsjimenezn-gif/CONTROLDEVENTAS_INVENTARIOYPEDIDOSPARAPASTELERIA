import { formatoFecha, sumarDias } from "./fechas";

test("suma días dentro del mes", () => {
  expect(sumarDias("2026-10-27", 7)).toBe("2026-11-03");
});

test("suma días cruzando el año", () => {
  expect(sumarDias("2026-12-30", 5)).toBe("2027-01-04");
});

test("da formato día/mes/año", () => {
  expect(formatoFecha("2026-03-05")).toBe("5/3/2026");
});
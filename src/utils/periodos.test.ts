import { inicioMesISO, inicioSemanaISO } from "./periodos";

test("el lunes es el inicio de la semana", () => {
  expect(inicioSemanaISO("2026-10-28")).toBe("2026-10-26");
});

test("el domingo pertenece a la semana que empezó el lunes anterior", () => {
  expect(inicioSemanaISO("2026-11-01")).toBe("2026-10-26");
});

test("inicio de mes", () => {
  expect(inicioMesISO("2026-11-15")).toBe("2026-11-01");
});
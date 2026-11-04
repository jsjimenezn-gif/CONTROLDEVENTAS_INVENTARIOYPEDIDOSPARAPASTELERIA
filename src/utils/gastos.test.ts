import { gastosPorCategoria, totalGastos } from "./gastos";

const gastos = [
  { categoria: "Alquiler", monto: 500 },
  { categoria: "Luz", monto: 80.5 },
  { categoria: "alquiler", monto: 100 },
];

test("suma gastos por categoría sin distinguir mayúsculas", () => {
  const r = gastosPorCategoria(gastos);
  expect(r).toHaveLength(2);
  expect(r[0].categoria).toBe("Alquiler");
  expect(r[0].total.toFixed(2)).toBe("600.00");
  expect(r[1].categoria).toBe("Luz");
  expect(r[1].total.toFixed(2)).toBe("80.50");
});

test("total de gastos y lista vacía", () => {
  expect(totalGastos(gastos).toFixed(2)).toBe("680.50");
  expect(totalGastos([]).toFixed(2)).toBe("0.00");
});
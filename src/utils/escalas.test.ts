import { precioPorCantidad } from "./escalas";

const escalas = [
  { etiqueta: "Media docena", cantidad_minima: 6, precio_unitario: 18 },
  { etiqueta: "Docena", cantidad_minima: 12, precio_unitario: 16 },
  { etiqueta: "Mayor", cantidad_minima: 25, precio_unitario: 14 },
];

test("usa el precio por unidad si no alcanza ninguna escala", () => {
  expect(precioPorCantidad(20, escalas, 1)).toBe(20);
  expect(precioPorCantidad(20, escalas, 5)).toBe(20);
});

test("usa la escala más alta alcanzada", () => {
  expect(precioPorCantidad(20, escalas, 6)).toBe(18);
  expect(precioPorCantidad(20, escalas, 11)).toBe(18);
  expect(precioPorCantidad(20, escalas, 12)).toBe(16);
  expect(precioPorCantidad(20, escalas, 24)).toBe(16);
  expect(precioPorCantidad(20, escalas, 30)).toBe(14);
});

test("sin escalas devuelve el precio por unidad (o nada)", () => {
  expect(precioPorCantidad(20, [], 50)).toBe(20);
  expect(precioPorCantidad(null, [], 50)).toBeNull();
});
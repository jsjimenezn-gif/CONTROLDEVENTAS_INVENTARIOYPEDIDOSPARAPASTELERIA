import { costoIngrediente, costoUnitarioInsumo } from "./costos";
import { precioObjetivo } from "./precios";
import { margenBrutoPct } from "./margenes";

test("5 kg de harina a S/ 25 cuestan S/ 0.005 por gramo", () => {
  expect(costoUnitarioInsumo(25, 5, "kg")).toBe(0.005);
});

test("350 g de harina cuestan S/ 1.75", () => {
  const porGramo = costoUnitarioInsumo(25, 5, "kg") as number;
  expect(costoIngrediente(350, "g", porGramo).toFixed(2)).toBe("1.75");
});

test("costo 30 con margen 40 % da precio 50", () => {
  const precio = precioObjetivo(30, 40);
  expect(precio && precio.toFixed(2)).toBe("50.00");
});

test("rechaza margen de 100 % o más", () => {
  expect(precioObjetivo(30, 100)).toBeNull();
  expect(precioObjetivo(30, 120)).toBeNull();
});

test("margen bruto de precio 50 y costo 30 es 40 %", () => {
  const margen = margenBrutoPct(50, 30);
  expect(margen && margen.toFixed(0)).toBe("40");
});
import {
  filtrarPorFechas,
  rankingProductos,
  resumirVentas,
} from "./estadisticas";

const ventaA = {
  fecha_venta: "2026-11-01",
  subtotal: 146,
  descuento_monto: 14.6,
  costo_entrega: 5,
  impuesto_monto: 0,
  total: 136.4,
  costo_total: 95,
};

const ventaB = {
  fecha_venta: "2026-11-02",
  subtotal: 100,
  descuento_monto: 0,
  costo_entrega: 0,
  impuesto_monto: 18,
  total: 118,
  costo_total: 60,
};

test("resume ingresos, costos y ganancia de varias ventas", () => {
  const r = resumirVentas([ventaA, ventaB]);
  expect(r.cantidad).toBe(2);
  expect(r.totalVentas.toFixed(2)).toBe("254.40");
  expect(r.ingresoNeto.toFixed(2)).toBe("236.40");
  expect(r.descuentos.toFixed(2)).toBe("14.60");
  expect(r.impuestos.toFixed(2)).toBe("18.00");
  expect(r.costos.toFixed(2)).toBe("155.00");
  expect(r.ganancia.toFixed(2)).toBe("81.40");
  expect(r.margenPct && r.margenPct.toFixed(2)).toBe("34.43");
});

test("sin ventas no hay margen", () => {
  const r = resumirVentas([]);
  expect(r.cantidad).toBe(0);
  expect(r.ganancia.toFixed(2)).toBe("0.00");
  expect(r.margenPct).toBeNull();
});

test("filtra ventas por fechas incluyendo los extremos", () => {
  const lista = [ventaA, ventaB];
  expect(filtrarPorFechas(lista, "2026-11-01", "2026-11-01")).toHaveLength(1);
  expect(filtrarPorFechas(lista, "2026-11-01", "2026-11-02")).toHaveLength(2);
  expect(filtrarPorFechas(lista, "2026-11-03", "2026-11-30")).toHaveLength(0);
});

test("ranking de productos suma cantidades y ordena", () => {
  const ranking = rankingProductos(
    [
      { descripcion: "Torta", cantidad: 8, total_linea: 144, costo_unitario: 11.75 },
      { descripcion: "Torta", cantidad: 2, total_linea: 40, costo_unitario: 11.75 },
      { descripcion: "Alfajor", cantidad: 12, total_linea: 36, costo_unitario: 1.5 },
    ],
    5
  );
  expect(ranking[0].descripcion).toBe("Alfajor");
  expect(ranking[0].cantidad.toFixed(0)).toBe("12");
  expect(ranking[1].descripcion).toBe("Torta");
  expect(ranking[1].cantidad.toFixed(0)).toBe("10");
  expect(ranking[1].ganancia.toFixed(2)).toBe("66.50");
});
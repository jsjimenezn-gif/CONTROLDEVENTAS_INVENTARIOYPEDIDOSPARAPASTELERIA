import Decimal from "decimal.js";
import {
  clavesDelRango,
  detalleProducto,
  periodoAnterior,
  resumenPorModalidad,
  serieTemporal,
  variacionPct,
} from "./reportes";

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

const gastos = [{ fecha: "2026-11-02", categoria: "Alquiler", monto: 25 }];

test("el período anterior tiene la misma duración y termina el día previo", () => {
  expect(periodoAnterior("2026-11-01", "2026-11-07")).toEqual({
    desde: "2026-10-25",
    hasta: "2026-10-31",
  });
  expect(periodoAnterior("2026-11-05", "2026-11-05")).toEqual({
    desde: "2026-11-04",
    hasta: "2026-11-04",
  });
});

test("variación porcentual y falta de base de comparación", () => {
  expect((variacionPct(120, 100) as Decimal).toFixed(1)).toBe("20.0");
  expect((variacionPct(80, 100) as Decimal).toFixed(1)).toBe("-20.0");
  expect(variacionPct(5, 0)).toBeNull();
});

test("serie por día incluye los días sin ventas", () => {
  const serie = serieTemporal([ventaA, ventaB], gastos, "2026-11-01", "2026-11-03", "dia");
  expect(serie).toHaveLength(3);
  expect(serie[0]).toMatchObject({ ingresos: 136.4, costos: 95, ganancia: 41.4, gastos: 0 });
  expect(serie[1]).toMatchObject({ ingresos: 100, costos: 60, ganancia: 40, gastos: 25 });
  expect(serie[2]).toMatchObject({ ingresos: 0, costos: 0, ganancia: 0, gastos: 0 });
});

test("serie por mes junta todo el mes en un punto", () => {
  const serie = serieTemporal([ventaA, ventaB], gastos, "2026-11-01", "2026-11-30", "mes");
  expect(serie).toHaveLength(1);
  expect(serie[0]).toMatchObject({ ingresos: 236.4, costos: 155, ganancia: 81.4, gastos: 25 });
});

test("claves por mes cruzando el año", () => {
  expect(clavesDelRango("2026-11-15", "2027-02-10", "mes")).toEqual([
    "2026-11-01",
    "2026-12-01",
    "2027-01-01",
    "2027-02-01",
  ]);
});

test("resumen por modalidad", () => {
  const filas = resumenPorModalidad([
    { descripcion: "Torta", cantidad: 8, total_linea: 144, costo_unitario: 11.75, modalidad: "mayorista" },
    { descripcion: "Torta", cantidad: 1, total_linea: 20, costo_unitario: 11.75, modalidad: "unidad" },
  ]);
  expect(filas).toHaveLength(2);
  expect(filas[0].modalidad).toBe("unidad");
  expect(filas[0].ganancia.toFixed(2)).toBe("8.25");
  expect(filas[1].modalidad).toBe("mayorista");
  expect(filas[1].ganancia.toFixed(2)).toBe("50.00");
  expect((filas[1].margenPct as Decimal).toFixed(2)).toBe("34.72");
});

test("ganancia por unidad, por docena y margen de un producto", () => {
  const d = detalleProducto({
    descripcion: "Torta",
    cantidad: new Decimal(10),
    ingreso: new Decimal(184),
    costo: new Decimal(117.5),
    ganancia: new Decimal(66.5),
  });
  expect((d.gananciaUnidad as Decimal).toFixed(2)).toBe("6.65");
  expect((d.gananciaDocena as Decimal).toFixed(2)).toBe("79.80");
  expect((d.margenPct as Decimal).toFixed(2)).toBe("36.14");
});
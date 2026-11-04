import { calcularProduccion } from "./produccion";

const base = {
  ingredientes: [
    {
      nombre: "Harina",
      cantidad: 350,
      unidad: "g" as const,
      costoUnitarioBase: 0.005,
    },
  ],
  manoObra: 10,
  electricidad: 0,
  gas: 0,
  agua: 0,
  otros: 0,
  rendimiento: 1,
  cantidadAProducir: 8,
  adicionales: [],
  margenObjetivo: 40,
  precioVentaUnitario: null,
};

test("8 tortas: multiplica ingredientes y mano de obra", () => {
  const r = calcularProduccion(base);
  expect(r.lineas[0].cantidadTotal.toFixed(0)).toBe("2800");
  expect(r.costoIngredientes.toFixed(2)).toBe("14.00");
  expect(r.manoObra.toFixed(2)).toBe("80.00");
  expect(r.costoTotal.toFixed(2)).toBe("94.00");
  expect(r.costoPorUnidad && r.costoPorUnidad.toFixed(2)).toBe("11.75");
  expect(r.precioSugerido && r.precioSugerido.toFixed(2)).toBe("19.58");
});

test("rendimiento 12 y pedido de 24 equivale a 2 recetas", () => {
  const r = calcularProduccion({
    ...base,
    ingredientes: [
      {
        nombre: "Harina",
        cantidad: 600,
        unidad: "g" as const,
        costoUnitarioBase: 0.005,
      },
    ],
    manoObra: 0,
    rendimiento: 12,
    cantidadAProducir: 24,
  });
  expect(r.factor.toFixed(0)).toBe("2");
  expect(r.lineas[0].cantidadTotal.toFixed(0)).toBe("1200");
  expect(r.costoIngredientes.toFixed(2)).toBe("6.00");
});

test("con adicional e ingresos: costo, ganancia y margen", () => {
  const r = calcularProduccion({
    ...base,
    adicionales: [
      { nombre: "Vela", cantidad: 2, costoUnitario: 0.5, precioUnitario: 1 },
    ],
    precioVentaUnitario: 20,
  });
  expect(r.costoAdicionales.toFixed(2)).toBe("1.00");
  expect(r.costoTotal.toFixed(2)).toBe("95.00");
  expect(r.ingresoTotal && r.ingresoTotal.toFixed(2)).toBe("162.00");
  expect(r.ganancia && r.ganancia.toFixed(2)).toBe("67.00");
  expect(r.margenPct && r.margenPct.toFixed(2)).toBe("41.36");
});

test("sin cantidad a producir no hay costo por unidad", () => {
  const r = calcularProduccion({ ...base, cantidadAProducir: 0 });
  expect(r.costoPorUnidad).toBeNull();
  expect(r.costoTotal.toFixed(2)).toBe("0.00");
});
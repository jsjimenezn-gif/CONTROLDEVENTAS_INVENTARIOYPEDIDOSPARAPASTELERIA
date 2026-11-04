import { calcularTotalesCotizacion, totalLinea } from "./cotizacion";

const base = {
  productos: [{ cantidad: 8, precioUnitario: 18, costoUnitario: 11.75 }],
  adicionales: [{ cantidad: 2, precioUnitario: 1, costoUnitario: 0.5 }],
  descuentoTipo: "porcentaje" as const,
  descuentoValor: 10,
  costoEntrega: 5,
  impuestoPorcentaje: 0,
  anticipoPorcentaje: 50,
};

test("coincide con el ejemplo de la base de datos", () => {
  const t = calcularTotalesCotizacion(base);
  expect(t.subtotal.toFixed(2)).toBe("146.00");
  expect(t.descuento.toFixed(2)).toBe("14.60");
  expect(t.total.toFixed(2)).toBe("136.40");
  expect(t.anticipo.toFixed(2)).toBe("68.20");
  expect(t.saldo.toFixed(2)).toBe("68.20");
  expect(t.costoTotal.toFixed(2)).toBe("95.00");
  expect(t.ganancia.toFixed(2)).toBe("41.40");
  expect(t.margenPct && t.margenPct.toFixed(2)).toBe("30.35");
});

test("descuento en monto fijo", () => {
  const t = calcularTotalesCotizacion({
    ...base,
    descuentoTipo: "monto",
    descuentoValor: 20,
  });
  expect(t.descuento.toFixed(2)).toBe("20.00");
  expect(t.total.toFixed(2)).toBe("131.00");
});

test("un descuento mayor al subtotal no es válido", () => {
  const t = calcularTotalesCotizacion({
    ...base,
    descuentoTipo: "monto",
    descuentoValor: 200,
  });
  expect(t.descuentoValido).toBe(false);
});

test("con impuesto del 18 %, anticipo y saldo suman el total", () => {
  const t = calcularTotalesCotizacion({ ...base, impuestoPorcentaje: 18 });
  expect(t.impuesto.toFixed(2)).toBe("24.55");
  expect(t.total.toFixed(2)).toBe("160.95");
  expect(t.anticipo.toFixed(2)).toBe("80.48");
  expect(t.saldo.toFixed(2)).toBe("80.47");
});

test("cada línea se redondea a centavos", () => {
  expect(totalLinea(3, 19.995).toFixed(2)).toBe("59.99");
});
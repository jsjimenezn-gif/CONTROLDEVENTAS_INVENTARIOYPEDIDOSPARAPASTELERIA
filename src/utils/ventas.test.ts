import {
  estadoPagoDe,
  gananciaBrutaVenta,
  margenBrutoVenta,
} from "./ventas";

const venta = {
  subtotal: 146,
  descuento_monto: 14.6,
  costo_entrega: 5,
  costo_total: 95,
};

test("estado de pago pendiente, parcial y pagado", () => {
  expect(estadoPagoDe(136.4, 0)).toBe("pendiente");
  expect(estadoPagoDe(136.4, 68.2)).toBe("parcial");
  expect(estadoPagoDe(136.4, 136.4)).toBe("pagado");
});

test("ganancia bruta de la venta", () => {
  expect(gananciaBrutaVenta(venta).toFixed(2)).toBe("41.40");
});

test("margen bruto de la venta", () => {
  const margen = margenBrutoVenta(venta);
  expect(margen && margen.toFixed(2)).toBe("30.35");
});

test("margen indefinido si no hay ingreso", () => {
  expect(
    margenBrutoVenta({
      subtotal: 0,
      descuento_monto: 0,
      costo_entrega: 0,
      costo_total: 10,
    })
  ).toBeNull();
});
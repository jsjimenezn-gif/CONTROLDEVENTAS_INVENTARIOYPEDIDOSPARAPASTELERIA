import Decimal from "decimal.js";

export type EstadoPago = "pendiente" | "parcial" | "pagado";

// Misma regla que la base de datos
export function estadoPagoDe(total: number, pagado: number): EstadoPago {
  if (pagado >= total) {
    return "pagado";
  }
  if (pagado > 0) {
    return "parcial";
  }
  return "pendiente";
}

interface MontosVenta {
  subtotal: number;
  descuento_monto: number;
  costo_entrega: number;
  costo_total: number;
}

// Ganancia bruta estimada: ingreso sin impuestos menos el costo registrado
export function gananciaBrutaVenta(v: MontosVenta): Decimal {
  return new Decimal(v.subtotal)
    .minus(v.descuento_monto)
    .plus(v.costo_entrega)
    .minus(v.costo_total);
}

export function ingresoNetoVenta(v: MontosVenta): Decimal {
  return new Decimal(v.subtotal).minus(v.descuento_monto).plus(v.costo_entrega);
}

export function margenBrutoVenta(v: MontosVenta): Decimal | null {
  const ingreso = ingresoNetoVenta(v);
  return ingreso.gt(0) ? gananciaBrutaVenta(v).div(ingreso).times(100) : null;
}
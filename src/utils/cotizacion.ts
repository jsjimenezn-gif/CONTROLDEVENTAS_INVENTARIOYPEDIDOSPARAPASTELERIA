import Decimal from "decimal.js";

export type TipoDescuento = "monto" | "porcentaje";

export interface LineaCotizacion {
  cantidad: number;
  precioUnitario: number;
  costoUnitario: number;
}

export interface DatosTotalesCotizacion {
  productos: LineaCotizacion[];
  adicionales: LineaCotizacion[];
  descuentoTipo: TipoDescuento;
  descuentoValor: number;
  costoEntrega: number;
  impuestoPorcentaje: number;
  anticipoPorcentaje: number;
}

export interface TotalesCotizacion {
  subtotal: Decimal;
  descuento: Decimal;
  descuentoValido: boolean;
  entrega: Decimal;
  impuesto: Decimal;
  total: Decimal;
  anticipo: Decimal;
  saldo: Decimal;
  costoTotal: Decimal;
  ingresoNeto: Decimal;
  ganancia: Decimal;
  margenPct: Decimal | null;
}

// Total de una línea: cantidad x precio, redondeado a centavos
export function totalLinea(cantidad: number, precioUnitario: number): Decimal {
  return new Decimal(cantidad).times(precioUnitario).toDecimalPlaces(2);
}

// Misma regla que la función guardar_cotizacion de la base de datos
export function calcularTotalesCotizacion(
  d: DatosTotalesCotizacion
): TotalesCotizacion {
  const todas = [...d.productos, ...d.adicionales];

  const subtotal = todas.reduce(
    (acc, l) => acc.plus(totalLinea(l.cantidad, l.precioUnitario)),
    new Decimal(0)
  );
  const costoTotal = todas.reduce(
    (acc, l) => acc.plus(new Decimal(l.cantidad).times(l.costoUnitario)),
    new Decimal(0)
  );

  const descuento =
    d.descuentoTipo === "porcentaje"
      ? subtotal.times(d.descuentoValor).div(100).toDecimalPlaces(2)
      : new Decimal(d.descuentoValor).toDecimalPlaces(2);
  const descuentoValido =
    d.descuentoValor >= 0 &&
    descuento.lte(subtotal) &&
    (d.descuentoTipo !== "porcentaje" || d.descuentoValor <= 100);

  const entrega = new Decimal(d.costoEntrega).toDecimalPlaces(2);
  const base = subtotal.minus(descuento).plus(entrega);
  const impuesto = base.times(d.impuestoPorcentaje).div(100).toDecimalPlaces(2);
  const total = base.plus(impuesto);
  const anticipo = total.times(d.anticipoPorcentaje).div(100).toDecimalPlaces(2);
  const saldo = total.minus(anticipo);

  // Ganancia bruta estimada: ingreso sin impuestos menos el costo registrado
  const ingresoNeto = base;
  const ganancia = ingresoNeto.minus(costoTotal);
  const margenPct = ingresoNeto.gt(0)
    ? ganancia.div(ingresoNeto).times(100)
    : null;

  return {
    subtotal,
    descuento,
    descuentoValido,
    entrega,
    impuesto,
    total,
    anticipo,
    saldo,
    costoTotal,
    ingresoNeto,
    ganancia,
    margenPct,
  };
}
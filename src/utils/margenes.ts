import Decimal from "decimal.js";

export function gananciaUnitaria(
  precio: Decimal.Value,
  costo: Decimal.Value
): Decimal {
  return new Decimal(precio).minus(costo);
}

// Margen bruto % = ganancia / precio x 100
export function margenBrutoPct(
  precio: Decimal.Value,
  costo: Decimal.Value
): Decimal | null {
  const p = new Decimal(precio);
  if (p.lte(0)) {
    return null;
  }
  return p.minus(costo).div(p).times(100);
}
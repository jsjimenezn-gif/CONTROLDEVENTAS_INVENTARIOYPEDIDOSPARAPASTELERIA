import Decimal from "decimal.js";

// Precio objetivo = costo / (1 - margen). Rechaza márgenes de 100 % o más.
export function precioObjetivo(
  costoUnitario: Decimal.Value,
  margenPct: Decimal.Value
): Decimal | null {
  const costo = new Decimal(costoUnitario);
  const margen = new Decimal(margenPct).div(100);

  if (costo.lt(0) || margen.lt(0) || margen.gte(1)) {
    return null;
  }

  return costo.div(new Decimal(1).minus(margen));
}
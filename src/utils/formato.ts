import Decimal from "decimal.js";

export function aNumero(texto: string): number | null {
  if (texto.trim() === "") {
    return null;
  }
  const n = Number(texto.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function dinero(valor: Decimal.Value): string {
  return (
    "S/ " +
    new Decimal(valor).toNumber().toLocaleString("es-PE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function costoFmt(n: number): string {
  return "S/ " + n.toLocaleString("es-PE", { maximumFractionDigits: 6 });
}

export function cantidadFmt(valor: Decimal.Value): string {
  return new Decimal(valor)
    .toDecimalPlaces(3)
    .toNumber()
    .toLocaleString("es-PE", { maximumFractionDigits: 3 });
}
import Decimal from "decimal.js";

export interface GastoMonto {
  categoria: string;
  monto: number;
}

export interface TotalCategoria {
  categoria: string;
  total: Decimal;
}

export function totalGastos(gastos: GastoMonto[]): Decimal {
  return gastos.reduce((acc, g) => acc.plus(g.monto), new Decimal(0));
}

// Suma por categoría (sin distinguir mayúsculas), de mayor a menor
export function gastosPorCategoria(gastos: GastoMonto[]): TotalCategoria[] {
  const mapa = new Map<string, TotalCategoria>();

  for (const g of gastos) {
    const nombre = g.categoria.trim();
    const clave = nombre.toLowerCase();
    const previo = mapa.get(clave) ?? {
      categoria: nombre,
      total: new Decimal(0),
    };
    previo.total = previo.total.plus(g.monto);
    mapa.set(clave, previo);
  }

  return Array.from(mapa.values()).sort((a, b) =>
    b.total.comparedTo(a.total)
  );
}
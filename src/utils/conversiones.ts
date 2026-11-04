import { UnidadCompra } from "../types/insumo";

export const FACTOR_A_BASE: Record<UnidadCompra, number> = {
  kg: 1000,
  g: 1,
  l: 1000,
  ml: 1,
  unidad: 1,
};

export const UNIDAD_BASE: Record<UnidadCompra, "g" | "ml" | "unidad"> = {
  kg: "g",
  g: "g",
  l: "ml",
  ml: "ml",
  unidad: "unidad",
};

export function aUnidadBase(cantidad: number, unidad: UnidadCompra): number {
  return cantidad * FACTOR_A_BASE[unidad];
}

// Unidades que se pueden usar con un insumo según su unidad base
export function unidadesCompatibles(
  base: "g" | "ml" | "unidad"
): UnidadCompra[] {
  return (Object.keys(UNIDAD_BASE) as UnidadCompra[]).filter(
    (u) => UNIDAD_BASE[u] === base
  );
}
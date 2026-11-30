import Decimal from "decimal.js";
import { Insumo, UnidadCompra } from "../types/insumo";
import { aUnidadBase } from "./conversiones";

export type EstadoStock = "sin_control" | "agotado" | "bajo" | "ok";

type InsumoStock = Pick<Insumo, "stock_actual" | "stock_minimo">;

export function estadoStock(i: InsumoStock): EstadoStock {
  if (i.stock_actual === null) {
    return "sin_control";
  }
  if (i.stock_actual <= 0) {
    return "agotado";
  }
  if (i.stock_minimo !== null && i.stock_actual <= i.stock_minimo) {
    return "bajo";
  }
  return "ok";
}

// Porcentaje de llenado para la barra: el 100 % es el doble del mínimo
export function nivelStockPct(i: InsumoStock): number | null {
  if (i.stock_actual === null || !i.stock_minimo || i.stock_minimo <= 0) {
    return null;
  }
  const pct = (i.stock_actual / (i.stock_minimo * 2)) * 100;
  return Math.max(0, Math.min(100, pct));
}

// Valor del inventario al costo actual de cada insumo
export function valorInventario(
  insumos: Pick<Insumo, "stock_actual" | "costo_unitario">[]
): Decimal {
  return insumos.reduce(
    (acc, i) =>
      i.stock_actual && i.stock_actual > 0
        ? acc.plus(new Decimal(i.stock_actual).times(i.costo_unitario))
        : acc,
    new Decimal(0)
  );
}

// Cuánto comprar para volver al doble del mínimo
export interface SugerenciaCompra {
  id: string;
  nombre: string;
  unidad: "g" | "ml" | "unidad";
  faltante: number;
  costoEstimado: Decimal;
}

export function listaDeCompras(insumos: Insumo[]): SugerenciaCompra[] {
  return insumos
    .filter((i) => {
      const e = estadoStock(i);
      return (e === "bajo" || e === "agotado") && i.stock_minimo !== null;
    })
    .map((i) => {
      const objetivo = (i.stock_minimo ?? 0) * 2;
      const faltante = Math.max(0, objetivo - (i.stock_actual ?? 0));
      return {
        id: i.id,
        nombre: i.nombre,
        unidad: i.unidad_base,
        faltante,
        costoEstimado: new Decimal(faltante).times(i.costo_unitario),
      };
    })
    .filter((s) => s.faltante > 0)
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

// Consumo previsto al producir una cantidad de una receta
export interface IngredienteConsumo {
  insumo_id: string;
  cantidad: number;
  unidad: UnidadCompra;
}

export interface ConsumoPrevisto {
  insumoId: string;
  nombre: string;
  unidad: "g" | "ml" | "unidad";
  necesario: Decimal;
  disponible: number | null; // null: el insumo no tiene control de stock
  alcanza: boolean;
  costo: Decimal;
}

export function consumoProduccion(
  ingredientes: IngredienteConsumo[],
  rendimiento: number,
  cantidadAProducir: number,
  insumos: Insumo[]
): ConsumoPrevisto[] {
  if (rendimiento <= 0 || cantidadAProducir <= 0) {
    return [];
  }
  const factor = new Decimal(cantidadAProducir).div(rendimiento);
  const porInsumo = new Map<string, Decimal>();
  for (const ing of ingredientes) {
    const base = new Decimal(aUnidadBase(ing.cantidad, ing.unidad)).times(
      factor
    );
    porInsumo.set(
      ing.insumo_id,
      (porInsumo.get(ing.insumo_id) ?? new Decimal(0)).plus(base)
    );
  }

  const resultado: ConsumoPrevisto[] = [];
  porInsumo.forEach((necesario, insumoId) => {
    const ins = insumos.find((i) => i.id === insumoId);
    if (!ins) {
      return;
    }
    const disponible = ins.stock_actual;
    resultado.push({
      insumoId,
      nombre: ins.nombre,
      unidad: ins.unidad_base,
      necesario,
      disponible,
      alcanza: disponible === null || necesario.lte(disponible),
      costo: necesario.times(ins.costo_unitario),
    });
  });
  return resultado.sort((a, b) => a.nombre.localeCompare(b.nombre));
}

// Muestra cantidades grandes en kg / l para que se lean mejor
export function cantidadLegible(
  valor: Decimal.Value,
  unidad: "g" | "ml" | "unidad"
): string {
  const n = new Decimal(valor);
  const fmt = (d: Decimal, dec: number) =>
    d
      .toDecimalPlaces(dec)
      .toNumber()
      .toLocaleString("es-PE", { maximumFractionDigits: dec });
  if (unidad === "unidad") {
    return `${fmt(n, 2)} und`;
  }
  if (n.abs().gte(1000)) {
    return `${fmt(n.div(1000), 2)} ${unidad === "g" ? "kg" : "l"}`;
  }
  return `${fmt(n, 1)} ${unidad}`;
}

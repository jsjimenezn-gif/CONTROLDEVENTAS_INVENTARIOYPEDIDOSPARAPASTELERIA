import Decimal from "decimal.js";
import { UnidadCompra } from "../types/insumo";
import { FACTOR_A_BASE } from "./conversiones";

// Costo por gramo, mililitro o unidad de un insumo
export function costoUnitarioInsumo(
  precioCompra: number,
  cantidadComprada: number,
  unidad: UnidadCompra,
  cantidadNeta?: number | null
): number | null {
  const cantidadUtil =
    cantidadNeta && cantidadNeta > 0 ? cantidadNeta : cantidadComprada;
  const enBase = new Decimal(cantidadUtil).times(FACTOR_A_BASE[unidad]);

  if (enBase.lte(0) || precioCompra < 0) {
    return null;
  }

  return new Decimal(precioCompra).div(enBase).toNumber();
}

// Costo de un ingrediente = cantidad (convertida a unidad base) x costo unitario
export function costoIngrediente(
  cantidad: number,
  unidad: UnidadCompra,
  costoUnitarioBase: number
): Decimal {
  return new Decimal(cantidad)
    .times(FACTOR_A_BASE[unidad])
    .times(costoUnitarioBase);
}

export interface LineaCosto {
  cantidad: number;
  unidad: UnidadCompra;
  costoUnitarioBase: number;
}

export interface DatosCostoReceta {
  lineas: LineaCosto[];
  manoObra: number;
  electricidad: number;
  gas: number;
  agua: number;
  otros: number;
  rendimiento: number;
}

export interface ResultadoCostoReceta {
  costoIngredientes: Decimal;
  costoIndirectos: Decimal;
  costoTotal: Decimal;
  costoPorUnidad: Decimal | null;
}

export function calcularCostosReceta(
  datos: DatosCostoReceta
): ResultadoCostoReceta {
  const costoIngredientes = datos.lineas.reduce(
    (acc, l) =>
      acc.plus(costoIngrediente(l.cantidad, l.unidad, l.costoUnitarioBase)),
    new Decimal(0)
  );

  const costoIndirectos = new Decimal(datos.manoObra)
    .plus(datos.electricidad)
    .plus(datos.gas)
    .plus(datos.agua)
    .plus(datos.otros);

  const costoTotal = costoIngredientes.plus(costoIndirectos);
  const costoPorUnidad =
    datos.rendimiento > 0 ? costoTotal.div(datos.rendimiento) : null;

  return { costoIngredientes, costoIndirectos, costoTotal, costoPorUnidad };
}
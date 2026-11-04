import Decimal from "decimal.js";
import { UnidadCompra } from "../types/insumo";
import { costoIngrediente } from "./costos";
import { precioObjetivo } from "./precios";

export interface IngredienteProduccion {
  nombre: string;
  cantidad: number; // por una receta completa
  unidad: UnidadCompra;
  costoUnitarioBase: number;
}

export interface AdicionalPedido {
  nombre: string;
  cantidad: number;
  costoUnitario: number;
  precioUnitario: number; // lo que se cobra al cliente
}

export interface DatosProduccion {
  ingredientes: IngredienteProduccion[];
  manoObra: number;
  electricidad: number;
  gas: number;
  agua: number;
  otros: number;
  rendimiento: number;
  cantidadAProducir: number;
  adicionales: AdicionalPedido[];
  margenObjetivo: number;
  precioVentaUnitario: number | null;
}

export interface LineaProduccion {
  nombre: string;
  cantidadPorReceta: number;
  cantidadTotal: Decimal;
  unidad: UnidadCompra;
  costoUnitarioBase: number;
  costoTotal: Decimal;
}

export interface ResultadoProduccion {
  factor: Decimal;
  lineas: LineaProduccion[];
  costoIngredientes: Decimal;
  manoObra: Decimal;
  indirectos: Decimal;
  costoProduccion: Decimal;
  costoAdicionales: Decimal;
  costoTotal: Decimal;
  costoPorUnidad: Decimal | null;
  precioSugerido: Decimal | null;
  ingresoProductos: Decimal | null;
  ingresoAdicionales: Decimal;
  ingresoTotal: Decimal | null;
  ganancia: Decimal | null;
  margenPct: Decimal | null;
}

export function calcularProduccion(d: DatosProduccion): ResultadoProduccion {
  const hayCantidad = d.cantidadAProducir > 0;
  const factor =
    d.rendimiento > 0 && hayCantidad
      ? new Decimal(d.cantidadAProducir).div(d.rendimiento)
      : new Decimal(0);

  const lineas: LineaProduccion[] = d.ingredientes.map((i) => ({
    nombre: i.nombre,
    cantidadPorReceta: i.cantidad,
    cantidadTotal: new Decimal(i.cantidad).times(factor),
    unidad: i.unidad,
    costoUnitarioBase: i.costoUnitarioBase,
    costoTotal: costoIngrediente(
      i.cantidad,
      i.unidad,
      i.costoUnitarioBase
    ).times(factor),
  }));

  const costoIngredientes = lineas.reduce(
    (acc, l) => acc.plus(l.costoTotal),
    new Decimal(0)
  );
  const manoObra = new Decimal(d.manoObra).times(factor);
  const indirectos = new Decimal(d.electricidad)
    .plus(d.gas)
    .plus(d.agua)
    .plus(d.otros)
    .times(factor);
  const costoProduccion = costoIngredientes.plus(manoObra).plus(indirectos);

  const costoAdicionales = d.adicionales.reduce(
    (acc, a) => acc.plus(new Decimal(a.cantidad).times(a.costoUnitario)),
    new Decimal(0)
  );
  const costoTotal = costoProduccion.plus(costoAdicionales);

  const costoProduccionPorUnidad = hayCantidad
    ? costoProduccion.div(d.cantidadAProducir)
    : null;
  const costoPorUnidad = hayCantidad
    ? costoTotal.div(d.cantidadAProducir)
    : null;
  const precioSugerido = costoProduccionPorUnidad
    ? precioObjetivo(costoProduccionPorUnidad, d.margenObjetivo)
    : null;

  const ingresoProductos =
    d.precioVentaUnitario !== null && d.precioVentaUnitario > 0 && hayCantidad
      ? new Decimal(d.precioVentaUnitario).times(d.cantidadAProducir)
      : null;
  const ingresoAdicionales = d.adicionales.reduce(
    (acc, a) => acc.plus(new Decimal(a.cantidad).times(a.precioUnitario)),
    new Decimal(0)
  );
  const ingresoTotal =
    ingresoProductos === null ? null : ingresoProductos.plus(ingresoAdicionales);
  const ganancia = ingresoTotal === null ? null : ingresoTotal.minus(costoTotal);
  const margenPct =
    ingresoTotal !== null && ganancia !== null && ingresoTotal.gt(0)
      ? ganancia.div(ingresoTotal).times(100)
      : null;

  return {
    factor,
    lineas,
    costoIngredientes,
    manoObra,
    indirectos,
    costoProduccion,
    costoAdicionales,
    costoTotal,
    costoPorUnidad,
    precioSugerido,
    ingresoProductos,
    ingresoAdicionales,
    ingresoTotal,
    ganancia,
    margenPct,
  };
}
import Decimal from "decimal.js";
import {
  ItemParaRanking,
  ProductoRanking,
  VentaParaResumen,
} from "./estadisticas";
import { sumarDias } from "./fechas";
import { inicioMesISO, inicioSemanaISO } from "./periodos";

export type Agrupacion = "dia" | "semana" | "mes";

export interface GastoResumen {
  fecha: string;
  categoria: string;
  monto: number;
}

// Cantidad de días de un rango, ambos extremos incluidos
export function diasEntre(desde: string, hasta: string): number {
  const [y1, m1, d1] = desde.split("-").map(Number);
  const [y2, m2, d2] = hasta.split("-").map(Number);
  const ms = Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1);
  return Math.round(ms / 86400000) + 1;
}

// Período de la misma duración, justo antes del indicado
export function periodoAnterior(
  desde: string,
  hasta: string
): { desde: string; hasta: string } {
  const dias = diasEntre(desde, hasta);
  const anteriorHasta = sumarDias(desde, -1);
  return {
    desde: sumarDias(anteriorHasta, -(dias - 1)),
    hasta: anteriorHasta,
  };
}

// Variación porcentual; null si no hay base de comparación
export function variacionPct(
  actual: Decimal.Value,
  anterior: Decimal.Value
): Decimal | null {
  const a = new Decimal(actual);
  const b = new Decimal(anterior);
  if (b.isZero()) {
    return null;
  }
  return a.minus(b).div(b.abs()).times(100);
}

export function claveDe(fecha: string, agrupacion: Agrupacion): string {
  if (agrupacion === "semana") {
    return inicioSemanaISO(fecha);
  }
  if (agrupacion === "mes") {
    return inicioMesISO(fecha);
  }
  return fecha;
}

function siguienteClave(clave: string, agrupacion: Agrupacion): string {
  if (agrupacion === "semana") {
    return sumarDias(clave, 7);
  }
  if (agrupacion === "mes") {
    return inicioMesISO(sumarDias(clave, 32));
  }
  return sumarDias(clave, 1);
}

export function clavesDelRango(
  desde: string,
  hasta: string,
  agrupacion: Agrupacion
): string[] {
  const claves: string[] = [];
  let actual = claveDe(desde, agrupacion);
  let guardia = 0;
  while (actual <= hasta && guardia < 800) {
    claves.push(actual);
    actual = siguienteClave(actual, agrupacion);
    guardia++;
  }
  return claves;
}

export function etiquetaDe(clave: string, agrupacion: Agrupacion): string {
  const [y, m, d] = clave.split("-");
  if (agrupacion === "mes") {
    return `${m}/${y}`;
  }
  if (agrupacion === "semana") {
    return `Sem. ${d}/${m}`;
  }
  return `${d}/${m}`;
}

export interface PuntoSerie {
  clave: string;
  etiqueta: string;
  ingresos: number;
  costos: number;
  ganancia: number;
  gastos: number;
}

interface Acumulado {
  clave: string;
  ingresos: Decimal;
  costos: Decimal;
  gastos: Decimal;
}

function redondear(d: Decimal): number {
  return d.toDecimalPlaces(2).toNumber();
}

// Ingresos (sin impuestos), costos, ganancia bruta y gastos por día, semana o mes
export function serieTemporal(
  ventas: VentaParaResumen[],
  gastos: GastoResumen[],
  desde: string,
  hasta: string,
  agrupacion: Agrupacion
): PuntoSerie[] {
  const acumulados: Acumulado[] = clavesDelRango(desde, hasta, agrupacion).map(
    (clave) => ({
      clave,
      ingresos: new Decimal(0),
      costos: new Decimal(0),
      gastos: new Decimal(0),
    })
  );
  const indice = new Map<string, Acumulado>();
  acumulados.forEach((a) => indice.set(a.clave, a));

  for (const v of ventas) {
    if (v.fecha_venta < desde || v.fecha_venta > hasta) {
      continue;
    }
    const a = indice.get(claveDe(v.fecha_venta, agrupacion));
    if (!a) {
      continue;
    }
    a.ingresos = a.ingresos.plus(
      new Decimal(v.subtotal).minus(v.descuento_monto).plus(v.costo_entrega)
    );
    a.costos = a.costos.plus(v.costo_total);
  }

  for (const g of gastos) {
    if (g.fecha < desde || g.fecha > hasta) {
      continue;
    }
    const a = indice.get(claveDe(g.fecha, agrupacion));
    if (!a) {
      continue;
    }
    a.gastos = a.gastos.plus(g.monto);
  }

  return acumulados.map((a) => ({
    clave: a.clave,
    etiqueta: etiquetaDe(a.clave, agrupacion),
    ingresos: redondear(a.ingresos),
    costos: redondear(a.costos),
    ganancia: redondear(a.ingresos.minus(a.costos)),
    gastos: redondear(a.gastos),
  }));
}

export interface ItemConModalidad extends ItemParaRanking {
  modalidad: string;
}

export interface FilaModalidad {
  modalidad: string;
  cantidad: Decimal;
  ingreso: Decimal;
  costo: Decimal;
  ganancia: Decimal;
  margenPct: Decimal | null;
}

export function resumenPorModalidad(items: ItemConModalidad[]): FilaModalidad[] {
  const orden = ["unidad", "mayorista", "personalizado"];
  const filas: FilaModalidad[] = [];

  for (const modalidad of orden) {
    const lista = items.filter((i) => i.modalidad === modalidad);
    if (lista.length === 0) {
      continue;
    }
    const cantidad = lista.reduce((acc, i) => acc.plus(i.cantidad), new Decimal(0));
    const ingreso = lista.reduce((acc, i) => acc.plus(i.total_linea), new Decimal(0));
    const costo = lista.reduce(
      (acc, i) => acc.plus(new Decimal(i.cantidad).times(i.costo_unitario)),
      new Decimal(0)
    );
    const ganancia = ingreso.minus(costo);
    filas.push({
      modalidad,
      cantidad,
      ingreso,
      costo,
      ganancia,
      margenPct: ingreso.gt(0) ? ganancia.div(ingreso).times(100) : null,
    });
  }

  return filas;
}

export interface DetalleProducto {
  gananciaUnidad: Decimal | null;
  gananciaDocena: Decimal | null;
  margenPct: Decimal | null;
}

// Ganancia por unidad, por docena (12 unidades) y margen de un producto
export function detalleProducto(p: ProductoRanking): DetalleProducto {
  const gananciaUnidad = p.cantidad.gt(0) ? p.ganancia.div(p.cantidad) : null;
  return {
    gananciaUnidad,
    gananciaDocena: gananciaUnidad ? gananciaUnidad.times(12) : null,
    margenPct: p.ingreso.gt(0) ? p.ganancia.div(p.ingreso).times(100) : null,
  };
}
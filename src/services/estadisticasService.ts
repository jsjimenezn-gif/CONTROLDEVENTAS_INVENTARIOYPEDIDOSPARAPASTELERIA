import Decimal from "decimal.js";
import { supabase } from "../lib/supabase";
import { ItemParaRanking, VentaParaResumen } from "../utils/estadisticas";

// Supabase devuelve como máximo 1000 filas por consulta
export const LIMITE_FILAS = 1000;

export interface VentaDashboard extends VentaParaResumen {
  id: string;
  numero: string;
  cliente_nombre: string;
  estado_pago: string;
  venta_items: ItemParaRanking[];
}

export async function obtenerVentasPeriodo(
  desde: string,
  hasta: string
): Promise<VentaDashboard[]> {
  const { data, error } = await supabase
    .from("ventas")
    .select(
      "id, numero, fecha_venta, cliente_nombre, subtotal, descuento_monto, costo_entrega, impuesto_monto, total, costo_total, estado_pago, venta_items(descripcion, cantidad, total_linea, costo_unitario)"
    )
    .eq("estado_venta", "activa")
    .gte("fecha_venta", desde)
    .lte("fecha_venta", hasta)
    .order("fecha_venta", { ascending: false })
    .limit(LIMITE_FILAS);

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as VentaDashboard[];
}

// Dinero efectivamente cobrado en el período (pagos no anulados)
export async function obtenerCobradoPeriodo(
  desde: string,
  hasta: string
): Promise<Decimal> {
  const { data, error } = await supabase
    .from("pagos")
    .select("monto")
    .eq("anulado", false)
    .gte("fecha", desde)
    .lte("fecha", hasta)
    .limit(LIMITE_FILAS);

  if (error) {
    throw error;
  }

  return ((data ?? []) as unknown as { monto: number }[]).reduce(
    (acc, p) => acc.plus(p.monto),
    new Decimal(0)
  );
}

export interface ResumenCotizaciones {
  emitidas: number; // todas menos borradores
  aceptadas: number;
  totalAceptado: Decimal;
}

export async function obtenerResumenCotizaciones(
  desde: string,
  hasta: string
): Promise<ResumenCotizaciones> {
  const { data, error } = await supabase
    .from("cotizaciones")
    .select("estado, total")
    .gte("fecha_emision", desde)
    .lte("fecha_emision", hasta)
    .limit(LIMITE_FILAS);

  if (error) {
    throw error;
  }

  const filas = (data ?? []) as unknown as { estado: string; total: number }[];
  const emitidas = filas.filter((f) => f.estado !== "borrador");
  const aceptadas = filas.filter((f) => f.estado === "aceptada");
  return {
    emitidas: emitidas.length,
    aceptadas: aceptadas.length,
    totalAceptado: aceptadas.reduce((acc, f) => acc.plus(f.total), new Decimal(0)),
  };
}

export interface Pendientes {
  saldoPorCobrar: Decimal;
  ventasConSaldo: number;
  pedidosPendientes: number;
}

// Saldos y pedidos pendientes de todas las ventas activas
export async function obtenerPendientes(): Promise<Pendientes> {
  const { data, error } = await supabase
    .from("ventas")
    .select("saldo, estado_pedido")
    .eq("estado_venta", "activa")
    .or("saldo.gt.0,estado_pedido.neq.entregado")
    .limit(LIMITE_FILAS);

  if (error) {
    throw error;
  }

  const filas = (data ?? []) as unknown as {
    saldo: number;
    estado_pedido: string;
  }[];
  return {
    saldoPorCobrar: filas.reduce((acc, f) => acc.plus(f.saldo), new Decimal(0)),
    ventasConSaldo: filas.filter((f) => f.saldo > 0).length,
    pedidosPendientes: filas.filter((f) => f.estado_pedido !== "entregado").length,
  };
}

export interface UltimaVenta {
  id: string;
  numero: string;
  fecha_venta: string;
  cliente_nombre: string;
  total: number;
  estado_pago: string;
}

export async function obtenerUltimasVentas(
  limite: number
): Promise<UltimaVenta[]> {
  const { data, error } = await supabase
    .from("ventas")
    .select("id, numero, fecha_venta, cliente_nombre, total, estado_pago")
    .eq("estado_venta", "activa")
    .order("creado_en", { ascending: false })
    .limit(limite);

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as UltimaVenta[];
}

export interface EntregaProxima {
  id: string;
  numero: string;
  cliente_nombre: string;
  cliente_telefono: string;
  fecha_entrega: string;
  estado_pedido: string;
  saldo: number;
  venta_items: { descripcion: string; cantidad: number }[];
}

// Pedidos sin entregar con fecha hasta `hasta` (incluye los atrasados)
export async function obtenerProximasEntregas(
  hasta: string,
  limite = 8
): Promise<EntregaProxima[]> {
  const { data, error } = await supabase
    .from("ventas")
    .select(
      "id, numero, cliente_nombre, cliente_telefono, fecha_entrega, estado_pedido, saldo, venta_items(descripcion, cantidad)"
    )
    .eq("estado_venta", "activa")
    .neq("estado_pedido", "entregado")
    .not("fecha_entrega", "is", null)
    .lte("fecha_entrega", hasta)
    .order("fecha_entrega", { ascending: true })
    .limit(limite);

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as EntregaProxima[];
}
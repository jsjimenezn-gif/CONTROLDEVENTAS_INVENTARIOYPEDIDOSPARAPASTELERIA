import Decimal from "decimal.js";
import { supabase } from "../lib/supabase";

export interface VentaDeCliente {
  id: string;
  numero: string;
  fecha_venta: string;
  total: number;
  total_pagado: number;
  saldo: number;
  estado_pago: string;
  estado_pedido: string;
  estado_venta: string;
}

export interface CotizacionDeCliente {
  id: string;
  numero: string;
  fecha_emision: string;
  total: number;
  estado: string;
}

export interface HistorialClienteDatos {
  ventas: VentaDeCliente[];
  cotizaciones: CotizacionDeCliente[];
}

export async function obtenerHistorialCliente(
  clienteId: string
): Promise<HistorialClienteDatos> {
  const [ventas, cotizaciones] = await Promise.all([
    supabase
      .from("ventas")
      .select(
        "id, numero, fecha_venta, total, total_pagado, saldo, estado_pago, estado_pedido, estado_venta"
      )
      .eq("cliente_id", clienteId)
      .order("fecha_venta", { ascending: false })
      .limit(200),
    supabase
      .from("cotizaciones")
      .select("id, numero, fecha_emision, total, estado")
      .eq("cliente_id", clienteId)
      .order("fecha_emision", { ascending: false })
      .limit(200),
  ]);

  if (ventas.error) {
    throw ventas.error;
  }
  if (cotizaciones.error) {
    throw cotizaciones.error;
  }

  return {
    ventas: (ventas.data ?? []) as unknown as VentaDeCliente[],
    cotizaciones: (cotizaciones.data ?? []) as unknown as CotizacionDeCliente[],
  };
}

// Saldo pendiente por cliente: { idCliente: saldo }
export async function obtenerSaldosPorCliente(): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from("ventas")
    .select("cliente_id, saldo")
    .eq("estado_venta", "activa")
    .gt("saldo", 0)
    .limit(1000);

  if (error) {
    throw error;
  }

  const acumulado: Record<string, Decimal> = {};
  const filas = (data ?? []) as unknown as { cliente_id: string; saldo: number }[];
  for (const f of filas) {
    acumulado[f.cliente_id] = (acumulado[f.cliente_id] ?? new Decimal(0)).plus(
      f.saldo
    );
  }

  const resultado: Record<string, number> = {};
  Object.keys(acumulado).forEach((id) => {
    resultado[id] = acumulado[id].toNumber();
  });
  return resultado;
}
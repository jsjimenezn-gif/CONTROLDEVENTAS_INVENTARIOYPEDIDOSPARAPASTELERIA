import { supabase } from "../lib/supabase";
import { VentaParaResumen } from "../utils/estadisticas";
import { GastoResumen, ItemConModalidad } from "../utils/reportes";
import { LIMITE_FILAS } from "./estadisticasService";

export interface VentaReporte extends VentaParaResumen {
  id: string;
  numero: string;
  venta_items: ItemConModalidad[];
}

export async function obtenerVentasReporte(
  desde: string,
  hasta: string
): Promise<VentaReporte[]> {
  const { data, error } = await supabase
    .from("ventas")
    .select(
      "id, numero, fecha_venta, subtotal, descuento_monto, costo_entrega, impuesto_monto, total, costo_total, venta_items(descripcion, cantidad, total_linea, costo_unitario, modalidad)"
    )
    .eq("estado_venta", "activa")
    .gte("fecha_venta", desde)
    .lte("fecha_venta", hasta)
    .order("fecha_venta", { ascending: false })
    .limit(LIMITE_FILAS);

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as VentaReporte[];
}

// Gastos vigentes (no anulados) del período
export async function obtenerGastosReporte(
  desde: string,
  hasta: string
): Promise<GastoResumen[]> {
  const { data, error } = await supabase
    .from("gastos")
    .select("fecha, categoria, monto")
    .eq("anulado", false)
    .gte("fecha", desde)
    .lte("fecha", hasta)
    .limit(LIMITE_FILAS);

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as GastoResumen[];
}
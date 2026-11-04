import { supabase } from "../lib/supabase";
import {
  Cotizacion,
  CotizacionAdicionalDatos,
  CotizacionDatos,
  CotizacionItemDatos,
  EstadoCotizacion,
} from "../types/cotizacion";

const CONSULTA = "*, cotizacion_items(*), cotizacion_adicionales(*)";

export async function obtenerCotizaciones(): Promise<Cotizacion[]> {
  const { data, error } = await supabase
    .from("cotizaciones")
    .select(CONSULTA)
    .order("creado_en", { ascending: false })
    .limit(300);

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as Cotizacion[];
}

export async function marcarVencidas() {
  const { error } = await supabase.rpc("marcar_cotizaciones_vencidas");
  if (error) {
    throw error;
  }
}

// Guarda la cotización completa en una sola operación (null = crear nueva)
export async function guardarCotizacion(
  id: string | null,
  datos: CotizacionDatos,
  items: CotizacionItemDatos[],
  adicionales: CotizacionAdicionalDatos[]
): Promise<string> {
  const { data, error } = await supabase.rpc("guardar_cotizacion", {
    p_id: id,
    p_datos: datos,
    p_items: items,
    p_adicionales: adicionales,
  });

  if (error) {
    throw error;
  }

  return data as string;
}

export async function cambiarEstadoCotizacion(
  id: string,
  estado: EstadoCotizacion
) {
  const { error } = await supabase
    .from("cotizaciones")
    .update({ estado })
    .eq("id", id);

  if (error) {
    throw error;
  }
}

// Solo se pueden eliminar borradores
export async function eliminarBorrador(id: string) {
  const { error } = await supabase
    .from("cotizaciones")
    .delete()
    .eq("id", id)
    .eq("estado", "borrador");

  if (error) {
    throw error;
  }
}
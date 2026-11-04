import { supabase } from "../lib/supabase";
import { Gasto, GastoDatos } from "../types/gasto";

export async function obtenerGastos(
  desde: string,
  hasta: string
): Promise<Gasto[]> {
  const { data, error } = await supabase
    .from("gastos")
    .select("*")
    .gte("fecha", desde)
    .lte("fecha", hasta)
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false })
    .limit(1000);

  if (error) {
    throw error;
  }

  return (data ?? []) as Gasto[];
}

export async function crearGasto(datos: GastoDatos) {
  const { error } = await supabase.from("gastos").insert(datos);
  if (error) {
    throw error;
  }
}

export async function actualizarGasto(id: string, datos: GastoDatos) {
  const { error } = await supabase.from("gastos").update(datos).eq("id", id);
  if (error) {
    throw error;
  }
}

// No se borra: se anula con un motivo
export async function anularGasto(id: string, motivo: string) {
  const { error } = await supabase
    .from("gastos")
    .update({
      anulado: true,
      anulado_motivo: motivo,
      anulado_en: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    throw error;
  }
}
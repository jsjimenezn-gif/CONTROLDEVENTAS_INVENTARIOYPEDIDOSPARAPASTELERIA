import { supabase } from "../lib/supabase";
import { Insumo, InsumoForm } from "../types/insumo";

export async function obtenerInsumos(): Promise<Insumo[]> {
  const { data, error } = await supabase
    .from("insumos")
    .select("*")
    .eq("activo", true)
    .order("nombre");

  if (error) {
    throw error;
  }

  return (data ?? []) as Insumo[];
}

export async function crearInsumo(datos: InsumoForm) {
  const { error } = await supabase.from("insumos").insert(datos);
  if (error) {
    throw error;
  }
}

export async function actualizarInsumo(id: string, datos: InsumoForm) {
  const { error } = await supabase.from("insumos").update(datos).eq("id", id);
  if (error) {
    throw error;
  }
}

// No se borra de verdad: se oculta, para no romper recetas futuras
export async function archivarInsumo(id: string) {
  const { error } = await supabase
    .from("insumos")
    .update({ activo: false })
    .eq("id", id);
  if (error) {
    throw error;
  }
}
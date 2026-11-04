import { supabase } from "../lib/supabase";
import { Adicional, AdicionalDatos } from "../types/adicional";

export async function obtenerAdicionales(): Promise<Adicional[]> {
  const { data, error } = await supabase
    .from("adicionales")
    .select("*")
    .eq("activo", true)
    .order("nombre");

  if (error) {
    throw error;
  }

  return (data ?? []) as Adicional[];
}

export async function crearAdicional(datos: AdicionalDatos) {
  const { error } = await supabase.from("adicionales").insert(datos);
  if (error) {
    throw error;
  }
}

export async function actualizarAdicional(id: string, datos: AdicionalDatos) {
  const { error } = await supabase
    .from("adicionales")
    .update(datos)
    .eq("id", id);
  if (error) {
    throw error;
  }
}

// No se borra de verdad: se oculta
export async function archivarAdicional(id: string) {
  const { error } = await supabase
    .from("adicionales")
    .update({ activo: false })
    .eq("id", id);
  if (error) {
    throw error;
  }
}
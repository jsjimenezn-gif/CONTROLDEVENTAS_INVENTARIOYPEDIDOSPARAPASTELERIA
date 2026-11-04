import { supabase } from "../lib/supabase";

export async function obtenerProductos() {
  const { data, error } = await supabase
    .from("productos")
    .select("*");

  if (error) {
    throw error;
  }

  return data;
}
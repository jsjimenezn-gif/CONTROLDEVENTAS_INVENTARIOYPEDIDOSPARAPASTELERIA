import { supabase } from "../lib/supabase";
import { IngredienteForm, Receta, RecetaForm } from "../types/receta";

const CONSULTA =
  "*, receta_ingredientes(id, insumo_id, cantidad, unidad, orden, insumos(id, nombre, costo_unitario, unidad_base)), receta_precios(id, etiqueta, cantidad_minima, precio_unitario)";

export async function obtenerRecetas(): Promise<Receta[]> {
  const { data, error } = await supabase
    .from("recetas")
    .select(CONSULTA)
    .eq("activo", true)
    .order("nombre");

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as Receta[];
}

// Guarda la receta y sus ingredientes en una sola operación
export async function guardarReceta(
  id: string | null,
  datos: RecetaForm,
  ingredientes: IngredienteForm[]
): Promise<string> {
  const { data, error } = await supabase.rpc("guardar_receta", {
    p_id: id,
    p_datos: datos,
    p_ingredientes: ingredientes,
  });

  if (error) {
    throw error;
  }

  return data as string;
}

// No se borra de verdad: se oculta
export async function archivarReceta(id: string) {
  const { error } = await supabase
    .from("recetas")
    .update({ activo: false })
    .eq("id", id);

  if (error) {
    throw error;
  }
}

export interface PrecioEscalaDatos {
  etiqueta: string;
  cantidad_minima: number;
  precio_unitario: number;
}

// Guarda el precio por unidad y las escalas de una receta en una sola operación
export async function guardarPreciosReceta(
  recetaId: string,
  precioUnidad: number | null,
  escalas: PrecioEscalaDatos[]
) {
  const { error } = await supabase.rpc("guardar_precios_receta", {
    p_receta_id: recetaId,
    p_precio_unidad: precioUnidad,
    p_precios: escalas,
  });

  if (error) {
    throw error;
  }
}
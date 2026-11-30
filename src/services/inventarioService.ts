import { supabase } from "../lib/supabase";
import { UnidadCompra } from "../types/insumo";
import { MovimientoInventario, TipoMovimiento } from "../types/inventario";

export async function obtenerMovimientos(filtros: {
  insumoId?: string;
  tipo?: TipoMovimiento | "";
  limite?: number;
}): Promise<MovimientoInventario[]> {
  let q = supabase
    .from("movimientos_inventario")
    .select("*, insumos(nombre, unidad_base)")
    .order("creado_en", { ascending: false })
    .limit(filtros.limite ?? 200);

  if (filtros.insumoId) {
    q = q.eq("insumo_id", filtros.insumoId);
  }
  if (filtros.tipo) {
    q = q.eq("tipo", filtros.tipo);
  }

  const { data, error } = await q;
  if (error) {
    throw error;
  }
  return (data ?? []) as unknown as MovimientoInventario[];
}

export async function registrarCompra(datos: {
  insumoId: string;
  cantidad: number;
  unidad: UnidadCompra;
  precioTotal: number;
  actualizarPrecio: boolean;
  referencia: string;
}) {
  const { error } = await supabase.rpc("registrar_compra_insumo", {
    p_insumo_id: datos.insumoId,
    p_cantidad: datos.cantidad,
    p_unidad: datos.unidad,
    p_precio_total: datos.precioTotal,
    p_actualizar_precio: datos.actualizarPrecio,
    p_referencia: datos.referencia,
  });
  if (error) {
    throw error;
  }
}

export async function registrarMerma(
  insumoId: string,
  cantidadBase: number,
  motivo: string
) {
  const { error } = await supabase.rpc("registrar_merma_insumo", {
    p_insumo_id: insumoId,
    p_cantidad_base: cantidadBase,
    p_motivo: motivo,
  });
  if (error) {
    throw error;
  }
}

export async function ajustarStock(
  insumoId: string,
  stockContado: number,
  motivo: string
) {
  const { error } = await supabase.rpc("ajustar_stock_insumo", {
    p_insumo_id: insumoId,
    p_stock_contado: stockContado,
    p_motivo: motivo,
  });
  if (error) {
    throw error;
  }
}

export async function registrarProduccion(
  recetaId: string,
  cantidad: number,
  referencia: string
): Promise<string> {
  const { data, error } = await supabase.rpc("registrar_produccion", {
    p_receta_id: recetaId,
    p_cantidad: cantidad,
    p_referencia: referencia,
  });
  if (error) {
    throw error;
  }
  return data as string;
}

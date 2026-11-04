import { supabase } from "../lib/supabase";
import {
  CambiosPedido,
  FiltrosVentas,
  PagoDatos,
  RegistroAuditoria,
  Venta,
} from "../types/venta";

const CONSULTA = "*, venta_items(*), venta_adicionales(*), pagos(*)";

function limpiar(texto: string): string {
  return texto.replace(/[,()%*]/g, " ").trim();
}

export interface ResultadoVentas {
  ventas: Venta[];
  total: number;
}

// Búsqueda con filtros y paginación (pagina empieza en 1)
export async function buscarVentas(
  f: FiltrosVentas,
  pagina: number,
  tamano: number
): Promise<ResultadoVentas> {
  const producto = limpiar(f.producto);
  const usaItems = producto !== "" || f.modalidad !== "";
  const columnas = usaItems ? "id, venta_items!inner(id)" : CONSULTA;

  let q = supabase.from("ventas").select(columnas, { count: "exact" });

  if (f.desde) {
    q = q.gte("fecha_venta", f.desde);
  }
  if (f.hasta) {
    q = q.lte("fecha_venta", f.hasta);
  }
  if (f.clienteId) {
    q = q.eq("cliente_id", f.clienteId);
  }
  if (f.estadoPago) {
    q = q.eq("estado_pago", f.estadoPago);
  }
  if (f.estadoVenta) {
    q = q.eq("estado_venta", f.estadoVenta);
  }
  if (producto) {
    q = q.ilike("venta_items.descripcion", `%${producto}%`);
  }
  if (f.modalidad) {
    q = q.eq("venta_items.modalidad", f.modalidad);
  }
  const texto = limpiar(f.texto);
  if (texto) {
    q = q.or(
      `numero.ilike.%${texto}%,cliente_nombre.ilike.%${texto}%,cliente_telefono.ilike.%${texto}%`
    );
  }

  const desdeFila = (pagina - 1) * tamano;
  const { data, error, count } = await q
    .order("fecha_venta", { ascending: false })
    .order("creado_en", { ascending: false })
    .range(desdeFila, desdeFila + tamano - 1);

  if (error) {
    throw error;
  }

  const total = count ?? 0;
  if (!usaItems) {
    return { ventas: (data ?? []) as unknown as Venta[], total };
  }

  // Con filtros por producto o modalidad: se piden completas las ventas de la página
  const ids = ((data ?? []) as unknown as { id: string }[]).map((r) => r.id);
  if (ids.length === 0) {
    return { ventas: [], total };
  }

  const completas = await supabase
    .from("ventas")
    .select(CONSULTA)
    .in("id", ids)
    .order("fecha_venta", { ascending: false })
    .order("creado_en", { ascending: false });

  if (completas.error) {
    throw completas.error;
  }

  return { ventas: (completas.data ?? []) as unknown as Venta[], total };
}

// Convierte una cotización aceptada en venta (con anticipo opcional)
export async function convertirCotizacionEnVenta(
  cotizacionId: string,
  fechaEntrega: string | null,
  pago: PagoDatos | null
): Promise<string> {
  const { data, error } = await supabase.rpc("convertir_cotizacion_en_venta", {
    p_cotizacion_id: cotizacionId,
    p_fecha_entrega: fechaEntrega,
    p_pago: pago,
  });

  if (error) {
    throw error;
  }

  return data as string;
}

export async function registrarPago(
  ventaId: string,
  datos: PagoDatos
): Promise<string> {
  const { data, error } = await supabase.rpc("registrar_pago", {
    p_venta_id: ventaId,
    p_datos: datos,
  });

  if (error) {
    throw error;
  }

  return data as string;
}

export async function anularPago(pagoId: string, motivo: string) {
  const { error } = await supabase.rpc("anular_pago", {
    p_pago_id: pagoId,
    p_motivo: motivo,
  });

  if (error) {
    throw error;
  }
}

export async function anularVenta(ventaId: string, motivo: string) {
  const { error } = await supabase.rpc("anular_venta", {
    p_venta_id: ventaId,
    p_motivo: motivo,
  });

  if (error) {
    throw error;
  }
}

// Solo se permiten cambios de estado del pedido, fecha de entrega y observaciones
export async function actualizarPedido(
  ventaId: string,
  cambios: CambiosPedido
) {
  const { error } = await supabase
    .from("ventas")
    .update(cambios)
    .eq("id", ventaId);

  if (error) {
    throw error;
  }
}

// Historial de cambios de una venta y de sus pagos
export async function obtenerAuditoriaVenta(
  venta: Venta
): Promise<RegistroAuditoria[]> {
  const ids = [venta.id, ...venta.pagos.map((p) => p.id)];
  const { data, error } = await supabase
    .from("auditoria")
    .select("*")
    .in("registro_id", ids)
    .order("creado_en", { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []) as RegistroAuditoria[];
}

// Ventas activas por cotización: { idCotizacion: "VTA-2026-00001" }
export async function obtenerVentasPorCotizacion(): Promise<
  Record<string, string>
> {
  const { data, error } = await supabase
    .from("ventas")
    .select("cotizacion_id, numero")
    .eq("estado_venta", "activa")
    .not("cotizacion_id", "is", null);

  if (error) {
    throw error;
  }

  const mapa: Record<string, string> = {};
  const filas = (data ?? []) as unknown as {
    cotizacion_id: string;
    numero: string;
  }[];
  for (const fila of filas) {
    mapa[fila.cotizacion_id] = fila.numero;
  }
  return mapa;
}
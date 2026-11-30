export type TipoMovimiento =
  | "inicial"
  | "compra"
  | "produccion"
  | "merma"
  | "ajuste";

export interface MovimientoInventario {
  id: string;
  insumo_id: string;
  tipo: TipoMovimiento;
  cantidad: number; // + entra, - sale, en la unidad base del insumo
  stock_anterior: number;
  stock_nuevo: number;
  costo_total: number | null;
  receta_id: string | null;
  produccion_id: string | null;
  referencia: string | null;
  motivo: string | null;
  creado_en: string;
  insumos: { nombre: string; unidad_base: "g" | "ml" | "unidad" } | null;
}

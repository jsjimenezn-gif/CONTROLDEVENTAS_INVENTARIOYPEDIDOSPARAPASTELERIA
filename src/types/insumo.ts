export type UnidadCompra = "kg" | "g" | "l" | "ml" | "unidad";

export interface Insumo {
  id: string;
  nombre: string;
  categoria: string | null;
  marca_proveedor: string | null;
  precio_compra: number;
  cantidad_comprada: number;
  unidad_compra: UnidadCompra;
  cantidad_neta: number | null;
  unidad_base: "g" | "ml" | "unidad";
  costo_unitario: number;
  stock_actual: number | null;
  stock_minimo: number | null;
  observaciones: string | null;
  activo: boolean;
  precio_actualizado_en: string;
}

export interface InsumoForm {
  nombre: string;
  categoria: string | null;
  marca_proveedor: string | null;
  precio_compra: number;
  cantidad_comprada: number;
  unidad_compra: UnidadCompra;
  cantidad_neta: number | null;
  stock_actual: number | null;
  stock_minimo: number | null;
  observaciones: string | null;
}
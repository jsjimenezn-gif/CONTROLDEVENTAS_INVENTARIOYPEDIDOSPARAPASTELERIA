import { UnidadCompra } from "./insumo";

export type EstadoReceta = "borrador" | "activa";

export interface IngredienteReceta {
  id: string;
  insumo_id: string;
  cantidad: number;
  unidad: UnidadCompra;
  orden: number;
  insumos: {
    id: string;
    nombre: string;
    costo_unitario: number;
    unidad_base: "g" | "ml" | "unidad";
  } | null;
}

export interface PrecioReceta {
  id: string;
  etiqueta: string;
  cantidad_minima: number;
  precio_unitario: number;
}

export interface Receta {
  id: string;
  nombre: string;
  descripcion: string | null;
  categoria: string | null;
  foto_url: string | null;
  rendimiento: number;
  unidad_rendimiento: string;
  mano_obra: number;
  costo_electricidad: number;
  costo_gas: number;
  costo_agua: number;
  otros_indirectos: number;
  margen_objetivo: number;
  precio_venta_unidad: number | null;
  estado: EstadoReceta;
  activo: boolean;
  receta_ingredientes: IngredienteReceta[];
  receta_precios: PrecioReceta[];
}

export interface RecetaForm {
  nombre: string;
  descripcion: string | null;
  categoria: string | null;
  rendimiento: number;
  unidad_rendimiento: string;
  mano_obra: number;
  costo_electricidad: number;
  costo_gas: number;
  costo_agua: number;
  otros_indirectos: number;
  margen_objetivo: number;
  precio_venta_unidad: number | null;
  estado: EstadoReceta;
}

export interface IngredienteForm {
  insumo_id: string;
  cantidad: number;
  unidad: UnidadCompra;
}
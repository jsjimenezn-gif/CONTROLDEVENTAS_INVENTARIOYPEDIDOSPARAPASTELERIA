export type EstadoCotizacion =
  | "borrador"
  | "enviada"
  | "aceptada"
  | "rechazada"
  | "vencida";

export interface CotizacionItem {
  id: string;
  receta_id: string | null;
  descripcion: string;
  unidad: string | null;
  cantidad: number;
  precio_unitario: number;
  costo_unitario: number;
  origen_precio: string | null;
  total_linea: number;
  orden: number;
}

export interface CotizacionAdicional {
  id: string;
  adicional_id: string | null;
  nombre: string;
  cantidad: number;
  costo_unitario: number;
  precio_unitario: number;
  total_linea: number;
  orden: number;
}

export interface Cotizacion {
  id: string;
  numero: string;
  cliente_id: string;
  cliente_nombre: string;
  cliente_telefono: string;
  estado: EstadoCotizacion;
  fecha_emision: string;
  fecha_vencimiento: string;
  tiempo_preparacion: string | null;
  instrucciones: string | null;
  observaciones: string | null;
  condiciones: string | null;
  subtotal: number;
  descuento_tipo: "monto" | "porcentaje";
  descuento_valor: number;
  descuento_monto: number;
  costo_entrega: number;
  impuesto_nombre: string | null;
  impuesto_porcentaje: number;
  impuesto_monto: number;
  total: number;
  anticipo_porcentaje: number;
  anticipo_monto: number;
  saldo: number;
  costo_total: number;
  creado_en: string;
  cotizacion_items: CotizacionItem[];
  cotizacion_adicionales: CotizacionAdicional[];
}

export interface CotizacionDatos {
  cliente_id: string;
  fecha_emision: string;
  fecha_vencimiento: string;
  tiempo_preparacion: string | null;
  instrucciones: string | null;
  observaciones: string | null;
  condiciones: string | null;
  descuento_tipo: "monto" | "porcentaje";
  descuento_valor: number;
  costo_entrega: number;
  impuesto_nombre: string | null;
  impuesto_porcentaje: number;
  anticipo_porcentaje: number;
}

export interface CotizacionItemDatos {
  receta_id: string | null;
  descripcion: string;
  unidad: string | null;
  cantidad: number;
  precio_unitario: number;
  costo_unitario: number;
  origen_precio: string | null;
}

export interface CotizacionAdicionalDatos {
  adicional_id: string | null;
  nombre: string;
  cantidad: number;
  costo_unitario: number;
  precio_unitario: number;
}
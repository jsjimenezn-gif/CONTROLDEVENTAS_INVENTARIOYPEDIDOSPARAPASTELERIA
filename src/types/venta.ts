export type EstadoPago = "pendiente" | "parcial" | "pagado";
export type EstadoPedido = "pendiente" | "en_preparacion" | "entregado";
export type EstadoVenta = "activa" | "anulada";
export type Modalidad = "unidad" | "mayorista" | "personalizado";
export type ConceptoPago = "anticipo" | "abono" | "saldo";

export interface Pago {
  id: string;
  venta_id: string;
  fecha: string;
  monto: number;
  metodo: string;
  referencia: string | null;
  concepto: ConceptoPago;
  anulado: boolean;
  anulado_motivo: string | null;
  anulado_en: string | null;
  creado_en: string;
}

export interface VentaItem {
  id: string;
  receta_id: string | null;
  descripcion: string;
  unidad: string | null;
  cantidad: number;
  precio_unitario: number;
  costo_unitario: number;
  origen_precio: string | null;
  modalidad: Modalidad;
  total_linea: number;
  orden: number;
}

export interface VentaAdicional {
  id: string;
  adicional_id: string | null;
  nombre: string;
  cantidad: number;
  costo_unitario: number;
  precio_unitario: number;
  total_linea: number;
  orden: number;
}

export interface Venta {
  id: string;
  numero: string;
  cotizacion_id: string | null;
  cliente_id: string;
  cliente_nombre: string;
  cliente_telefono: string;
  fecha_venta: string;
  fecha_entrega: string | null;
  estado_pedido: EstadoPedido;
  estado_venta: EstadoVenta;
  anulada_motivo: string | null;
  anulada_en: string | null;
  subtotal: number;
  descuento_tipo: "monto" | "porcentaje";
  descuento_valor: number;
  descuento_monto: number;
  costo_entrega: number;
  impuesto_nombre: string | null;
  impuesto_porcentaje: number;
  impuesto_monto: number;
  total: number;
  costo_total: number;
  anticipo_pactado: number;
  total_pagado: number;
  saldo: number;
  estado_pago: EstadoPago;
  observaciones: string | null;
  creado_en: string;
  venta_items: VentaItem[];
  venta_adicionales: VentaAdicional[];
  pagos: Pago[];
}

export interface FiltrosVentas {
  texto: string;
  desde: string;
  hasta: string;
  clienteId: string;
  producto: string;
  modalidad: "" | Modalidad;
  estadoPago: "" | EstadoPago;
  estadoVenta: "" | EstadoVenta;
}

export interface PagoDatos {
  monto: number;
  metodo: string;
  referencia: string | null;
  fecha: string;
  concepto: ConceptoPago;
}

export interface CambiosPedido {
  estado_pedido?: EstadoPedido;
  fecha_entrega?: string | null;
  observaciones?: string | null;
}

export interface RegistroAuditoria {
  id: string;
  tabla: string;
  registro_id: string;
  accion: string;
  detalle: Record<string, unknown> | null;
  usuario_id: string | null;
  creado_en: string;
}
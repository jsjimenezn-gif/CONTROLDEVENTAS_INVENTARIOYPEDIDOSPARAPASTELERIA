export interface Adicional {
  id: string;
  nombre: string;
  categoria: string | null;
  costo_unitario: number;
  precio_cliente: number;
  observaciones: string | null;
  activo: boolean;
}

export interface AdicionalDatos {
  nombre: string;
  categoria: string | null;
  costo_unitario: number;
  precio_cliente: number;
  observaciones: string | null;
}
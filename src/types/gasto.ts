export interface Gasto {
  id: string;
  fecha: string;
  categoria: string;
  descripcion: string;
  monto: number;
  metodo: string | null;
  proveedor: string | null;
  observaciones: string | null;
  anulado: boolean;
  anulado_motivo: string | null;
  creado_en: string;
}

export interface GastoDatos {
  fecha: string;
  categoria: string;
  descripcion: string;
  monto: number;
  metodo: string | null;
  proveedor: string | null;
  observaciones: string | null;
}
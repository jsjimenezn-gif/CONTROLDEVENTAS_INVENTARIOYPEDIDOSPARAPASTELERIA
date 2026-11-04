export interface Cliente {
  id: string;
  nombre: string;
  telefono: string;
  correo: string | null;
  direccion_entrega: string | null;
  observaciones: string | null;
  activo: boolean;
  creado_en: string;
}

export interface ClienteDatos {
  nombre: string;
  telefono: string;
  correo: string | null;
  direccion_entrega: string | null;
  observaciones: string | null;
}
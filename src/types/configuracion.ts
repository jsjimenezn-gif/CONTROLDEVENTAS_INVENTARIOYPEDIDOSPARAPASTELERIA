export interface Configuracion {
  id: boolean;
  nombre_comercial: string;
  logo_url: string | null;
  telefono_whatsapp: string | null;
  tiktok: string | null;
  instagram: string | null;
  facebook: string | null;
  correo: string | null;
  direccion: string | null;
  moneda_codigo: string;
  moneda_simbolo: string;
  aplicar_impuestos: boolean;
  impuesto_nombre: string;
  impuesto_porcentaje: number;
  validez_dias: number;
  anticipo_porcentaje: number;
  condiciones_comerciales: string | null;
  control_inventario: boolean;
  metodos_pago: string[];
}

export interface ConfiguracionDatos {
  nombre_comercial: string;
  logo_url: string | null;
  telefono_whatsapp: string | null;
  tiktok: string | null;
  instagram: string | null;
  facebook: string | null;
  correo: string | null;
  direccion: string | null;
  aplicar_impuestos: boolean;
  impuesto_nombre: string;
  impuesto_porcentaje: number;
  validez_dias: number;
  anticipo_porcentaje: number;
  condiciones_comerciales: string | null;
  control_inventario: boolean;
  metodos_pago: string[];
}
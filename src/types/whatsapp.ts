export type EstadoConexionWA = "desconectado" | "esperando_qr" | "conectado";

export interface ConexionWA {
  estado: EstadoConexionWA;
  qr: string | null;
  numero: string | null;
  actualizado_en: string;
}

export interface ChatWA {
  jid: string;
  telefono: string | null;
  nombre: string | null;
  cliente_id: string | null;
  ultimo_mensaje: string | null;
  ultimo_en: string | null;
  no_leidos: number;
  clientes: { nombre: string } | null;
}

export type EstadoMensajeWA = "recibido" | "pendiente" | "enviado" | "error";

export interface MensajeWA {
  id: string;
  wa_id: string | null;
  chat_jid: string;
  de_mi: boolean;
  texto: string;
  tipo: string;
  estado: EstadoMensajeWA;
  error: string | null;
  creado_en: string;
}

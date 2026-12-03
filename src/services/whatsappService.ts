// Chats de WhatsApp: el panel solo lee y deja mensajes 'pendiente';
// el servicio de la carpeta whatsapp/ es quien habla con WhatsApp.
import { supabase } from "../lib/supabase";
import { ChatWA, ConexionWA, MensajeWA } from "../types/whatsapp";

export async function obtenerConexion(): Promise<ConexionWA | null> {
  const { data, error } = await supabase
    .from("wa_conexion")
    .select("estado, qr, numero, actualizado_en")
    .maybeSingle();
  if (error) throw error;
  return data as ConexionWA | null;
}

export async function obtenerChats(): Promise<ChatWA[]> {
  const { data, error } = await supabase
    .from("wa_chats")
    .select("*, clientes(nombre)")
    .order("ultimo_en", { ascending: false, nullsFirst: false })
    .limit(300);
  if (error) throw error;
  return (data ?? []) as ChatWA[];
}

export async function obtenerMensajes(jid: string): Promise<MensajeWA[]> {
  // Los 200 más recientes, en orden de lectura
  const { data, error } = await supabase
    .from("wa_mensajes")
    .select("*")
    .eq("chat_jid", jid)
    .order("creado_en", { ascending: false })
    .limit(200);
  if (error) throw error;
  return ((data ?? []) as MensajeWA[]).reverse();
}

export async function enviarMensaje(jid: string, texto: string, usuarioId: string) {
  const { error } = await supabase.from("wa_mensajes").insert({
    chat_jid: jid,
    texto,
    de_mi: true,
    estado: "pendiente",
    tipo: "texto",
    enviado_por: usuarioId,
  });
  if (error) throw error;
}

export async function marcarLeido(jid: string) {
  const { error } = await supabase.rpc("wa_marcar_leido", { p_jid: jid });
  if (error) throw error;
}

// Avisa de cualquier cambio en conexión, chats o mensajes. Devuelve la función para dejar de escuchar.
export function escucharCambios(handlers: {
  conexion: () => void;
  chats: () => void;
  mensaje: (m: MensajeWA) => void;
}): () => void {
  const canal = supabase
    .channel("wa-panel")
    .on("postgres_changes", { event: "*", schema: "public", table: "wa_conexion" }, handlers.conexion)
    .on("postgres_changes", { event: "*", schema: "public", table: "wa_chats" }, handlers.chats)
    .on("postgres_changes", { event: "*", schema: "public", table: "wa_mensajes" }, (p) => {
      if (p.new && "id" in p.new) handlers.mensaje(p.new as MensajeWA);
    })
    .subscribe();
  return () => {
    supabase.removeChannel(canal);
  };
}

// Puente entre el WhatsApp del negocio y la pantalla "Chats" del panel.
//
// AVISO: usa Baileys, una conexión NO oficial a WhatsApp (como un WhatsApp Web).
// WhatsApp puede suspender números que usan clientes no oficiales.
//
// Qué hace:
//  - Se vincula al WhatsApp del negocio (código QR que se ve en el panel).
//  - Guarda en Supabase cada mensaje que llega o que se envía desde el celular.
//  - Envía los mensajes que el panel deja en wa_mensajes con estado 'pendiente'.
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  generateMessageIDV2,
  getContentType,
  isJidBroadcast,
  isJidGroup,
  isJidNewsletter,
  isLidUser,
  jidDecode,
  jidNormalizedUser,
  normalizeMessageContent,
  useMultiFileAuthState,
} from "baileys";
import { createClient } from "@supabase/supabase-js";
import pino from "pino";
import QRCode from "qrcode";

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const CARPETA_SESION = process.env.WA_CARPETA_SESION || "./sesion";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en whatsapp/.env");
  process.exit(1);
}

const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const logger = pino({ level: process.env.WA_LOG || "warn" });

let sock = null;
let conectado = false;
let enviando = false;

// ---------- Utilidades ----------

function log(...args) {
  console.log(new Date().toLocaleTimeString(), ...args);
}

async function guardarConexion(datos) {
  const { error } = await db
    .from("wa_conexion")
    .update({ ...datos, actualizado_en: new Date().toISOString() })
    .eq("id", true);
  if (error) log("No se pudo guardar el estado:", error.message);
}

// Solo chats individuales (sin grupos, estados ni canales)
function esChatPersonal(jid) {
  return (
    !!jid &&
    !isJidGroup(jid) &&
    !isJidBroadcast(jid) &&
    !isJidNewsletter(jid) &&
    jid !== "status@broadcast"
  );
}

// WhatsApp a veces identifica al contacto con un id anónimo (@lid);
// si viene también el número real, se usa ese para que el chat sea siempre el mismo.
function jidDelChat(key) {
  const principal = key.remoteJid;
  if (isLidUser(principal) && key.remoteJidAlt && !isLidUser(key.remoteJidAlt)) {
    return jidNormalizedUser(key.remoteJidAlt);
  }
  return jidNormalizedUser(principal);
}

function telefonoDeJid(jid) {
  if (isLidUser(jid)) return null;
  const usuario = jidDecode(jid)?.user;
  return usuario && /^\d{7,15}$/.test(usuario) ? usuario : null;
}

const ETIQUETAS = {
  imageMessage: "Imagen",
  videoMessage: "Video",
  audioMessage: "Audio",
  documentMessage: "Documento",
  documentWithCaptionMessage: "Documento",
  stickerMessage: "Sticker",
  locationMessage: "Ubicación",
  liveLocationMessage: "Ubicación en tiempo real",
  contactMessage: "Contacto",
  contactsArrayMessage: "Contactos",
  pollCreationMessage: "Encuesta",
  pollCreationMessageV3: "Encuesta",
};

// Convierte un mensaje de WhatsApp en { texto, tipo }, o null si no se muestra
// (reacciones, mensajes de sistema, confirmaciones, etc.)
function contenidoLegible(mensaje) {
  const c = normalizeMessageContent(mensaje);
  if (!c) return null;
  const tipo = getContentType(c);
  if (!tipo) return null;

  if (tipo === "conversation") return { texto: c.conversation, tipo: "texto" };
  if (tipo === "extendedTextMessage") {
    return { texto: c.extendedTextMessage?.text, tipo: "texto" };
  }

  const etiqueta = ETIQUETAS[tipo];
  if (!etiqueta) return null;
  const leyenda =
    c[tipo]?.caption ||
    c[tipo]?.fileName ||
    c[tipo]?.name ||
    c[tipo]?.displayName ||
    "";
  return {
    texto: `[${etiqueta}]${leyenda ? " " + leyenda : ""}`,
    tipo: etiqueta.toLowerCase(),
  };
}

function fechaDe(m) {
  const s = Number(m.messageTimestamp ?? 0);
  return s > 0 ? new Date(s * 1000).toISOString() : new Date().toISOString();
}

// ---------- Mensajes que llegan (o que se envían desde el celular) ----------

async function guardarMensaje(m) {
  if (!m.key?.id || !esChatPersonal(m.key.remoteJid)) return;
  const contenido = contenidoLegible(m.message);
  if (!contenido?.texto?.trim()) return;

  const jid = jidDelChat(m.key);
  const deMi = !!m.key.fromMe;

  const chat = { jid, telefono: telefonoDeJid(jid) };
  if (!deMi && m.pushName) chat.nombre = m.pushName;
  const { error: errorChat } = await db
    .from("wa_chats")
    .upsert(chat, { onConflict: "jid" });
  if (errorChat) {
    log("Error guardando chat:", errorChat.message);
    return;
  }

  const { error } = await db.from("wa_mensajes").upsert(
    {
      wa_id: m.key.id,
      chat_jid: jid,
      de_mi: deMi,
      texto: contenido.texto.slice(0, 4096),
      tipo: contenido.tipo,
      estado: deMi ? "enviado" : "recibido",
      enviado_por: null,
      creado_en: fechaDe(m),
    },
    // Si ya existe (por ejemplo, lo envió el panel), no se duplica
    { onConflict: "wa_id", ignoreDuplicates: true }
  );
  if (error) log("Error guardando mensaje:", error.message);
}

// ---------- Mensajes que envía el panel ----------

async function enviarPendientes() {
  if (!conectado || enviando) return;
  enviando = true;
  try {
    const { data: pendientes, error } = await db
      .from("wa_mensajes")
      .select("id, chat_jid, texto, wa_id")
      .eq("estado", "pendiente")
      .order("creado_en")
      .limit(20);
    if (error) throw error;

    for (const p of pendientes ?? []) {
      // Se reserva el id antes de enviar: así el eco que devuelve WhatsApp
      // choca con este registro y no se guarda dos veces.
      const waId = p.wa_id || generateMessageIDV2(sock.user?.id);
      if (!p.wa_id) {
        await db.from("wa_mensajes").update({ wa_id: waId }).eq("id", p.id);
      }
      try {
        await sock.sendMessage(p.chat_jid, { text: p.texto }, { messageId: waId });
        await db
          .from("wa_mensajes")
          .update({ estado: "enviado", error: null })
          .eq("id", p.id);
        log("Enviado a", p.chat_jid);
      } catch (e) {
        await db
          .from("wa_mensajes")
          .update({ estado: "error", error: String(e?.message ?? e).slice(0, 300) })
          .eq("id", p.id);
        log("No se pudo enviar a", p.chat_jid, e?.message ?? e);
      }
    }
  } catch (e) {
    log("Error revisando pendientes:", e?.message ?? e);
  } finally {
    enviando = false;
  }
}

// El panel avisa en tiempo real; además se revisa cada 10 s por si se pierde un aviso
db.channel("wa-pendientes")
  .on(
    "postgres_changes",
    { event: "INSERT", schema: "public", table: "wa_mensajes", filter: "estado=eq.pendiente" },
    () => enviarPendientes()
  )
  .subscribe();
setInterval(enviarPendientes, 10_000);

// ---------- Conexión con WhatsApp ----------

async function conectar() {
  const { state, saveCreds } = await useMultiFileAuthState(CARPETA_SESION);
  const { version } = await fetchLatestBaileysVersion().catch(() => ({}));

  sock = makeWASocket({
    auth: state,
    version,
    logger,
    browser: Browsers.windows("Panel Pastelería"),
    syncFullHistory: false,
    markOnlineOnConnect: false, // el celular sigue recibiendo notificaciones
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      log("Escanea el código QR desde la pantalla Chats del panel");
      await guardarConexion({
        estado: "esperando_qr",
        qr: await QRCode.toDataURL(qr, { margin: 1, width: 280 }),
      });
    }

    if (connection === "open") {
      conectado = true;
      const numero = telefonoDeJid(jidNormalizedUser(sock.user?.id));
      log("Conectado como", numero ?? sock.user?.id);
      await guardarConexion({ estado: "conectado", qr: null, numero });
      enviarPendientes();
    }

    if (connection === "close") {
      conectado = false;
      const codigo = lastDisconnect?.error?.output?.statusCode;
      if (codigo === DisconnectReason.loggedOut) {
        log("Se cerró la sesión desde el celular. Borra la carpeta de sesión y vuelve a iniciar.");
        await guardarConexion({ estado: "desconectado", qr: null, numero: null });
        process.exit(0);
      }
      log("Conexión cerrada (código", codigo, "). Reconectando en 3 s...");
      await guardarConexion({ estado: "desconectado", qr: null });
      setTimeout(conectar, 3000);
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const m of messages) {
      await guardarMensaje(m);
    }
  });
}

async function salir() {
  await guardarConexion({ estado: "desconectado", qr: null });
  process.exit(0);
}
process.on("SIGINT", salir);
process.on("SIGTERM", salir);

conectar().catch((e) => {
  console.error("No se pudo iniciar:", e);
  process.exit(1);
});

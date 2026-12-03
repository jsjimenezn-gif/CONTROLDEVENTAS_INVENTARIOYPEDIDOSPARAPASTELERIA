import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCheck,
  Clock,
  Database,
  MessageCircle,
  Search,
  Send,
  Smartphone,
  UserRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  enviarMensaje,
  escucharCambios,
  marcarLeido,
  obtenerChats,
  obtenerConexion,
  obtenerMensajes,
} from "../services/whatsappService";
import { ChatWA, ConexionWA, MensajeWA } from "../types/whatsapp";
import { Badge, EmptyState, PageHeader } from "../components/ui";
import { horaChat, nombreDeChat } from "../utils/whatsapp";

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

// Las tablas de chats aún no existen en Supabase (falta la migración 012)
function faltanTablas(err: unknown): boolean {
  const e = err as { code?: string; message?: string };
  return (
    e?.code === "PGRST205" ||
    e?.code === "42P01" ||
    /schema cache|does not exist/i.test(e?.message ?? "")
  );
}

function EstadoMensaje({ m }: { m: MensajeWA }) {
  if (!m.de_mi) return null;
  if (m.estado === "pendiente")
    return <Clock size={12} aria-label="Enviando" />;
  if (m.estado === "error")
    return (
      <AlertCircle size={12} className="text-red-600" aria-label="No enviado" />
    );
  return m.wa_id ? (
    <CheckCheck size={12} aria-label="Enviado" />
  ) : (
    <Check size={12} />
  );
}

function PanelConexion({ conexion }: { conexion: ConexionWA | null }) {
  if (conexion?.estado === "esperando_qr" && conexion.qr) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-card p-6 flex flex-col sm:flex-row items-center gap-6">
        <img
          src={conexion.qr}
          alt="Código QR para vincular WhatsApp"
          className="h-56 w-56 rounded-lg border border-slate-200"
        />
        <div className="text-sm text-slate-600 space-y-2">
          <p className="font-semibold text-slate-900 text-base">
            Vincula el WhatsApp del negocio
          </p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Abre WhatsApp en el celular del negocio.</li>
            <li>
              Ve a <b>Dispositivos vinculados</b> →{" "}
              <b>Vincular un dispositivo</b>.
            </li>
            <li>Escanea este código.</li>
          </ol>
          <p className="text-xs text-slate-500">
            El código se renueva solo cada pocos segundos.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-card">
      <EmptyState
        icono={Smartphone}
        titulo="WhatsApp no está conectado"
        texto="Enciende el servicio de WhatsApp (carpeta whatsapp/, comando npm start). Cuando esté listo aparecerá aquí el código QR para vincular el celular."
      />
    </div>
  );
}

export default function Chats() {
  const { user } = useAuth();
  const [conexion, setConexion] = useState<ConexionWA | null>(null);
  const [chats, setChats] = useState<ChatWA[]>([]);
  const [mensajes, setMensajes] = useState<MensajeWA[]>([]);
  const [activo, setActivo] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enviandoTexto, setEnviandoTexto] = useState(false);
  const [sinTablas, setSinTablas] = useState(false);

  const activoRef = useRef<string | null>(null);
  activoRef.current = activo;
  const finRef = useRef<HTMLDivElement>(null);

  const cargarConexion = useCallback(async () => {
    try {
      setConexion(await obtenerConexion());
    } catch (e) {
      if (faltanTablas(e)) return setSinTablas(true);
      setError("No se pudo leer el estado de WhatsApp: " + mensajeDeError(e));
    }
  }, []);

  const cargarChats = useCallback(async () => {
    try {
      setChats(await obtenerChats());
    } catch (e) {
      if (faltanTablas(e)) return setSinTablas(true);
      setError("No se pudieron cargar los chats: " + mensajeDeError(e));
    }
  }, []);

  useEffect(() => {
    Promise.all([cargarConexion(), cargarChats()]).finally(() =>
      setCargando(false),
    );

    return escucharCambios({
      conexion: cargarConexion,
      chats: cargarChats,
      mensaje: (m) => {
        if (m.chat_jid !== activoRef.current) return;
        setMensajes((prev) => {
          const i = prev.findIndex((x) => x.id === m.id);
          if (i === -1) return [...prev, m];
          const copia = prev.slice();
          copia[i] = m;
          return copia;
        });
        if (!m.de_mi) marcarLeido(m.chat_jid).catch(() => {});
      },
    });
  }, [cargarConexion, cargarChats]);

  // Al abrir un chat: cargar mensajes y marcarlo como leído
  useEffect(() => {
    if (!activo) {
      setMensajes([]);
      return;
    }
    let vigente = true;
    obtenerMensajes(activo)
      .then((lista) => vigente && setMensajes(lista))
      .catch((e) =>
        setError("No se pudieron cargar los mensajes: " + mensajeDeError(e)),
      );
    marcarLeido(activo).catch(() => {});
    return () => {
      vigente = false;
    };
  }, [activo]);

  useEffect(() => {
    finRef.current?.scrollIntoView({ block: "end" });
  }, [mensajes]);

  const chatsFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((c) =>
      [nombreDeChat(c), c.telefono ?? "", c.ultimo_mensaje ?? ""].some((v) =>
        v.toLowerCase().includes(q),
      ),
    );
  }, [chats, busqueda]);

  const chatActivo = chats.find((c) => c.jid === activo) ?? null;
  const conectado = conexion?.estado === "conectado";
  // Sin conexión y sin historial, la bandeja vacía solo repite el aviso
  const verBandeja = !sinTablas && (conectado || chats.length > 0);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const limpio = texto.trim();
    if (!activo || !limpio || !user) return;
    setEnviandoTexto(true);
    try {
      await enviarMensaje(activo, limpio, user.id);
      setTexto("");
    } catch (err) {
      setError("No se pudo enviar: " + mensajeDeError(err));
    } finally {
      setEnviandoTexto(false);
    }
  }

  return (
    <div className="p-4 sm:p-6">
      <PageHeader
        titulo="Chats"
        descripcion="Mensajes de WhatsApp de tus clientes, sin salir del panel."
        acciones={
          !sinTablas && (
            <Badge tono={conectado ? "exito" : "aviso"}>
              {conectado
                ? `Conectado${conexion?.numero ? " · +" + conexion.numero : ""}`
                : conexion?.estado === "esperando_qr"
                  ? "Esperando vinculación"
                  : "Desconectado"}
            </Badge>
          )
        }
      />

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-4 py-2 flex justify-between gap-3">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="font-medium">
            Cerrar
          </button>
        </div>
      )}

      {!cargando && sinTablas && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-card">
          <EmptyState
            icono={Database}
            titulo="Falta activar los chats"
            texto="Ejecuta el script db/migrations/012_whatsapp_chats.sql en el SQL Editor de Supabase y vuelve a abrir esta pantalla."
          />
        </div>
      )}

      {!cargando && !sinTablas && !conectado && (
        <div className="mb-4">
          <PanelConexion conexion={conexion} />
        </div>
      )}

      {verBandeja && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-card overflow-hidden flex h-[calc(100vh-14rem)] min-h-[420px]">
          {/* Lista de chats */}
          <aside
            className={
              "w-full md:w-80 md:flex-shrink-0 border-r border-slate-200 flex flex-col " +
              (activo ? "hidden md:flex" : "flex")
            }
          >
            <div className="p-3 border-b border-slate-100">
              <label className="relative block">
                <Search
                  size={16}
                  className="absolute left-2.5 top-2.5 text-slate-400"
                />
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar chat"
                  className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-sm"
                />
              </label>
            </div>
            <ul className="flex-1 overflow-y-auto">
              {chatsFiltrados.map((c) => (
                <li key={c.jid}>
                  <button
                    onClick={() => setActivo(c.jid)}
                    className={
                      "w-full text-left px-3 py-3 flex gap-3 items-center hover:bg-slate-50 border-b border-slate-50 " +
                      (c.jid === activo ? "bg-brand-50" : "")
                    }
                  >
                    <span className="h-10 w-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center flex-shrink-0">
                      <UserRound size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-2">
                        <span className="font-medium text-slate-900 truncate">
                          {nombreDeChat(c)}
                        </span>
                        <span className="text-xs text-slate-400 flex-shrink-0">
                          {c.ultimo_en ? horaChat(c.ultimo_en) : ""}
                        </span>
                      </span>
                      <span className="flex justify-between gap-2">
                        <span className="text-sm text-slate-500 truncate">
                          {c.ultimo_mensaje ?? ""}
                        </span>
                        {c.no_leidos > 0 && (
                          <span className="rounded-full bg-[#25d366] text-white text-xs px-1.5 min-w-[1.25rem] text-center">
                            {c.no_leidos}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              {!cargando && chatsFiltrados.length === 0 && (
                <li className="p-6 text-center text-sm text-slate-500">
                  {busqueda ? "Ningún chat coincide." : "Todavía no hay chats."}
                </li>
              )}
            </ul>
          </aside>

          {/* Conversación */}
          <section
            className={
              "flex-1 min-w-0 flex-col " + (activo ? "flex" : "hidden md:flex")
            }
          >
            {chatActivo ? (
              <>
                <header className="px-4 py-3 border-b border-slate-200 flex items-center gap-3">
                  <button
                    onClick={() => setActivo(null)}
                    className="md:hidden p-1 text-slate-500"
                    aria-label="Volver a la lista"
                  >
                    <ArrowLeft size={20} />
                  </button>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {nombreDeChat(chatActivo)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {chatActivo.telefono ? "+" + chatActivo.telefono : ""}
                      {chatActivo.cliente_id
                        ? " · Cliente registrado"
                        : " · No está en Clientes"}
                    </p>
                  </div>
                </header>

                <div className="flex-1 overflow-y-auto bg-slate-50 px-4 py-3 space-y-1.5">
                  {mensajes.map((m) => (
                    <div
                      key={m.id}
                      className={
                        "flex " + (m.de_mi ? "justify-end" : "justify-start")
                      }
                    >
                      <div
                        className={
                          "max-w-[80%] rounded-lg px-3 py-1.5 text-sm shadow-sm whitespace-pre-wrap break-words " +
                          (m.de_mi
                            ? "bg-[#d9fdd3] text-slate-900"
                            : "bg-white text-slate-900") +
                          (m.tipo !== "texto" ? " italic text-slate-600" : "")
                        }
                        title={
                          m.estado === "error"
                            ? (m.error ?? "No enviado")
                            : undefined
                        }
                      >
                        {m.texto}
                        <span className="flex items-center justify-end gap-1 text-[10px] text-slate-500 mt-0.5 not-italic">
                          {horaChat(m.creado_en, true)}
                          <EstadoMensaje m={m} />
                        </span>
                      </div>
                    </div>
                  ))}
                  <div ref={finRef} />
                </div>

                <form
                  onSubmit={enviar}
                  className="p-3 border-t border-slate-200 flex gap-2 items-end"
                >
                  <textarea
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    rows={1}
                    maxLength={4096}
                    placeholder={
                      conectado
                        ? "Escribe un mensaje"
                        : "Se enviará cuando WhatsApp se conecte"
                    }
                    className="flex-1 resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm max-h-32"
                  />
                  <button
                    type="submit"
                    disabled={!texto.trim() || enviandoTexto}
                    className="h-10 w-10 rounded-full bg-[#128c4b] text-white flex items-center justify-center disabled:opacity-50"
                    aria-label="Enviar"
                  >
                    <Send size={18} />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <EmptyState
                  icono={MessageCircle}
                  titulo="Selecciona un chat"
                  texto="Los mensajes nuevos aparecen aquí al instante."
                />
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

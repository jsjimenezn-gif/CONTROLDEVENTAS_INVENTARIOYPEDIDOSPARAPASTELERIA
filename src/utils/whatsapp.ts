// Enlaces "clic para chatear" de WhatsApp (wa.me) con mensajes ya redactados.
// No necesitan cuenta de empresa ni servidor: abren WhatsApp Web o la app
// con el chat del cliente y el texto listo para revisar y enviar.
import { dinero } from "./formato";
import { formatoFecha } from "./fechas";

const CODIGO_PAIS: Record<string, string> = {
  PEN: "51",
  COP: "57",
  MXN: "52",
  CLP: "56",
  ARS: "54",
  BOB: "591",
  EUR: "34",
};

export function codigoPaisDeMoneda(moneda: string | null | undefined): string {
  return CODIGO_PAIS[moneda ?? ""] ?? "51";
}

// Devuelve el número en formato internacional sin "+" ni espacios,
// o null si no parece un teléfono válido.
export function normalizarTelefono(
  telefono: string | null | undefined,
  codigoPais = "51"
): string | null {
  if (!telefono) {
    return null;
  }
  const internacional = telefono.trim().startsWith("+");
  let d = telefono.replace(/\D/g, "");
  if (d.startsWith("00")) {
    return d.length >= 10 ? d.slice(2) : null;
  }
  if (internacional) {
    return d.length >= 8 ? d : null;
  }
  if (d.startsWith(codigoPais) && d.length > 9) {
    return d;
  }
  d = d.replace(/^0+/, "");
  if (d.length < 7) {
    return null;
  }
  return codigoPais + d;
}

export function enlaceWhatsApp(numero: string, mensaje?: string): string {
  const base = `https://wa.me/${numero}`;
  return mensaje ? `${base}?text=${encodeURIComponent(mensaje)}` : base;
}

function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? "";
}

export const mensajes = {
  saludo(cliente: string, negocio: string): string {
    return `Hola ${primerNombre(cliente)}, te saluda ${negocio}. 😊`;
  },

  cotizacion(d: {
    cliente: string;
    negocio: string;
    numero: string;
    total: number;
    vence: string;
    anticipo: number;
  }): string {
    const lineas = [
      `Hola ${primerNombre(d.cliente)}, te saluda ${d.negocio}.`,
      `Te comparto la cotización *${d.numero}* por *${dinero(d.total)}*, válida hasta el ${formatoFecha(d.vence)}.`,
    ];
    if (d.anticipo > 0) {
      lineas.push(
        `Para separar tu pedido se requiere un anticipo de ${dinero(d.anticipo)}.`
      );
    }
    lineas.push("Te adjunto el PDF con el detalle. ¿Te ayudo con algo más?");
    return lineas.join("\n");
  },

  saldoPendiente(d: {
    cliente: string;
    negocio: string;
    numero: string;
    saldo: number;
    entrega: string | null;
  }): string {
    return [
      `Hola ${primerNombre(d.cliente)}, te saluda ${d.negocio}.`,
      `Te recordamos que tu pedido *${d.numero}* tiene un saldo pendiente de *${dinero(d.saldo)}*` +
        (d.entrega ? `, con entrega el ${formatoFecha(d.entrega)}.` : "."),
      "¡Gracias por tu preferencia!",
    ].join("\n");
  },

  entrega(d: {
    cliente: string;
    negocio: string;
    numero: string;
    entrega: string | null;
  }): string {
    return [
      `Hola ${primerNombre(d.cliente)}, te saluda ${d.negocio}.`,
      d.entrega
        ? `Te confirmamos la entrega de tu pedido *${d.numero}* el ${formatoFecha(d.entrega)}.`
        : `Tu pedido *${d.numero}* está en preparación.`,
      "Cualquier consulta, escríbenos por aquí.",
    ].join("\n");
  },
};

// ---------- Pantalla Chats ----------

// Nombre a mostrar: cliente registrado, nombre de WhatsApp o el número
export function nombreDeChat(c: {
  telefono: string | null;
  nombre: string | null;
  clientes?: { nombre: string } | null;
}): string {
  return (
    c.clientes?.nombre?.trim() ||
    c.nombre?.trim() ||
    (c.telefono ? "+" + c.telefono : "Contacto")
  );
}

// Hora si es de hoy, "Ayer", o la fecha corta (dd/mm/aaaa).
// soloHora: siempre la hora (para las burbujas de mensaje).
export function horaChat(iso: string, soloHora = false, ahora = new Date()): string {
  const f = new Date(iso);
  if (Number.isNaN(f.getTime())) {
    return "";
  }
  const hora = f.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  if (soloHora) {
    return hora;
  }
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diferencia = Math.round((dia(ahora) - dia(f)) / 86_400_000);
  if (diferencia === 0) {
    return hora;
  }
  if (diferencia === 1) {
    return "Ayer";
  }
  return f.toLocaleDateString("es", { day: "2-digit", month: "2-digit", year: "numeric" });
}

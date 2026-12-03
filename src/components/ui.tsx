// Componentes visuales reutilizables. Las pantallas nuevas los usan para
// verse iguales; las antiguas se pueden ir migrando poco a poco.
import { ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CircleAlert, CircleCheck, LucideIcon, X } from "lucide-react";
import { formatearNumero, frenado, separarNumero } from "../utils/numeroAnimado";

function unir(...clases: (string | false | null | undefined)[]): string {
  return clases.filter(Boolean).join(" ");
}

export function PageHeader({
  titulo,
  descripcion,
  acciones,
}: {
  titulo: string;
  descripcion?: string;
  acciones?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {titulo}
        </h1>
        {descripcion && (
          <p className="text-sm text-slate-500 mt-1">{descripcion}</p>
        )}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}

export function Card({
  children,
  className,
  titulo,
  accion,
}: {
  children: ReactNode;
  className?: string;
  titulo?: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <section
      className={unir(
        "bg-white rounded-xl border border-slate-200 shadow-card",
        className
      )}
    >
      {titulo && (
        <header className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="font-semibold text-slate-900">{titulo}</h2>
          {accion}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

// Muestra un valor ya formateado ("S/ 1,234.50") contando hacia arriba
// desde el valor anterior (0 la primera vez).
function NumeroAnimado({ texto, duracion = 800 }: { texto: string; duracion?: number }) {
  const [mostrado, setMostrado] = useState(texto);
  const anterior = useRef(0);

  useEffect(() => {
    const partes = separarNumero(texto);
    const sinMovimiento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!partes || sinMovimiento) {
      setMostrado(texto);
      return;
    }
    const desde = anterior.current;
    const hasta = partes.numero;
    anterior.current = hasta;
    if (desde === hasta) {
      setMostrado(texto);
      return;
    }
    let cuadro = 0;
    const inicio = performance.now();
    function paso(ahora: number) {
      const t = (ahora - inicio) / duracion;
      if (t >= 1) {
        setMostrado(texto);
        return;
      }
      setMostrado(formatearNumero(partes!, desde + (hasta - desde) * frenado(t)));
      cuadro = requestAnimationFrame(paso);
    }
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [texto, duracion]);

  return <>{mostrado}</>;
}

type Tono = "neutro" | "marca" | "exito" | "aviso" | "peligro" | "info";

const TONO_ICONO: Record<Tono, string> = {
  neutro: "bg-slate-100 text-slate-600",
  marca: "bg-brand-50 text-brand-600",
  exito: "bg-emerald-50 text-emerald-600",
  aviso: "bg-amber-50 text-amber-600",
  peligro: "bg-red-50 text-red-600",
  info: "bg-sky-50 text-sky-600",
};

export function StatCard({
  titulo,
  valor,
  detalle,
  icono: Icono,
  tono = "neutro",
  enlace,
  textoEnlace,
}: {
  titulo: string;
  valor: string;
  detalle?: string;
  icono?: LucideIcon;
  tono?: Tono;
  enlace?: string;
  textoEnlace?: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-card p-4 flex gap-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none">
      {Icono && (
        <div
          className={unir(
            "h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0",
            TONO_ICONO[tono]
          )}
        >
          <Icono size={20} />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{titulo}</p>
        <p className="text-2xl font-semibold text-slate-900 tabular-nums">
          <NumeroAnimado texto={valor} />
        </p>
        {detalle && <p className="text-xs text-slate-500 mt-0.5">{detalle}</p>}
        {enlace && (
          <Link
            to={enlace}
            className="text-xs font-medium text-brand-600 hover:text-brand-700 mt-1 inline-block"
          >
            {textoEnlace ?? "Ver detalle"} →
          </Link>
        )}
      </div>
    </div>
  );
}

const TONO_BADGE: Record<Tono, string> = {
  neutro: "bg-slate-100 text-slate-700",
  marca: "bg-brand-50 text-brand-700",
  exito: "bg-emerald-50 text-emerald-700",
  aviso: "bg-amber-50 text-amber-700",
  peligro: "bg-red-50 text-red-700",
  info: "bg-sky-50 text-sky-700",
};

export function Badge({
  children,
  tono = "neutro",
}: {
  children: ReactNode;
  tono?: Tono;
}) {
  return (
    <span
      className={unir(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONO_BADGE[tono]
      )}
    >
      {children}
    </span>
  );
}

type Variante = "primario" | "secundario" | "peligro" | "fantasma";

const VARIANTE: Record<Variante, string> = {
  primario: "bg-brand-600 text-white hover:bg-brand-700 shadow-sm",
  secundario:
    "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50",
  peligro: "bg-red-600 text-white hover:bg-red-700",
  fantasma: "text-slate-600 hover:bg-slate-100",
};

export function Button({
  children,
  variante = "primario",
  icono: Icono,
  className,
  tamano = "md",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  icono?: LucideIcon;
  tamano?: "sm" | "md";
}) {
  return (
    <button
      type="button"
      {...props}
      className={unir(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
        tamano === "sm" ? "px-2.5 py-1.5 text-xs" : "px-4 py-2 text-sm",
        VARIANTE[variante],
        className
      )}
    >
      {Icono && <Icono size={tamano === "sm" ? 14 : 16} />}
      {children}
    </button>
  );
}

export function EmptyState({
  icono: Icono,
  titulo,
  texto,
  accion,
}: {
  icono: LucideIcon;
  titulo: string;
  texto?: string;
  accion?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-4">
      <div className="h-12 w-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
        <Icono size={24} />
      </div>
      <p className="font-medium text-slate-700">{titulo}</p>
      {texto && <p className="text-sm text-slate-500 mt-1 max-w-sm">{texto}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

export function Modal({
  abierto,
  titulo,
  onCerrar,
  children,
}: {
  abierto: boolean;
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!abierto) {
      return;
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onCerrar();
      }
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierto, onCerrar]);

  if (!abierto) {
    return null;
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onMouseDown={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">{titulo}</h2>
          <button
            onClick={onCerrar}
            className="text-slate-400 hover:text-slate-600 rounded p-1"
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Spinner({ texto = "Cargando..." }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
      <span className="h-5 w-5 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin" />
      <span className="text-sm">{texto}</span>
    </div>
  );
}

export function Aviso({
  tono = "info",
  children,
}: {
  tono?: "info" | "aviso" | "peligro" | "exito";
  children: ReactNode;
}) {
  const clases = {
    info: "bg-sky-50 border-sky-200 text-sky-800",
    aviso: "bg-amber-50 border-amber-200 text-amber-800",
    peligro: "bg-red-50 border-red-200 text-red-800",
    exito: "bg-emerald-50 border-emerald-200 text-emerald-800",
  }[tono];
  return (
    <div className={unir("border rounded-lg px-4 py-3 text-sm", clases)}>
      {children}
    </div>
  );
}

// Aviso flotante (esquina superior derecha) para confirmar o avisar algo.
// Entra deslizándose y se cierra solo; la barra inferior muestra el tiempo.
export function AvisoFlotante({
  mensaje,
  onCerrar,
  tono,
  duracion = 4500,
}: {
  mensaje: string | null;
  onCerrar: () => void;
  // Si no se indica, se deduce del texto ("No se pudo...", "Revisa..." = error)
  tono?: "exito" | "error";
  duracion?: number;
}) {
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;

  useEffect(() => {
    if (!mensaje) {
      return;
    }
    const t = window.setTimeout(() => cerrarRef.current(), duracion);
    return () => window.clearTimeout(t);
  }, [mensaje, duracion]);

  if (!mensaje) {
    return null;
  }
  const esError =
    tono === "error" ||
    (!tono && /^(no se pudo|error|escribe|revisa|indica|selecciona)/i.test(mensaje.trim()));
  const Icono = esError ? CircleAlert : CircleCheck;

  return (
    <div className="fixed right-4 top-4 z-[60] w-[min(92vw,380px)]" role="status" aria-live="polite">
      <div
        key={mensaje}
        className={unir(
          "anim-aviso relative overflow-hidden rounded-xl border bg-white shadow-lg",
          esError ? "border-red-200" : "border-emerald-200"
        )}
      >
        <div className="flex items-start gap-3 px-4 py-3">
          <Icono
            size={20}
            className={unir("mt-0.5 flex-shrink-0", esError ? "text-red-600" : "text-emerald-600")}
          />
          <p className="flex-1 text-sm text-slate-700">{mensaje}</p>
          <button
            type="button"
            onClick={onCerrar}
            className="text-slate-400 hover:text-slate-600"
            aria-label="Cerrar aviso"
          >
            <X size={16} />
          </button>
        </div>
        <span
          aria-hidden="true"
          className={unir(
            "anim-aviso-tiempo absolute bottom-0 left-0 h-0.5 w-full",
            esError ? "bg-red-400" : "bg-emerald-400"
          )}
          style={{ animationDuration: `${duracion}ms` }}
        />
      </div>
    </div>
  );
}

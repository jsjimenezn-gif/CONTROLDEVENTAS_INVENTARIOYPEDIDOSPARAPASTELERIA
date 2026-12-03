import { CSSProperties, FormEvent, useLayoutEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Check, Eye, EyeOff, Heart, LoaderCircle, LogIn } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import "./Login.css";

/*
 * Pantalla de ingreso de DELIMILI: un cuaderno de recetas abierto sobre un
 * mantel de cuadritos. Página izquierda: el logo como sticker y la torta en una
 * foto polaroid. Página derecha: el formulario sobre renglones de cuaderno.
 *
 * En computador las dos páginas van lado a lado con el espiral al centro.
 * En tablet vertical y celular las páginas se apilan: la foto arriba, el
 * formulario debajo. El login siempre se ve en modo claro.
 */

const C = {
  chocolate: "#4a2216",
  texto: "#3b2a24",
  suave: "#6f5a53",
  rosa: "#DE477B",
  firma: "#5a2a1a",
};

// Foto con el logo y la torta (public/img), en WebP con respaldo JPG
const FOTO: CSSProperties = {
  backgroundImage:
    'image-set(url("/img/login-foto.webp") type("image/webp"), url("/img/login-foto.jpg") type("image/jpeg"))',
};

function useModoClaro() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    const teniaOscuro = html.classList.contains("dark");
    html.classList.remove("dark");
    return () => {
      if (teniaOscuro) {
        html.classList.add("dark");
      }
    };
  }, []);
}

// ---------- Íconos del diseño ----------

function IconoUsuario() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
      <circle cx="12" cy="7.2" r="4.6" fill="currentColor" />
      <path d="M3.2 21.5c0-4.9 3.9-8 8.8-8s8.8 3.1 8.8 8a1 1 0 0 1-1 1H4.2a1 1 0 0 1-1-1Z" fill="currentColor" />
    </svg>
  );
}

function IconoCandado() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
      <path d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
      <rect x="4.5" y="10" width="15" height="12" rx="2.5" fill="currentColor" />
      <circle cx="12" cy="15.4" r="1.7" fill="#fff" />
    </svg>
  );
}

// Gorro de pastelero con corazón (trazo chocolate, corazón rosa)
function IconoGorro({ style }: { style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 64 56" style={style} aria-hidden="true" fill="none">
      <path
        d="M16 40V33.5c-5.6-1.3-9.5-6-9.5-11.6 0-6.6 5.4-12 12-12 1.4 0 2.7.2 4 .7C25.1 5.7 28.3 3 32 3s6.9 2.7 9.5 7.6c1.3-.5 2.6-.7 4-.7 6.6 0 12 5.4 12 12 0 5.6-3.9 10.3-9.5 11.6V40"
        stroke="#6b3a2a"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M16 40h32v8.5c0 1.4-1.1 2.5-2.5 2.5h-27A2.5 2.5 0 0 1 16 48.5V40Z" stroke="#6b3a2a" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M22 44.5c6.5 1.6 13.5 1.6 20 0" stroke="#6b3a2a" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M32 33.5s-7.5-4.4-7.5-9.3c0-2.4 1.8-4.2 4-4.2 1.5 0 2.7.8 3.5 2 .8-1.2 2-2 3.5-2 2.2 0 4 1.8 4 4.2 0 4.9-7.5 9.3-7.5 9.3Z"
        fill={C.rosa}
      />
    </svg>
  );
}

// ---------- Página izquierda: logo y foto ----------

function PaginaFoto() {
  return (
    <div className="login-pagina login-pagina-izq relative flex flex-col items-center justify-center px-6 pb-10 pt-14 lg:flex-1 lg:rounded-l-[22px] lg:px-10 lg:py-10">
      <p
        className="font-script absolute left-6 top-5 -rotate-6 text-xl font-bold lg:left-10 lg:top-7 lg:text-[22px]"
        style={{ color: "#b8385f" }}
      >
        Receta del día ♡
      </p>

      <div
        role="img"
        aria-label="DELIMILI, Dulces momentos, siempre"
        className="login-logo login-anim-sticker mb-8 w-[200px] sm:w-[230px] lg:mb-11 lg:w-[min(260px,32vh)]"
        style={{ ...FOTO, ["--giro" as string]: "3deg" }}
      />

      <figure className="login-anim-polaroid relative w-[min(78vw,300px)] bg-white p-3 pb-12 shadow-[0_16px_30px_-14px_rgba(84,44,32,0.5)] lg:w-[min(400px,52vh)] lg:p-3.5 lg:pb-[50px]">
        <span className="login-cinta -left-[7%] -rotate-[30deg]" aria-hidden="true" />
        <span className="login-cinta -right-[7%] rotate-[30deg]" aria-hidden="true" />
        <div
          role="img"
          aria-label="Torta de chocolate con fresas, arándanos y crema"
          className="login-torta w-full"
          style={FOTO}
        />
        <figcaption
          className="font-script absolute inset-x-0 bottom-2.5 text-center text-xl lg:text-2xl"
          style={{ color: C.firma }}
        >
          Torta de chocolate y fresas
        </figcaption>
      </figure>
    </div>
  );
}

// ---------- Página derecha: formulario ----------

interface Salida {
  // Mientras se intenta ingresar, la pantalla no redirige sola (para poder animar)
  retener: (si: boolean) => void;
  cerrar: () => void;
}

function PaginaIngreso({ salida }: { salida: Salida }) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [recordar, setRecordar] = useState(true);
  const [ayudaClave, setAyudaClave] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState(false);

  async function manejarEnvio(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    salida.retener(true);
    const mensaje = await signIn(email, password, recordar);
    setEnviando(false);
    if (mensaje) {
      salida.retener(false);
      setError(mensaje);
      return;
    }
    // Animación de salida: el botón muestra ✓ y el cuaderno se cierra
    const sinMovimiento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (sinMovimiento) {
      navigate("/");
      return;
    }
    setExito(true);
    salida.cerrar();
    window.setTimeout(() => navigate("/"), 900);
  }

  const campo =
    "h-[46px] w-full rounded-full border-[1.5px] !bg-white pl-11 text-[14.5px] font-medium text-[#3b2a24] transition-[border-color,box-shadow] " +
    "placeholder:!text-[#a8958f] hover:!border-[#d6b9ae] focus:!border-[#DE477B] focus:!ring-4 focus:!ring-[#DE477B]/15 " +
    (error ? "!border-[#c8394f]" : "!border-[#e6d6d1]");
  const icono = "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#7a5547]";
  const etiqueta = "mb-1.5 ml-1 block text-[13px] font-bold";

  return (
    <div className="login-pagina login-renglones relative flex flex-col items-center justify-center px-6 py-10 sm:px-10 lg:flex-1 lg:rounded-r-[22px]">
      <form
        onSubmit={manejarEnvio}
        className="login-anim-form relative z-10 flex w-full max-w-[380px] flex-col items-center font-display"
      >
        <div className="flex w-full items-center gap-3.5" aria-hidden="true">
          <span className="h-0.5 flex-1 rounded-full bg-[#e8879f]" />
          <IconoGorro style={{ width: 58, height: 50 }} />
          <span className="h-0.5 flex-1 rounded-full bg-[#e8879f]" />
        </div>

        <div className="mt-2 text-center">
          <h1 className="text-[28px] font-extrabold tracking-tight lg:text-[30px]" style={{ color: C.chocolate }}>
            Iniciar sesión
          </h1>
          <p className="mt-1 text-[14.5px] leading-relaxed" style={{ color: C.suave }}>
            Accede a tu cuenta para gestionar
            <br />
            tus recetas, ventas y más.
          </p>
        </div>

        <div className="mt-5 w-full">
          <label htmlFor="email" className={etiqueta} style={{ color: C.chocolate }}>
            Correo electrónico
          </label>
          <div className="relative">
            <span className={icono}>
              <IconoUsuario />
            </span>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              placeholder="tu@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error}
              className={campo + " pr-4"}
            />
          </div>

          <label htmlFor="password" className={etiqueta + " mt-3"} style={{ color: C.chocolate }}>
            Contraseña
          </label>
          <div className="relative">
            <span className={icono}>
              <IconoCandado />
            </span>
            <input
              id="password"
              type={verClave ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!error}
              className={campo + " pr-11"}
            />
            <button
              type="button"
              onClick={() => setVerClave((v) => !v)}
              className="absolute inset-y-0 right-0 flex items-center px-3.5 text-[#9b7f76] hover:text-[#5b2f22]"
              aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {verClave ? <Eye size={18} /> : <EyeOff size={18} />}
            </button>
          </div>

          <div className="mx-1 mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <label className="flex cursor-pointer select-none items-center gap-2 text-[13.5px]" style={{ color: C.texto }}>
              <input
                type="checkbox"
                checked={recordar}
                onChange={(e) => setRecordar(e.target.checked)}
                className="h-4 w-4 rounded"
                style={{ accentColor: C.rosa }}
              />
              Recordar sesión
            </label>
            <button
              type="button"
              onClick={() => setAyudaClave((v) => !v)}
              className="text-[12.5px] font-bold underline underline-offset-[3px] hover:opacity-80"
              style={{ color: C.rosa }}
              aria-expanded={ayudaClave}
            >
              ¿Olvidaste tu contraseña?
            </button>
          </div>

          {ayudaClave && (
            <p className="mt-3 rounded-xl bg-[#fbe9ee] px-3 py-2 text-[13px] text-[#7a2c45]">
              Pide al administrador del negocio que restablezca tu contraseña.
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-[#f0b8c4] bg-[#fdecef] px-3 py-2 text-[13px] font-semibold text-[#a32741]"
            >
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={enviando || exito}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15.5px] font-extrabold text-white shadow-[0_12px_24px_-12px_rgba(222,71,123,0.9)] transition hover:-translate-y-px hover:brightness-105 active:translate-y-0 disabled:opacity-70 focus-visible:ring-4 focus-visible:ring-[#DE477B]/30"
          style={{ background: "linear-gradient(90deg, #d9406c, #e0527d)" }}
        >
          {exito ? (
            <>
              <Check size={20} strokeWidth={3} className="login-anim-check" />
              ¡Bienvenida!
            </>
          ) : enviando ? (
            <>
              <LoaderCircle size={19} className="animate-spin" />
              Ingresando...
            </>
          ) : (
            <>
              <LogIn size={19} />
              Ingresar
            </>
          )}
        </button>

        <p className="font-script mt-4 flex items-center gap-1.5 text-[25px]" style={{ color: C.firma }}>
          Endulzamos tus ideas
          <Heart size={18} strokeWidth={1.8} />
        </p>
      </form>
    </div>
  );
}

export default function Login() {
  useModoClaro();
  const { user } = useAuth();
  const [retenido, setRetenido] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  // Durante el ingreso y su animación la sesión ya existe: se espera a que termine
  if (user && !retenido) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="login-mantel flex items-center justify-center px-3 py-6 sm:px-6 lg:py-8">
      <main className={(saliendo ? "login-anim-cerrar " : "login-anim-libro ") + "login-libro relative flex w-full max-w-[520px] flex-col overflow-hidden rounded-[22px] lg:h-[min(720px,88dvh)] lg:min-h-[560px] lg:max-w-[1180px] lg:flex-row lg:overflow-visible"}>
        <PaginaFoto />
        {/* Espiral: vertical entre páginas en computador, oculto al apilar */}
        <div
          aria-hidden="true"
          className="login-espiral absolute bottom-6 left-1/2 top-6 z-20 hidden w-[34px] -translate-x-1/2 lg:block"
        />
        <PaginaIngreso salida={{ retener: setRetenido, cerrar: () => setSaliendo(true) }} />
      </main>
    </div>
  );
}

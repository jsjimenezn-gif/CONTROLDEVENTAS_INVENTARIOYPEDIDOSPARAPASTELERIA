import {
  CSSProperties,
  FormEvent,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ChefHat, Eye, EyeOff, Heart, LoaderCircle, LogIn } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

/*
 * Pantalla de ingreso de DELIMILI, replicando el diseño de referencia
 * (1715 x 917 px): fotografía con el logotipo a la izquierda y la tarjeta de
 * ingreso a la derecha sobre fondo rosa.
 *
 * En computador el fondo es la imagen del diseño (sin la tarjeta dibujada),
 * escalada para cubrir la ventana, y la tarjeta real se coloca exactamente
 * donde estaba la dibujada. En celular y tablet vertical: foto arriba y
 * tarjeta debajo.
 *
 * Las medidas de la tarjeta usan la variable CSS --u (1 px del diseño), así
 * la tarjeta crece o se reduce completa con la pantalla sin perder nitidez.
 * El login siempre se ve en modo claro: es la vitrina de la marca.
 */
const DISENO = { ancho: 1715, alto: 917 };
const TARJETA = { x: 941, y: 105, ancho: 712, alto: 738 };
const MARGEN = 16;

const C = {
  crema: "#FFF9F5",
  chocolate: "#4a2216",
  texto: "#2b1d18",
  icono: "#5b2f22",
  rosa: "#DE477B",
  gorro: "#d23f5e",
  linea: "#e26a86",
  borde: "#e3cfc9",
};

// Medida del diseño: N px multiplicados por la escala actual (--u)
const u = (px: number) => `calc(var(--u) * ${px})`;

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

interface Lienzo {
  escritorio: boolean;
  tarjeta: CSSProperties;
}

// Calcula dónde cae la tarjeta del diseño cuando el fondo cubre la ventana
function medirLienzo(): Lienzo {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const escritorio = vw >= 1024 && vw / vh >= 1.3;
  if (!escritorio) {
    return { escritorio, tarjeta: {} };
  }
  // object-fit: cover anclado a la izquierda y centrado en vertical
  const s = Math.max(vw / DISENO.ancho, vh / DISENO.alto);
  const desplY = (DISENO.alto * s - vh) / 2;
  const x = TARJETA.x * s;
  const y = TARJETA.y * s - desplY;
  // Si la ventana es más angosta que el diseño, la tarjeta se reduce para caber
  const sc = Math.min(
    s,
    (vw - MARGEN - x) / TARJETA.ancho,
    (vh - 2 * MARGEN) / TARJETA.alto
  );
  const izquierda = Math.min(
    x + ((TARJETA.ancho * s - TARJETA.ancho * sc) / 2),
    vw - MARGEN - TARJETA.ancho * sc
  );
  const arriba = Math.max(
    MARGEN,
    y + (TARJETA.alto * s - TARJETA.alto * sc) / 2
  );
  return {
    escritorio,
    tarjeta: {
      position: "absolute",
      left: izquierda,
      top: arriba,
      width: TARJETA.ancho * sc,
      minHeight: TARJETA.alto * sc,
      ["--u" as string]: `${sc}px`,
    },
  };
}

function useLienzo() {
  const [lienzo, setLienzo] = useState(medirLienzo);
  useEffect(() => {
    const cambio = () => setLienzo(medirLienzo());
    window.addEventListener("resize", cambio);
    return () => window.removeEventListener("resize", cambio);
  }, []);
  return lienzo;
}

function IconoSobre({ style }: { style: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" style={style} aria-hidden="true">
      <rect x="2" y="4.5" width="20" height="15" rx="2.2" fill="currentColor" />
      <path
        d="M3.2 6.2 12 12.6l8.8-6.4"
        fill="none"
        stroke="#fdf6f1"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconoCandado({ style }: { style: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" style={style} aria-hidden="true">
      <path
        d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
      />
      <rect x="4.5" y="10" width="15" height="12" rx="2.5" fill="currentColor" />
      <circle cx="12" cy="15.4" r="1.7" fill="#fdf6f1" />
      <rect x="11.15" y="15.6" width="1.7" height="3.2" rx=".85" fill="#fdf6f1" />
    </svg>
  );
}

function Imagen({
  base,
  alt,
  className,
}: {
  base: string;
  alt: string;
  className: string;
}) {
  return (
    <picture>
      <source srcSet={`/img/${base}.webp`} type="image/webp" />
      <img src={`/img/${base}.jpg`} alt={alt} className={className} draggable={false} />
    </picture>
  );
}

function TarjetaIngreso({ style, movil }: { style?: CSSProperties; movil?: boolean }) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [recordar, setRecordar] = useState(true);
  const [ayudaClave, setAyudaClave] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function manejarEnvio(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const mensaje = await signIn(email, password, recordar);
    setEnviando(false);
    if (mensaje) {
      setError(mensaje);
    } else {
      navigate("/");
    }
  }

  const campo =
    "peer w-full rounded-full border-2 font-medium transition-[border-color,box-shadow] placeholder:text-[#7d6c67] " +
    "!bg-[#fdf6f1] hover:!border-[#d6b9ae] focus:!border-[#DE477B] focus:ring-4 focus:!ring-[#DE477B]/15 " +
    (error ? "!border-[#c8394f]" : "!border-[#e3cfc9]");
  const estiloCampo: CSSProperties = {
    height: u(72),
    paddingLeft: u(100),
    fontSize: u(21),
    color: C.texto,
  };
  const estiloIcono: CSSProperties = {
    position: "absolute",
    left: u(30),
    top: "50%",
    transform: "translateY(-50%)",
    width: u(36),
    height: u(36),
    color: C.icono,
    pointerEvents: "none",
  };
  const linea = (
    <span className="flex-1 rounded-full" style={{ height: 2, backgroundColor: C.linea }} />
  );

  return (
    <form
      onSubmit={manejarEnvio}
      className="flex flex-col items-center font-display shadow-[0_30px_70px_-32px_rgba(84,44,32,0.45)]"
      style={{
        backgroundColor: C.crema,
        borderRadius: movil ? 28 : u(46),
        padding: movil ? "28px 20px 24px" : `${u(18)} ${u(47)} ${u(22)}`,
        ...style,
      }}
    >
      {/* Gorro de pastelero entre dos líneas */}
      <div className="flex w-full items-center" style={{ gap: u(28), padding: `0 ${u(24)}` }} aria-hidden="true">
        {linea}
        <span className="relative" style={{ color: C.gorro }}>
          <ChefHat style={{ width: u(104), height: u(104) }} strokeWidth={1.6} />
          <Heart
            className="absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2"
            style={{ width: u(30), height: u(30) }}
            fill={C.gorro}
            stroke={C.gorro}
          />
        </span>
        {linea}
      </div>

      <h1
        className="text-center font-extrabold leading-tight"
        style={{ color: C.chocolate, fontSize: u(50), marginTop: u(2) }}
      >
        Iniciar Sesión
      </h1>
      <p
        className="text-center font-medium"
        style={{ color: C.texto, fontSize: u(21), lineHeight: 1.55, marginTop: u(10) }}
      >
        Accede a tu cuenta para gestionar tus recetas,
        {movil ? " " : <br />}
        ventas y más.
      </p>

      <div className="w-full" style={{ marginTop: u(26) }}>
        <div className="relative">
          <label htmlFor="email" className="sr-only">
            Correo electrónico
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            placeholder="Correo electrónico"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!error}
            className={campo}
            style={{ ...estiloCampo, paddingRight: u(24) }}
          />
          <IconoSobre style={estiloIcono} />
        </div>

        <div className="relative" style={{ marginTop: u(22) }}>
          <label htmlFor="password" className="sr-only">
            Contraseña
          </label>
          <input
            id="password"
            type={verClave ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="Tu contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!error}
            className={campo}
            style={{ ...estiloCampo, paddingRight: u(80) }}
          />
          <IconoCandado style={estiloIcono} />
          <button
            type="button"
            onClick={() => setVerClave((v) => !v)}
            className="absolute inset-y-0 right-0 hover:opacity-70"
            style={{ padding: `0 ${u(28)}`, color: C.icono }}
            aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {verClave ? (
              <Eye style={{ width: u(32), height: u(32) }} strokeWidth={2.3} />
            ) : (
              <EyeOff style={{ width: u(32), height: u(32) }} strokeWidth={2.3} />
            )}
          </button>
        </div>
      </div>

      <div
        className="flex w-full flex-wrap items-center justify-between"
        style={{ marginTop: u(26), padding: `0 ${u(3)}`, rowGap: u(8), columnGap: u(16) }}
      >
        <label
          className="flex cursor-pointer select-none items-center font-medium"
          style={{ gap: u(16), fontSize: u(20), color: C.texto }}
        >
          <input
            type="checkbox"
            checked={recordar}
            onChange={(e) => setRecordar(e.target.checked)}
            className="rounded-md"
            style={{ width: u(28), height: u(28), accentColor: C.rosa }}
          />
          Recordar sesión
        </label>
        <button
          type="button"
          onClick={() => setAyudaClave((v) => !v)}
          className="font-bold underline hover:opacity-80"
          style={{ fontSize: u(20), color: C.rosa, textUnderlineOffset: u(4) }}
        >
          ¿Olvidaste tu contraseña?
        </button>
      </div>

      {ayudaClave && (
        <p
          className="w-full rounded-2xl bg-[#fbe9ee] text-[#7a2c45]"
          style={{ marginTop: u(14), padding: `${u(12)} ${u(18)}`, fontSize: u(17) }}
        >
          Pide al administrador del negocio que restablezca tu contraseña.
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="w-full rounded-2xl border border-[#f0b8c4] bg-[#fdecef] font-semibold text-[#a32741]"
          style={{ marginTop: u(14), padding: `${u(12)} ${u(18)}`, fontSize: u(17) }}
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando}
        className="flex w-full items-center justify-center rounded-full font-extrabold text-white shadow-[0_14px_28px_-14px_rgba(222,71,123,0.9)] transition hover:brightness-95 active:scale-[0.99] disabled:opacity-70 focus-visible:ring-4 focus-visible:ring-[#DE477B]/30"
        style={{
          marginTop: u(26),
          height: u(68),
          gap: u(14),
          fontSize: u(26),
          background: "linear-gradient(90deg, #d9406c, #e0527d)",
        }}
      >
        {enviando ? (
          <>
            <LoaderCircle className="animate-spin" style={{ width: u(32), height: u(32) }} />
            Ingresando...
          </>
        ) : (
          <>
            <LogIn style={{ width: u(36), height: u(36) }} strokeWidth={2.2} />
            Ingresar
          </>
        )}
      </button>

      {/* Separador con corazón y frase final */}
      <div className="flex w-full items-center" style={{ marginTop: u(26), gap: u(16), padding: `0 ${u(14)}` }} aria-hidden="true">
        <span className="flex-1" style={{ height: 1.5, backgroundColor: "#c9a49b" }} />
        <Heart style={{ width: u(26), height: u(26) }} fill="#d27a8e" stroke="#d27a8e" />
        <span className="flex-1" style={{ height: 1.5, backgroundColor: "#c9a49b" }} />
      </div>
      <p
        className="font-script flex items-center"
        style={{ color: "#5a2a1a", fontSize: u(40), gap: u(14), marginTop: u(6) }}
      >
        Endulzamos tus ideas
        <Heart style={{ width: u(34), height: u(34) }} strokeWidth={1.8} />
      </p>
      <svg
        aria-hidden="true"
        viewBox="0 0 180 10"
        style={{ width: u(196), color: "#5a2a1a" }}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M4 7 C 50 2, 120 2, 176 6" />
      </svg>
    </form>
  );
}

export default function Login() {
  useModoClaro();
  const { user } = useAuth();
  const lienzo = useLienzo();

  if (user) {
    return <Navigate to="/" replace />;
  }

  if (lienzo.escritorio) {
    return (
      <div className="relative h-[100dvh] w-full overflow-hidden bg-[#f9d3d3]">
        <Imagen
          base="login-fondo"
          alt="DELIMILI, Dulces momentos, siempre: torta de chocolate con fresas, arándanos y crema"
          className="absolute inset-0 h-full w-full select-none object-cover object-[left_center]"
        />
        <TarjetaIngreso style={lienzo.tarjeta} />
      </div>
    );
  }

  // Celular y tablet vertical: foto con el logotipo arriba, tarjeta debajo
  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden bg-[#F7D9DC]">
      <div className="relative h-[280px] overflow-hidden rounded-b-[28px] sm:h-[60vw] sm:max-h-[620px]">
        <Imagen
          base="login-foto"
          alt="DELIMILI, Dulces momentos, siempre: torta de chocolate con fresas, arándanos y crema"
          className="absolute inset-0 h-full w-full object-cover object-[center_top]"
        />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-20 h-72 w-72 rounded-full bg-[#f3a9bb]/60"
      />
      <main className="relative z-10 -mt-8 flex justify-center px-4 pb-8">
        <TarjetaIngreso
          movil
          style={{ width: "100%", maxWidth: 560, ["--u" as string]: "0.78px" }}
        />
      </main>
    </div>
  );
}

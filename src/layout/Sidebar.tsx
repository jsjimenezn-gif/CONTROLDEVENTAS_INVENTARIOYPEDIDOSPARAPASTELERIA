import { NavLink } from "react-router-dom";
import { useConfiguracion } from "../context/ConfiguracionContext";

const ENLACES: { ruta: string; texto: string }[] = [
  { ruta: "/", texto: "🏠 Dashboard" },
  { ruta: "/productos", texto: "🧁 Productos" },
  { ruta: "/insumos", texto: "🥚 Insumos" },
  { ruta: "/adicionales", texto: "🎀 Adicionales" },
  { ruta: "/recetas", texto: "📖 Recetas" },
  { ruta: "/calculadora", texto: "🧮 Calculadora" },
  { ruta: "/precios", texto: "💵 Precios de venta" },
  { ruta: "/clientes", texto: "🙋 Clientes" },
  { ruta: "/cotizaciones", texto: "📝 Cotizaciones" },
  { ruta: "/ventas", texto: "💰 Ventas" },
  { ruta: "/inventario", texto: "📦 Inventario" },
  { ruta: "/gastos", texto: "🧾 Gastos" },
  { ruta: "/reportes", texto: "📊 Reportes" },
  { ruta: "/usuarios", texto: "👥 Usuarios" },
  { ruta: "/configuracion", texto: "⚙️ Configuración" },
];

interface Props {
  abierto: boolean;
  onCerrar: () => void;
}

export default function Sidebar({ abierto, onCerrar }: Props) {
  const { config, cargando } = useConfiguracion();
  const nombre = config?.nombre_comercial ?? "Mi Pastelería";

  return (
    <>
      {abierto && (
        <div
          className="fixed inset-0 bg-black bg-opacity-40 z-30 lg:hidden"
          onClick={onCerrar}
        />
      )}

      <aside
        className={
          "fixed inset-y-0 left-0 z-40 w-64 bg-white shadow-md overflow-y-auto transform transition-transform lg:static lg:translate-x-0 lg:z-auto lg:flex-shrink-0 " +
          (abierto ? "translate-x-0" : "-translate-x-full")
        }
      >
        <div className="p-6 flex items-center gap-3 text-2xl font-bold text-pink-600">
          {cargando ? (
            <span className="invisible">🍰</span>
          ) : (
            <>
              {config?.logo_url ? (
                <img
                  src={config.logo_url}
                  alt={nombre}
                  className="h-10 w-10 object-contain"
                />
              ) : (
                <span>🍰</span>
              )}
              <span className="flex-1">{nombre}</span>
            </>
          )}
          <button
            onClick={onCerrar}
            className="lg:hidden text-gray-500 text-xl px-2"
            aria-label="Cerrar menú"
          >
            ✕
          </button>
        </div>

        <nav className="flex flex-col gap-1 p-4">
          {ENLACES.map((e) => (
            <NavLink
              key={e.ruta}
              to={e.ruta}
              end={e.ruta === "/"}
              onClick={onCerrar}
              className={({ isActive }) =>
                "block rounded-lg px-3 py-2 " +
                (isActive
                  ? "bg-pink-50 text-pink-700 font-medium"
                  : "text-gray-700 hover:bg-gray-50")
              }
            >
              {e.texto}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
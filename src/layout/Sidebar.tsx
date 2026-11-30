import { NavLink } from "react-router-dom";
import { CakeSlice, X } from "lucide-react";
import { useConfiguracion } from "../context/ConfiguracionContext";
import { MENU } from "./navegacion";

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
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={onCerrar}
        />
      )}

      <aside
        className={
          "fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transform transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:z-auto lg:flex-shrink-0 " +
          (abierto ? "translate-x-0" : "-translate-x-full")
        }
      >
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-100">
          {!cargando && (
            <>
              {config?.logo_url ? (
                <img
                  src={config.logo_url}
                  alt=""
                  className="h-9 w-9 rounded-lg object-contain"
                />
              ) : (
                <span className="h-9 w-9 rounded-lg bg-brand-600 text-white flex items-center justify-center">
                  <CakeSlice size={20} />
                </span>
              )}
              <span className="flex-1 font-bold text-slate-900 truncate">
                {nombre}
              </span>
            </>
          )}
          <button
            onClick={onCerrar}
            className="lg:hidden text-slate-400 hover:text-slate-600 p-1 ml-auto"
            aria-label="Cerrar menú"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {MENU.map((grupo) => (
            <div key={grupo.titulo || "inicio"}>
              {grupo.titulo && (
                <p className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {grupo.titulo}
                </p>
              )}
              <div className="space-y-0.5">
                {grupo.enlaces.map(({ ruta, texto, icono: Icono }) => (
                  <NavLink
                    key={ruta}
                    to={ruta}
                    end={ruta === "/"}
                    onClick={onCerrar}
                    className={({ isActive }) =>
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors " +
                      (isActive
                        ? "bg-brand-50 text-brand-700 font-medium"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900")
                    }
                  >
                    <Icono size={18} />
                    {texto}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}

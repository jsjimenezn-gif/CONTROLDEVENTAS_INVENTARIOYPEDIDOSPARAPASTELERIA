import { useLocation } from "react-router-dom";
import { LogOut, Menu } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { tituloDeRuta } from "./navegacion";
import BotonTema from "../components/BotonTema";

export default function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user, signOut } = useAuth();
  const { pathname } = useLocation();
  const titulo = tituloDeRuta(pathname);
  const inicial = (user?.email ?? "?").charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onMenu}
          className="lg:hidden text-slate-600 hover:bg-slate-100 rounded-lg p-2"
          aria-label="Abrir menú"
        >
          <Menu size={20} />
        </button>
        <p className="text-sm text-slate-500 truncate">{titulo}</p>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0">
        <BotonTema />
        <span className="hidden md:block text-sm text-slate-500">
          {user?.email}
        </span>
        <span
          className="h-8 w-8 rounded-full bg-brand-100 text-brand-700 text-sm font-semibold flex items-center justify-center"
          aria-hidden="true"
        >
          {inicial}
        </span>
        <button
          onClick={signOut}
          className="text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg p-2"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}

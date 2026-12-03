import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function MainLayout() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <Sidebar abierto={menuAbierto} onCerrar={() => setMenuAbierto(false)} />
      <div className="flex-1 min-w-0">
        <Topbar onMenu={() => setMenuAbierto(true)} />
        {/* La clave hace que cada sección vuelva a animarse al entrar */}
        <main key={pathname} className="max-w-7xl mx-auto anim-pagina">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

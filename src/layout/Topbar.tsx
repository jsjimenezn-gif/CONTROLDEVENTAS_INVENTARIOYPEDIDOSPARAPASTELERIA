import { useAuth } from "../hooks/useAuth";

export default function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user, signOut } = useAuth();

  return (
    <header className="bg-white shadow px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onMenu}
          className="lg:hidden text-2xl px-2 py-1 border rounded"
          aria-label="Abrir menú"
        >
          ☰
        </button>
        <h1 className="text-lg sm:text-xl font-semibold truncate">
          Sistema de Gestión de Pastelería
        </h1>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0">
        <span className="hidden md:block text-sm text-gray-500">
          {user?.email}
        </span>
        <button
          onClick={signOut}
          className="bg-pink-600 text-white text-sm rounded-lg px-3 sm:px-4 py-2 font-medium"
        >
          Salir
        </button>
      </div>
    </header>
  );
}
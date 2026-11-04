import { Link } from "react-router-dom";

export default function Navbar() {
  return (
    <nav className="bg-pink-600 text-white p-4">
      <div className="max-w-7xl mx-auto flex justify-between items-center">

        <h1 className="text-2xl font-bold">
          Mi Pastelería 🍰
        </h1>

        <div className="flex gap-6">

          <Link
            to="/"
            className="hover:text-pink-200"
          >
            Dashboard
          </Link>

          <Link
            to="/productos"
            className="hover:text-pink-200"
          >
            Productos
          </Link>

          <Link
            to="/recetas"
            className="hover:text-pink-200"
          >
            Recetas
          </Link>

          <Link
            to="/ventas"
            className="hover:text-pink-200"
          >
            Ventas
          </Link>

        </div>
      </div>
    </nav>
  );
}
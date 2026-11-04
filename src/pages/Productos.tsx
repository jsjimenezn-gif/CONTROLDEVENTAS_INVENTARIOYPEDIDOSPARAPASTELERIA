import ProductCard from "../components/ProductCard";
import { useProductos } from "../hooks/useProductos";
import { useState } from "react";

export default function Productos() {
  const {
    productos,
    loading,
  } = useProductos();

  const [mostrarFormulario, setMostrarFormulario] =
  useState(false);

  if (loading) {
    return <h2>Cargando productos...</h2>;
  }

  return (
    <div className="p-6">

      <div className="flex justify-between items-center mb-6">

        <h1 className="text-3xl font-bold">
          Productos
        </h1>

        <button
          onClick={() =>
            setMostrarFormulario(!mostrarFormulario)
  }
          className="
            bg-pink-600
            text-white
            px-4
            py-2
            rounded-lg
            hover:bg-pink-700
          "
        >
          + Nuevo Producto
        </button>

      </div>
{mostrarFormulario && (

  <div className="bg-white p-6 rounded-lg shadow mb-6">

    <h2 className="text-xl font-bold mb-4">
      Nuevo Producto
    </h2>

    <input
      type="text"
      placeholder="Nombre"
      className="
        border
        p-2
        rounded
        w-full
        mb-3
      "
    />

    <textarea
      placeholder="Descripción"
      className="
        border
        p-2
        rounded
        w-full
        mb-3
      "
    />

    <input
      type="number"
      placeholder="Precio"
      className="
        border
        p-2
        rounded
        w-full
        mb-3
      "
    />

    <button
      className="
        bg-green-600
        text-white
        px-4
        py-2
        rounded
      "
    >
      Guardar
    </button>

  </div>
)}
      <div className="grid md:grid-cols-3 gap-6">

        {productos.map((producto) => (
          <ProductCard
            key={producto.id}
            producto={producto}
          />
        ))}

      </div>

    </div>
  );
}
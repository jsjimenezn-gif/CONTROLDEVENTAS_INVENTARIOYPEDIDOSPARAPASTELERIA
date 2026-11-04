import { Producto } from "../types/producto";

interface Props {
  producto: Producto;
}

export default function ProductCard({
  producto,
}: Props) {
  return (
    <div
      className="
        bg-white
        p-6
        rounded-xl
        shadow
        hover:shadow-lg
        transition
      "
    >
      <h3 className="text-2xl font-bold">
        {producto.nombre}
      </h3>

      <p className="mt-3 text-gray-600">
        {producto.descripcion}
      </p>

      <p className="mt-4 text-pink-600 font-bold">
        S/ {producto.precio}
      </p>
    </div>
  );
}
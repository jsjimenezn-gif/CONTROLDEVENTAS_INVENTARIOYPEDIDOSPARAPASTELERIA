import { useEffect, useState } from "react";
import { Producto } from "../types/producto";
import { obtenerProductos } from "../services/productoService";

export function useProductos() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cargarProductos();
  }, []);

  async function cargarProductos() {
    try {
      const data = await obtenerProductos();

      setProductos(data || []);
    } catch (error) {
      console.error(
        "Error al cargar productos",
        error
      );
    } finally {
      setLoading(false);
    }
  }

  return {
    productos,
    loading,
  };
}
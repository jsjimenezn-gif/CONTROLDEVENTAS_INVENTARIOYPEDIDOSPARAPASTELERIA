import { useCallback, useEffect, useState } from "react";
import { Receta } from "../types/receta";
import { obtenerRecetas } from "../services/recetaService";

export function useRecetas() {
  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setError(null);
      const data = await obtenerRecetas();
      setRecetas(data);
    } catch (err) {
      const texto = (err as { message?: string })?.message ?? "error desconocido";
      setError(texto);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { recetas, loading, error, recargar };
}
import { useCallback, useEffect, useState } from "react";
import { Insumo } from "../types/insumo";
import { obtenerInsumos } from "../services/insumoService";

export function useInsumos() {
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setError(null);
      const data = await obtenerInsumos();
      setInsumos(data);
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

  return { insumos, loading, error, recargar };
}
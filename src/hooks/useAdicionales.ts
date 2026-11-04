import { useCallback, useEffect, useState } from "react";
import { Adicional } from "../types/adicional";
import { obtenerAdicionales } from "../services/adicionalService";

export function useAdicionales() {
  const [adicionales, setAdicionales] = useState<Adicional[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setError(null);
      const data = await obtenerAdicionales();
      setAdicionales(data);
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

  return { adicionales, loading, error, recargar };
}
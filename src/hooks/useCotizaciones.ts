import { useCallback, useEffect, useState } from "react";
import { Cotizacion } from "../types/cotizacion";
import {
  marcarVencidas,
  obtenerCotizaciones,
} from "../services/cotizacionService";

export function useCotizaciones() {
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setError(null);
      try {
        await marcarVencidas();
      } catch {
        // si falla, igual se muestra la lista
      }
      const data = await obtenerCotizaciones();
      setCotizaciones(data);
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

  return { cotizaciones, loading, error, recargar };
}
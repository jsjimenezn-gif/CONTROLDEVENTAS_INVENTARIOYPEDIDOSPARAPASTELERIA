import { useCallback, useEffect, useState } from "react";
import { buscarVentas } from "../services/ventaService";
import { FiltrosVentas, Venta } from "../types/venta";

export function useVentas(
  filtros: FiltrosVentas,
  pagina: number,
  tamano: number
) {
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clave = JSON.stringify(filtros);

  const recargar = useCallback(async () => {
    try {
      setActualizando(true);
      setError(null);
      const f = JSON.parse(clave) as FiltrosVentas;
      const resultado = await buscarVentas(f, pagina, tamano);
      setVentas(resultado.ventas);
      setTotal(resultado.total);
    } catch (err) {
      const texto = (err as { message?: string })?.message ?? "error desconocido";
      setError(texto);
    } finally {
      setLoading(false);
      setActualizando(false);
    }
  }, [clave, pagina, tamano]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { ventas, total, loading, actualizando, error, recargar };
}
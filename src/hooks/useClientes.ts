import { useCallback, useEffect, useState } from "react";
import { Cliente } from "../types/cliente";
import { obtenerClientes } from "../services/clienteService";

export function useClientes() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setError(null);
      const data = await obtenerClientes();
      setClientes(data);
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

  return { clientes, loading, error, recargar };
}
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import { obtenerConfiguracion } from "../services/configuracionService";
import { Configuracion } from "../types/configuracion";

interface ConfiguracionContextType {
  config: Configuracion | null;
  cargando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
}

const ConfiguracionContext = createContext<ConfiguracionContextType | undefined>(
  undefined
);

export function ConfiguracionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [config, setConfig] = useState<Configuracion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resuelto, setResuelto] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    if (!userId) {
      setConfig(null);
      setError(null);
      setResuelto(null);
      return;
    }
    try {
      const datos = await obtenerConfiguracion();
      setError(null);
      setConfig(datos);
    } catch (err) {
      setConfig(null);
      setError((err as { message?: string })?.message ?? "error desconocido");
    } finally {
      setResuelto(userId);
    }
  }, [userId]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  // Hay usuario, pero su configuración todavía no terminó de cargar
  const cargando = userId !== null && resuelto !== userId;

  return (
    <ConfiguracionContext.Provider
      value={{ config, cargando, error, recargar }}
    >
      {children}
    </ConfiguracionContext.Provider>
  );
}

export function useConfiguracion() {
  const contexto = useContext(ConfiguracionContext);
  if (!contexto) {
    throw new Error(
      "useConfiguracion debe usarse dentro de ConfiguracionProvider"
    );
  }
  return contexto;
}
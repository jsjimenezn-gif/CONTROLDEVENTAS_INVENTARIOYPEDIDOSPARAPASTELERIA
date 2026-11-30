import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (
    email: string,
    password: string,
    recordar?: boolean
  ) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// "Recordar sesión" desmarcado: la sesión dura solo mientras el navegador
// esté abierto (sessionStorage se borra al cerrarlo).
const TEMPORAL = "sesion_temporal";
const VIVA = "sesion_viva";

function sesionTemporalVencida(): boolean {
  try {
    return (
      localStorage.getItem(TEMPORAL) === "1" &&
      sessionStorage.getItem(VIVA) !== "1"
    );
  } catch {
    return false;
  }
}

function guardarPreferencia(recordar: boolean) {
  try {
    if (recordar) {
      localStorage.removeItem(TEMPORAL);
    } else {
      localStorage.setItem(TEMPORAL, "1");
      sessionStorage.setItem(VIVA, "1");
    }
  } catch {
    // sin almacenamiento: se mantiene el comportamiento por defecto
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function iniciar() {
      if (sesionTemporalVencida()) {
        await supabase.auth.signOut({ scope: "local" });
        try {
          localStorage.removeItem(TEMPORAL);
        } catch {
          // sin almacenamiento: no hay preferencia que limpiar
        }
      }
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      setLoading(false);
    }
    iniciar();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_evento, nuevaSesion) => {
        setSession(nuevaSesion);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  async function signIn(email: string, password: string, recordar = true) {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      return "Correo o contraseña incorrectos.";
    }
    guardarPreferencia(recordar);
    return null;
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  return (
    <AuthContext.Provider
      value={{ user: session?.user ?? null, loading, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return contexto;
}
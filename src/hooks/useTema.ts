import { useCallback, useEffect, useState } from "react";

export type Tema = "claro" | "oscuro" | "sistema";

const CLAVE = "tema";

function leerTema(): Tema {
  try {
    const t = localStorage.getItem(CLAVE);
    if (t === "claro" || t === "oscuro" || t === "sistema") {
      return t;
    }
  } catch {
    // almacenamiento bloqueado: se usa el del sistema
  }
  return "sistema";
}

function sistemaOscuro(): boolean {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export function aplicarTema(tema: Tema) {
  const oscuro = tema === "oscuro" || (tema === "sistema" && sistemaOscuro());
  document.documentElement.classList.toggle("dark", oscuro);
}

// Tema elegido por el usuario; "sistema" sigue la configuración del equipo
export function useTema() {
  const [tema, setTemaEstado] = useState<Tema>(leerTema);

  useEffect(() => {
    aplicarTema(tema);
    if (tema !== "sistema" || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const cambio = () => aplicarTema("sistema");
    mq.addEventListener("change", cambio);
    return () => mq.removeEventListener("change", cambio);
  }, [tema]);

  const setTema = useCallback((t: Tema) => {
    try {
      localStorage.setItem(CLAVE, t);
    } catch {
      // sin almacenamiento: el cambio dura hasta recargar
    }
    setTemaEstado(t);
  }, []);

  return { tema, setTema };
}

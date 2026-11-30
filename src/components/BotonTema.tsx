import { Monitor, Moon, Sun } from "lucide-react";
import { Tema, useTema } from "../hooks/useTema";

const SIGUIENTE: Record<Tema, Tema> = {
  claro: "oscuro",
  oscuro: "sistema",
  sistema: "claro",
};

const INFO: Record<Tema, { texto: string; icono: typeof Sun }> = {
  claro: { texto: "Tema claro", icono: Sun },
  oscuro: { texto: "Tema oscuro", icono: Moon },
  sistema: { texto: "Tema del sistema", icono: Monitor },
};

export default function BotonTema({ className = "" }: { className?: string }) {
  const { tema, setTema } = useTema();
  const { texto, icono: Icono } = INFO[tema];

  return (
    <button
      type="button"
      onClick={() => setTema(SIGUIENTE[tema])}
      className={
        "text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg p-2 transition-colors " +
        className
      }
      aria-label={`${texto}. Cambiar tema`}
      title={`${texto} (clic para cambiar)`}
    >
      <Icono size={18} />
    </button>
  );
}

import { sumarDias } from "./fechas";

// Semana que empieza el lunes
export function inicioSemanaISO(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dia = new Date(y, m - 1, d).getDay(); // 0 = domingo
  const desdeElLunes = (dia + 6) % 7;
  return sumarDias(iso, -desdeElLunes);
}

export function inicioMesISO(iso: string): string {
  return iso.slice(0, 7) + "-01";
}
// Separa un valor ya formateado ("S/ 1,234.50", "12") en partes para animarlo
// contando hacia arriba sin perder su formato (prefijo, decimales, sufijo).

export interface NumeroSeparado {
  prefijo: string;
  numero: number;
  decimales: number;
  sufijo: string;
}

// Formato es-PE: "," para miles y "." para decimales (como dinero() y cantidadFmt())
export function separarNumero(texto: string): NumeroSeparado | null {
  const m = /^(.*?)(-?\d[\d,]*(?:\.\d+)?)(.*)$/.exec(texto);
  if (!m) {
    return null;
  }
  const [, prefijo, crudo, sufijo] = m;
  const numero = Number(crudo.replace(/,/g, ""));
  if (!Number.isFinite(numero)) {
    return null;
  }
  const punto = crudo.indexOf(".");
  return {
    prefijo,
    numero,
    decimales: punto === -1 ? 0 : crudo.length - punto - 1,
    sufijo,
  };
}

export function formatearNumero(p: NumeroSeparado, valor: number): string {
  return (
    p.prefijo +
    valor.toLocaleString("es-PE", {
      minimumFractionDigits: p.decimales,
      maximumFractionDigits: p.decimales,
    }) +
    p.sufijo
  );
}

// Curva de frenado: rápido al inicio, suave al final
export function frenado(t: number): number {
  const x = Math.min(Math.max(t, 0), 1);
  return 1 - Math.pow(1 - x, 3);
}

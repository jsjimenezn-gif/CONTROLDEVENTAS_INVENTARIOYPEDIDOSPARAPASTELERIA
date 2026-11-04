export interface Escala {
  etiqueta: string;
  cantidad_minima: number;
  precio_unitario: number;
}

// La escala aplicable es la de mayor "cantidad desde" que la cantidad pedida alcanza
export function escalaAplicable(
  escalas: Escala[],
  cantidad: number
): Escala | null {
  let elegida: Escala | null = null;
  for (const e of escalas) {
    if (
      cantidad >= e.cantidad_minima &&
      (elegida === null || e.cantidad_minima > elegida.cantidad_minima)
    ) {
      elegida = e;
    }
  }
  return elegida;
}

export function precioPorCantidad(
  precioUnidad: number | null,
  escalas: Escala[],
  cantidad: number
): number | null {
  const escala = escalaAplicable(escalas, cantidad);
  return escala ? escala.precio_unitario : precioUnidad;
}
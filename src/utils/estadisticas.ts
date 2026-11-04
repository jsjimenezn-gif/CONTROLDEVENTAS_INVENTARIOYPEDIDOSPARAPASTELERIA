import Decimal from "decimal.js";

export interface VentaParaResumen {
  fecha_venta: string;
  subtotal: number;
  descuento_monto: number;
  costo_entrega: number;
  impuesto_monto: number;
  total: number;
  costo_total: number;
}

export interface ResumenVentas {
  cantidad: number;
  totalVentas: Decimal; // lo facturado, con impuestos
  ingresoNeto: Decimal; // después de descuentos y sin impuestos
  descuentos: Decimal;
  impuestos: Decimal;
  costos: Decimal;
  ganancia: Decimal;
  margenPct: Decimal | null;
}

export function resumirVentas(ventas: VentaParaResumen[]): ResumenVentas {
  let totalVentas = new Decimal(0);
  let ingresoNeto = new Decimal(0);
  let descuentos = new Decimal(0);
  let impuestos = new Decimal(0);
  let costos = new Decimal(0);

  for (const v of ventas) {
    totalVentas = totalVentas.plus(v.total);
    ingresoNeto = ingresoNeto.plus(
      new Decimal(v.subtotal).minus(v.descuento_monto).plus(v.costo_entrega)
    );
    descuentos = descuentos.plus(v.descuento_monto);
    impuestos = impuestos.plus(v.impuesto_monto);
    costos = costos.plus(v.costo_total);
  }

  const ganancia = ingresoNeto.minus(costos);
  return {
    cantidad: ventas.length,
    totalVentas,
    ingresoNeto,
    descuentos,
    impuestos,
    costos,
    ganancia,
    margenPct: ingresoNeto.gt(0) ? ganancia.div(ingresoNeto).times(100) : null,
  };
}

// Fechas en formato AAAA-MM-DD, ambas incluidas
export function filtrarPorFechas<T extends { fecha_venta: string }>(
  ventas: T[],
  desde: string,
  hasta: string
): T[] {
  return ventas.filter((v) => v.fecha_venta >= desde && v.fecha_venta <= hasta);
}

export interface ItemParaRanking {
  descripcion: string;
  cantidad: number;
  total_linea: number;
  costo_unitario: number;
}

export interface ProductoRanking {
  descripcion: string;
  cantidad: Decimal;
  ingreso: Decimal;
  costo: Decimal;
  ganancia: Decimal;
}

// Productos más vendidos, ordenados por cantidad
export function rankingProductos(
  items: ItemParaRanking[],
  limite: number
): ProductoRanking[] {
  const mapa = new Map<string, ProductoRanking>();

  for (const i of items) {
    const clave = i.descripcion.trim();
    const previo: ProductoRanking = mapa.get(clave) ?? {
      descripcion: clave,
      cantidad: new Decimal(0),
      ingreso: new Decimal(0),
      costo: new Decimal(0),
      ganancia: new Decimal(0),
    };
    previo.cantidad = previo.cantidad.plus(i.cantidad);
    previo.ingreso = previo.ingreso.plus(i.total_linea);
    previo.costo = previo.costo.plus(
      new Decimal(i.cantidad).times(i.costo_unitario)
    );
    previo.ganancia = previo.ingreso.minus(previo.costo);
    mapa.set(clave, previo);
  }

  return Array.from(mapa.values())
    .sort((a, b) => b.cantidad.comparedTo(a.cantidad))
    .slice(0, limite);
}
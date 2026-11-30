import { Insumo } from "../types/insumo";
import {
  cantidadLegible,
  consumoProduccion,
  estadoStock,
  listaDeCompras,
  nivelStockPct,
  valorInventario,
} from "./inventario";

function insumo(p: Partial<Insumo>): Insumo {
  return {
    id: "1",
    nombre: "Harina",
    categoria: null,
    marca_proveedor: null,
    precio_compra: 5,
    cantidad_comprada: 1,
    unidad_compra: "kg",
    cantidad_neta: null,
    unidad_base: "g",
    costo_unitario: 0.005,
    stock_actual: null,
    stock_minimo: null,
    observaciones: null,
    activo: true,
    precio_actualizado_en: "2026-01-01",
    ...p,
  };
}

describe("estadoStock", () => {
  it("distingue sin control, agotado, bajo y ok", () => {
    expect(estadoStock({ stock_actual: null, stock_minimo: 10 })).toBe(
      "sin_control"
    );
    expect(estadoStock({ stock_actual: 0, stock_minimo: 10 })).toBe("agotado");
    expect(estadoStock({ stock_actual: 10, stock_minimo: 10 })).toBe("bajo");
    expect(estadoStock({ stock_actual: 11, stock_minimo: 10 })).toBe("ok");
    expect(estadoStock({ stock_actual: 5, stock_minimo: null })).toBe("ok");
  });
});

describe("nivelStockPct", () => {
  it("usa el doble del mínimo como 100 % y lo limita", () => {
    expect(nivelStockPct({ stock_actual: 10, stock_minimo: 10 })).toBe(50);
    expect(nivelStockPct({ stock_actual: 50, stock_minimo: 10 })).toBe(100);
    expect(nivelStockPct({ stock_actual: 5, stock_minimo: null })).toBeNull();
  });
});

describe("valorInventario", () => {
  it("suma stock por costo e ignora los insumos sin stock", () => {
    const v = valorInventario([
      { stock_actual: 2000, costo_unitario: 0.005 },
      { stock_actual: null, costo_unitario: 1 },
      { stock_actual: 3, costo_unitario: 0.5 },
    ]);
    expect(v.toNumber()).toBe(11.5);
  });
});

describe("listaDeCompras", () => {
  it("sugiere comprar hasta el doble del mínimo", () => {
    const lista = listaDeCompras([
      insumo({ id: "a", nombre: "Azúcar", stock_actual: 200, stock_minimo: 500 }),
      insumo({ id: "b", nombre: "Harina", stock_actual: 5000, stock_minimo: 500 }),
      insumo({ id: "c", nombre: "Cacao", stock_actual: 0, stock_minimo: 100 }),
    ]);
    expect(lista.map((s) => [s.nombre, s.faltante])).toEqual([
      ["Azúcar", 800],
      ["Cacao", 200],
    ]);
    expect(lista[0].costoEstimado.toNumber()).toBe(4);
  });
});

describe("consumoProduccion", () => {
  const insumos = [
    insumo({ id: "h", nombre: "Harina", stock_actual: 1000 }),
    insumo({
      id: "l",
      nombre: "Leche",
      unidad_base: "ml",
      unidad_compra: "l",
      costo_unitario: 0.004,
      stock_actual: null,
    }),
  ];

  it("escala por rendimiento, convierte unidades y agrupa insumos repetidos", () => {
    const r = consumoProduccion(
      [
        { insumo_id: "h", cantidad: 0.5, unidad: "kg" },
        { insumo_id: "h", cantidad: 100, unidad: "g" },
        { insumo_id: "l", cantidad: 1, unidad: "l" },
      ],
      12,
      24,
      insumos
    );
    const harina = r.find((x) => x.insumoId === "h")!;
    expect(harina.necesario.toNumber()).toBe(1200);
    expect(harina.alcanza).toBe(false);
    expect(harina.costo.toNumber()).toBe(6);

    const leche = r.find((x) => x.insumoId === "l")!;
    expect(leche.necesario.toNumber()).toBe(2000);
    expect(leche.disponible).toBeNull();
    expect(leche.alcanza).toBe(true);
  });

  it("devuelve vacío sin cantidad", () => {
    expect(consumoProduccion([], 12, 0, insumos)).toEqual([]);
  });
});

describe("cantidadLegible", () => {
  it("pasa a kg o l desde 1000", () => {
    expect(cantidadLegible(1500, "g")).toBe("1.5 kg");
    expect(cantidadLegible(250, "ml")).toBe("250 ml");
    expect(cantidadLegible(3, "unidad")).toBe("3 und");
  });
});

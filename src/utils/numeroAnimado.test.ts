import { formatearNumero, frenado, separarNumero } from "./numeroAnimado";

describe("separarNumero", () => {
  it("separa montos en soles", () => {
    expect(separarNumero("S/ 1,234.50")).toEqual({
      prefijo: "S/ ",
      numero: 1234.5,
      decimales: 2,
      sufijo: "",
    });
  });

  it("separa enteros y sufijos", () => {
    expect(separarNumero("12")).toEqual({ prefijo: "", numero: 12, decimales: 0, sufijo: "" });
    expect(separarNumero("35.5 %")).toEqual({ prefijo: "", numero: 35.5, decimales: 1, sufijo: " %" });
  });

  it("acepta negativos y devuelve null sin número", () => {
    expect(separarNumero("S/ -40.00")?.numero).toBe(-40);
    expect(separarNumero("Sin datos")).toBeNull();
  });
});

describe("formatearNumero", () => {
  it("vuelve a armar el texto con el mismo formato", () => {
    const p = separarNumero("S/ 1,234.50")!;
    expect(formatearNumero(p, p.numero)).toBe("S/ 1,234.50");
    expect(formatearNumero(p, 0)).toBe("S/ 0.00");
  });
});

describe("frenado", () => {
  it("va de 0 a 1 y se limita al rango", () => {
    expect(frenado(0)).toBe(0);
    expect(frenado(1)).toBe(1);
    expect(frenado(2)).toBe(1);
    expect(frenado(0.5)).toBeGreaterThan(0.5);
  });
});

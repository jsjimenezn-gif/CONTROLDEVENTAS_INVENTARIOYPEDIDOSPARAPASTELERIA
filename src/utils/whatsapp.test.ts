import {
  codigoPaisDeMoneda,
  enlaceWhatsApp,
  mensajes,
  normalizarTelefono,
} from "./whatsapp";

describe("normalizarTelefono", () => {
  it("agrega el código de país a un celular local", () => {
    expect(normalizarTelefono("987 654 321")).toBe("51987654321");
    expect(normalizarTelefono("987-654-321", "57")).toBe("57987654321");
  });

  it("respeta números internacionales", () => {
    expect(normalizarTelefono("+51 987 654 321")).toBe("51987654321");
    expect(normalizarTelefono("0051987654321")).toBe("51987654321");
    expect(normalizarTelefono("51987654321")).toBe("51987654321");
  });

  it("rechaza números incompletos o vacíos", () => {
    expect(normalizarTelefono("123")).toBeNull();
    expect(normalizarTelefono("")).toBeNull();
    expect(normalizarTelefono(null)).toBeNull();
  });
});

describe("enlaceWhatsApp", () => {
  it("codifica el mensaje", () => {
    expect(enlaceWhatsApp("51987654321", "Hola & gracias")).toBe(
      "https://wa.me/51987654321?text=Hola%20%26%20gracias"
    );
    expect(enlaceWhatsApp("51987654321")).toBe("https://wa.me/51987654321");
  });
});

describe("mensajes", () => {
  it("arma la cotización con el primer nombre, total y anticipo", () => {
    const m = mensajes.cotizacion({
      cliente: "Ana Torres",
      negocio: "DELIMILI",
      numero: "COT-2026-00001",
      total: 150,
      vence: "2026-12-07",
      anticipo: 75,
    });
    expect(m).toContain("Hola Ana,");
    expect(m).toContain("*COT-2026-00001*");
    expect(m).toContain("S/ 150.00");
    expect(m).toContain("anticipo de S/ 75.00");
  });

  it("omite el anticipo cuando es cero", () => {
    const m = mensajes.cotizacion({
      cliente: "Ana",
      negocio: "X",
      numero: "C1",
      total: 10,
      vence: "2026-12-07",
      anticipo: 0,
    });
    expect(m).not.toContain("anticipo");
  });

  it("recuerda el saldo pendiente", () => {
    expect(
      mensajes.saldoPendiente({
        cliente: "Luis",
        negocio: "X",
        numero: "VTA-1",
        saldo: 40,
        entrega: null,
      })
    ).toContain("saldo pendiente de *S/ 40.00*.");
  });
});

it("deduce el código de país por la moneda", () => {
  expect(codigoPaisDeMoneda("PEN")).toBe("51");
  expect(codigoPaisDeMoneda("COP")).toBe("57");
  expect(codigoPaisDeMoneda(undefined)).toBe("51");
});

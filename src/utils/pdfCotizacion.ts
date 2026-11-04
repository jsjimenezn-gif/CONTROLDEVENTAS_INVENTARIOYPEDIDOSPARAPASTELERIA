import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { Configuracion } from "../types/configuracion";
import { Cotizacion } from "../types/cotizacion";
import { formatoFecha } from "./fechas";
import { dinero } from "./formato";

type Color = [number, number, number];

const ROSA: Color = [219, 39, 119];
const GRIS: Color = [100, 100, 100];
const NEGRO: Color = [30, 30, 30];

export interface Logo {
  dataUrl: string;
  ancho: number;
  alto: number;
}

// Descarga el logo y lo convierte a PNG (reducido) para incrustarlo en el PDF
export async function cargarLogo(url: string): Promise<Logo | null> {
  try {
    const respuesta = await fetch(url);
    if (!respuesta.ok) {
      return null;
    }
    const blob = await respuesta.blob();
    const enlace = URL.createObjectURL(blob);
    try {
      const imagen = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("No se pudo leer el logo"));
        img.src = enlace;
      });

      const maximo = 600;
      const factor = Math.min(
        1,
        maximo / Math.max(imagen.naturalWidth, imagen.naturalHeight)
      );
      const ancho = Math.max(1, Math.round(imagen.naturalWidth * factor));
      const alto = Math.max(1, Math.round(imagen.naturalHeight * factor));

      const canvas = document.createElement("canvas");
      canvas.width = ancho;
      canvas.height = alto;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return null;
      }
      ctx.drawImage(imagen, 0, 0, ancho, alto);
      return { dataUrl: canvas.toDataURL("image/png"), ancho, alto };
    } finally {
      URL.revokeObjectURL(enlace);
    }
  } catch {
    return null;
  }
}

function lineasContacto(e: Configuracion): string[] {
  const lineas: string[] = [];
  if (e.telefono_whatsapp) {
    lineas.push(`WhatsApp: ${e.telefono_whatsapp}`);
  }
  if (e.tiktok) {
    lineas.push(`TikTok: ${e.tiktok}`);
  }
  if (e.instagram) {
    lineas.push(`Instagram: ${e.instagram}`);
  }
  if (e.facebook) {
    lineas.push(`Facebook: ${e.facebook}`);
  }
  if (e.correo) {
    lineas.push(`Correo: ${e.correo}`);
  }
  if (e.direccion) {
    lineas.push(`Dirección: ${e.direccion}`);
  }
  return lineas;
}

function finalDeTabla(doc: jsPDF, respaldo: number): number {
  const datos = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable;
  return datos ? datos.finalY : respaldo;
}

export async function generarPdfCotizacion(
  c: Cotizacion,
  empresa: Configuracion
): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const anchoPagina = doc.internal.pageSize.getWidth();
  const altoPagina = doc.internal.pageSize.getHeight();
  const margen = 15;
  const derecha = anchoPagina - margen;
  const limiteInferior = altoPagina - 22;

  let y = margen;

  const nuevaPaginaSiHaceFalta = (altura: number) => {
    if (y + altura > limiteInferior) {
      doc.addPage();
      y = margen;
    }
  };

  // ---------- Encabezado ----------
  const logo = empresa.logo_url ? await cargarLogo(empresa.logo_url) : null;
  let xTexto = margen;
  let altoLogo = 0;
  if (logo) {
    const maximo = 26;
    const escala = Math.min(maximo / logo.ancho, maximo / logo.alto);
    const w = logo.ancho * escala;
    altoLogo = logo.alto * escala;
    doc.addImage(logo.dataUrl, "PNG", margen, y, w, altoLogo);
    xTexto = margen + w + 4;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...ROSA);
  doc.text(empresa.nombre_comercial, xTexto, y + 7);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  const contacto = lineasContacto(empresa).flatMap(
    (l) => doc.splitTextToSize(l, 95) as string[]
  );
  contacto.forEach((linea, n) => {
    doc.text(linea, xTexto, y + 13 + n * 4.2);
  });
  const altoTexto = 13 + contacto.length * 4.2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...NEGRO);
  doc.text("COTIZACIÓN", derecha, y + 7, { align: "right" });
  doc.setFontSize(10);
  doc.setTextColor(...ROSA);
  doc.text(c.numero, derecha, y + 13, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  doc.text(`Emisión: ${formatoFecha(c.fecha_emision)}`, derecha, y + 18, {
    align: "right",
  });
  doc.text(
    `Válida hasta: ${formatoFecha(c.fecha_vencimiento)}`,
    derecha,
    y + 22.5,
    { align: "right" }
  );

  y += Math.max(altoLogo, altoTexto, 26) + 4;
  doc.setDrawColor(...ROSA);
  doc.setLineWidth(0.5);
  doc.line(margen, y, derecha, y);
  y += 7;

  // ---------- Cliente ----------
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...GRIS);
  doc.text("CLIENTE", margen, y);
  y += 5;
  doc.setFontSize(11);
  doc.setTextColor(...NEGRO);
  doc.text(c.cliente_nombre, margen, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  doc.text(`Teléfono: ${c.cliente_telefono}`, margen, y);
  y += 8;

  // ---------- Productos ----------
  const estiloTabla = {
    theme: "striped" as const,
    headStyles: { fillColor: ROSA, textColor: 255 },
    styles: { fontSize: 9, cellPadding: 2 },
    margin: { left: margen, right: margen, top: margen, bottom: 22 },
  };

  const productos = [...c.cotizacion_items].sort((a, b) => a.orden - b.orden);
  autoTable(doc, {
    ...estiloTabla,
    startY: y,
    head: [["Producto", "Cantidad", "Precio unitario", "Total"]],
    body: productos.map((i) => [
      i.descripcion,
      `${Number(i.cantidad)}${i.unidad ? " " + i.unidad : ""}`,
      dinero(i.precio_unitario),
      dinero(i.total_linea),
    ]),
    columnStyles: {
      1: { halign: "right", cellWidth: 30 },
      2: { halign: "right", cellWidth: 32 },
      3: { halign: "right", cellWidth: 32 },
    },
  });
  y = finalDeTabla(doc, y) + 6;

  // ---------- Adicionales ----------
  const adicionales = [...c.cotizacion_adicionales].sort(
    (a, b) => a.orden - b.orden
  );
  if (adicionales.length > 0) {
    nuevaPaginaSiHaceFalta(20);
    autoTable(doc, {
      ...estiloTabla,
      startY: y,
      head: [["Adicionales", "Cantidad", "Precio unitario", "Total"]],
      body: adicionales.map((a) => [
        a.nombre,
        String(Number(a.cantidad)),
        dinero(a.precio_unitario),
        dinero(a.total_linea),
      ]),
      columnStyles: {
        1: { halign: "right", cellWidth: 30 },
        2: { halign: "right", cellWidth: 32 },
        3: { halign: "right", cellWidth: 32 },
      },
    });
    y = finalDeTabla(doc, y) + 6;
  }

  // ---------- Totales ----------
  nuevaPaginaSiHaceFalta(55);
  const xEtiqueta = 120;
  const fila = (etiqueta: string, valor: string, destacar = false) => {
    if (destacar) {
      doc.setFillColor(253, 242, 248);
      doc.rect(xEtiqueta - 3, y - 5, derecha - xEtiqueta + 6, 8, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...ROSA);
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(...NEGRO);
    }
    doc.text(etiqueta, xEtiqueta, y);
    doc.text(valor, derecha, y, { align: "right" });
    y += destacar ? 8 : 5.5;
  };

  fila("Subtotal", dinero(c.subtotal));
  if (c.descuento_monto > 0) {
    const detalle =
      c.descuento_tipo === "porcentaje"
        ? ` (${Number(c.descuento_valor)} %)`
        : "";
    fila(`Descuento${detalle}`, "- " + dinero(c.descuento_monto));
  }
  if (c.costo_entrega > 0) {
    fila("Entrega", dinero(c.costo_entrega));
  }
  if (c.impuesto_monto > 0) {
    fila(c.impuesto_nombre ?? "Impuesto", dinero(c.impuesto_monto));
  }
  y += 1;
  fila("TOTAL", dinero(c.total), true);
  if (c.anticipo_monto > 0) {
    fila(
      `Anticipo (${Number(c.anticipo_porcentaje)} %)`,
      dinero(c.anticipo_monto)
    );
    fila("Saldo pendiente", dinero(c.saldo));
  }
  y += 6;

  // ---------- Notas y condiciones ----------
  const bloques: [string, string | null][] = [
    ["Tiempo estimado de preparación", c.tiempo_preparacion],
    ["Instrucciones", c.instrucciones],
    ["Observaciones", c.observaciones],
    ["Condiciones comerciales", c.condiciones],
  ];
  for (const [titulo, texto] of bloques) {
    if (!texto || !texto.trim()) {
      continue;
    }
    nuevaPaginaSiHaceFalta(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...ROSA);
    doc.text(titulo, margen, y);
    y += 4.5;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...NEGRO);
    const lineas = doc.splitTextToSize(texto.trim(), derecha - margen) as string[];
    for (const linea of lineas) {
      nuevaPaginaSiHaceFalta(5);
      doc.text(linea, margen, y);
      y += 4.3;
    }
    y += 3;
  }

  // ---------- Pie de página ----------
  const contactoPie = [
    empresa.telefono_whatsapp ? `WhatsApp ${empresa.telefono_whatsapp}` : "",
    empresa.tiktok ? `TikTok ${empresa.tiktok}` : "",
  ]
    .filter((t) => t !== "")
    .join("  |  ");
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.2);
    doc.line(margen, altoPagina - 16, derecha, altoPagina - 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text(
      empresa.nombre_comercial + (contactoPie ? "  |  " + contactoPie : ""),
      anchoPagina / 2,
      altoPagina - 11,
      { align: "center" }
    );
    doc.text(`Página ${i} de ${paginas}`, anchoPagina / 2, altoPagina - 7, {
      align: "center",
    });
  }

  return doc;
}

// Descarga el archivo, por ejemplo COT-2026-00001.pdf
export async function descargarPdfCotizacion(
  c: Cotizacion,
  empresa: Configuracion
) {
  const doc = await generarPdfCotizacion(c, empresa);
  doc.save(`${c.numero}.pdf`);
}

// Abre el PDF en una pestaña nueva, desde donde se puede imprimir
export async function abrirPdfCotizacion(
  c: Cotizacion,
  empresa: Configuracion
) {
  const ventana = window.open("", "_blank");
  try {
    const doc = await generarPdfCotizacion(c, empresa);
    const enlace = URL.createObjectURL(doc.output("blob"));
    if (ventana) {
      ventana.location.href = enlace;
    } else {
      window.open(enlace, "_blank");
    }
  } catch (err) {
    if (ventana) {
      ventana.close();
    }
    throw err;
  }
}
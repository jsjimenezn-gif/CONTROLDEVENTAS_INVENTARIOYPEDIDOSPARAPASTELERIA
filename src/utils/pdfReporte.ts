import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { Configuracion } from "../types/configuracion";
import { formatoFecha } from "./fechas";
import { dinero } from "./formato";
import { cargarLogo } from "./pdfCotizacion";

type Color = [number, number, number];

const ROSA: Color = [219, 39, 119];
const GRIS: Color = [100, 100, 100];
const NEGRO: Color = [30, 30, 30];

export interface DatosReportePdf {
  desde: string;
  hasta: string;
  indicadores: [string, string][];
  periodos: {
    etiqueta: string;
    ingresos: number;
    costos: number;
    ganancia: number;
    gastos: number | null;
    neta: number | null;
  }[];
  productos: {
    descripcion: string;
    cantidad: string;
    ingreso: number;
    ganancia: number;
    margen: string;
  }[];
  gastosCategoria: { categoria: string; total: number }[];
  notas: string[];
}

function finalDeTabla(doc: jsPDF, respaldo: number): number {
  const datos = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable;
  return datos ? datos.finalY : respaldo;
}

export async function generarPdfReporte(
  empresa: Configuracion,
  d: DatosReportePdf
): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const anchoPagina = doc.internal.pageSize.getWidth();
  const altoPagina = doc.internal.pageSize.getHeight();
  const margen = 15;
  const derecha = anchoPagina - margen;

  let y = margen;

  // ---------- Encabezado ----------
  const logo = empresa.logo_url ? await cargarLogo(empresa.logo_url) : null;
  let xTexto = margen;
  let altoLogo = 0;
  if (logo) {
    const maximo = 22;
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

  const contacto = [
    empresa.telefono_whatsapp ? `WhatsApp: ${empresa.telefono_whatsapp}` : "",
    empresa.tiktok ? `TikTok: ${empresa.tiktok}` : "",
  ].filter((t) => t !== "");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  contacto.forEach((linea, n) => {
    doc.text(linea, xTexto, y + 13 + n * 4.2);
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...NEGRO);
  doc.text("REPORTE", derecha, y + 7, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  doc.text(
    `Del ${formatoFecha(d.desde)} al ${formatoFecha(d.hasta)}`,
    derecha,
    y + 13,
    { align: "right" }
  );
  doc.text(
    `Generado: ${new Date().toLocaleDateString("es-PE")}`,
    derecha,
    y + 17.5,
    { align: "right" }
  );

  y += Math.max(altoLogo, 13 + contacto.length * 4.2, 22) + 4;
  doc.setDrawColor(...ROSA);
  doc.setLineWidth(0.5);
  doc.line(margen, y, derecha, y);
  y += 7;

  const estiloTabla = {
    theme: "striped" as const,
    headStyles: { fillColor: ROSA, textColor: 255 },
    styles: { fontSize: 8.5, cellPadding: 1.8 },
    margin: { left: margen, right: margen, top: margen, bottom: 22 },
  };

  const seccion = (titulo: string) => {
    if (y > altoPagina - 55) {
      doc.addPage();
      y = margen;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...ROSA);
    doc.text(titulo, margen, y);
    y += 3;
  };

  // ---------- Indicadores ----------
  seccion("Indicadores del período");
  autoTable(doc, {
    ...estiloTabla,
    startY: y,
    head: [["Indicador", "Valor"]],
    body: d.indicadores,
    columnStyles: { 1: { halign: "right", cellWidth: 45 } },
  });
  y = finalDeTabla(doc, y) + 8;

  // ---------- Por período ----------
  if (d.periodos.length > 0) {
    seccion("Resumen por período");
    autoTable(doc, {
      ...estiloTabla,
      startY: y,
      head: [["Período", "Ingresos", "Costos", "Ganancia bruta", "Gastos", "Ganancia neta"]],
      body: d.periodos.map((p) => [
        p.etiqueta,
        dinero(p.ingresos),
        dinero(p.costos),
        dinero(p.ganancia),
        p.gastos === null ? "-" : dinero(p.gastos),
        p.neta === null ? "-" : dinero(p.neta),
      ]),
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
        5: { halign: "right" },
      },
    });
    y = finalDeTabla(doc, y) + 8;
  }

  // ---------- Productos ----------
  if (d.productos.length > 0) {
    seccion("Ganancia por producto");
    autoTable(doc, {
      ...estiloTabla,
      startY: y,
      head: [["Producto", "Cantidad", "Ingresos", "Ganancia", "Margen"]],
      body: d.productos.map((p) => [
        p.descripcion,
        p.cantidad,
        dinero(p.ingreso),
        dinero(p.ganancia),
        p.margen,
      ]),
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
      },
    });
    y = finalDeTabla(doc, y) + 8;
  }

  // ---------- Gastos ----------
  if (d.gastosCategoria.length > 0) {
    seccion("Gastos por categoría");
    autoTable(doc, {
      ...estiloTabla,
      startY: y,
      head: [["Categoría", "Total"]],
      body: d.gastosCategoria.map((g) => [g.categoria, dinero(g.total)]),
      columnStyles: { 1: { halign: "right", cellWidth: 45 } },
    });
    y = finalDeTabla(doc, y) + 8;
  }

  // ---------- Notas ----------
  if (d.notas.length > 0) {
    if (y > altoPagina - 40) {
      doc.addPage();
      y = margen;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...GRIS);
    for (const nota of d.notas) {
      const lineas = doc.splitTextToSize(nota, derecha - margen) as string[];
      for (const linea of lineas) {
        if (y > altoPagina - 24) {
          doc.addPage();
          y = margen;
        }
        doc.text(linea, margen, y);
        y += 4;
      }
      y += 1.5;
    }
  }

  // ---------- Pie de página ----------
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.2);
    doc.line(margen, altoPagina - 14, derecha, altoPagina - 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text(empresa.nombre_comercial, margen, altoPagina - 9);
    doc.text(`Página ${i} de ${paginas}`, derecha, altoPagina - 9, {
      align: "right",
    });
  }

  return doc;
}

export async function descargarPdfReporte(
  empresa: Configuracion,
  d: DatosReportePdf
) {
  const doc = await generarPdfReporte(empresa, d);
  doc.save(`reporte_${d.desde}_${d.hasta}.pdf`);
}
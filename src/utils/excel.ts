import * as XLSX from "xlsx";

export type FormatoColumna = "texto" | "moneda" | "porcentaje" | "numero";

export interface HojaExcel {
  nombre: string; // máximo 31 caracteres
  filas: (string | number | null)[][];
  formatos: FormatoColumna[]; // un formato por columna
  anchos?: number[];
}

// Crea y descarga un archivo .xlsx con una o varias hojas
export function descargarExcel(nombreArchivo: string, hojas: HojaExcel[]) {
  const libro = XLSX.utils.book_new();

  for (const h of hojas) {
    const hoja = XLSX.utils.aoa_to_sheet(h.filas);
    const anchos = h.anchos ?? h.formatos.map(() => 18);
    hoja["!cols"] = anchos.map((w) => ({ wch: w }));

    const ref = hoja["!ref"];
    if (ref) {
      const rango = XLSX.utils.decode_range(ref);
      for (let r = rango.s.r; r <= rango.e.r; r++) {
        for (let c = rango.s.c; c <= rango.e.c; c++) {
          const celda = hoja[XLSX.utils.encode_cell({ r, c })];
          if (!celda || celda.t !== "n") {
            continue;
          }
          const formato = h.formatos[c];
          if (formato === "moneda") {
            celda.z = "#,##0.00";
          } else if (formato === "porcentaje") {
            celda.z = '0.0"%"';
          }
        }
      }
    }

    XLSX.utils.book_append_sheet(libro, hoja, h.nombre.slice(0, 31));
  }

  XLSX.writeFile(libro, nombreArchivo);
}
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Decimal from "decimal.js";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useConfiguracion } from "../context/ConfiguracionContext";
import {
  LIMITE_FILAS,
  obtenerCobradoPeriodo,
  obtenerPendientes,
  obtenerResumenCotizaciones,
  Pendientes,
  ResumenCotizaciones,
} from "../services/estadisticasService";
import {
  obtenerGastosReporte,
  obtenerVentasReporte,
  VentaReporte,
} from "../services/reportesService";
import { rankingProductos, resumirVentas } from "../utils/estadisticas";
import { descargarExcel, HojaExcel } from "../utils/excel";
import { formatoFecha, hoyISO, sumarDias } from "../utils/fechas";
import { cantidadFmt, dinero } from "../utils/formato";
import { gastosPorCategoria, totalGastos } from "../utils/gastos";
import { inicioMesISO, inicioSemanaISO } from "../utils/periodos";
import { descargarPdfReporte } from "../utils/pdfReporte";
import {
  Agrupacion,
  detalleProducto,
  diasEntre,
  GastoResumen,
  periodoAnterior,
  resumenPorModalidad,
  serieTemporal,
  variacionPct,
} from "../utils/reportes";
import { AvisoFlotante } from "../components/ui";

interface Aplicado {
  desde: string;
  hasta: string;
  agrupacion: Agrupacion;
  comparar: boolean;
}

interface Datos {
  ventas: VentaReporte[];
  gastos: GastoResumen[];
  cobrado: Decimal;
  cotizaciones: ResumenCotizaciones;
  pendientes: Pendientes;
  ventasPrev: VentaReporte[];
  gastosPrev: GastoResumen[];
}

const ETIQ_MODALIDAD: Record<string, string> = {
  unidad: "Por unidad",
  mayorista: "Mayorista",
  personalizado: "Personalizado",
};

function n(valor: Decimal.Value): number {
  return new Decimal(valor).toDecimalPlaces(2).toNumber();
}

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

function validar(desde: string, hasta: string, agrupacion: Agrupacion) {
  if (!desde || !hasta) {
    return "Indica las dos fechas.";
  }
  if (desde > hasta) {
    return "La fecha inicial no puede ser posterior a la final.";
  }
  if (agrupacion !== "mes" && diasEntre(desde, hasta) > 366) {
    return "Para rangos de más de un año usa la agrupación por mes.";
  }
  return null;
}

interface TarjetaProps {
  titulo: string;
  valor: string;
  detalle?: string;
  variacion?: string;
  resaltar?: boolean;
  enlace?: string;
  textoEnlace?: string;
}

function Tarjeta({
  titulo,
  valor,
  detalle,
  variacion,
  resaltar,
  enlace,
  textoEnlace,
}: TarjetaProps) {
  return (
    <div
      className={
        "rounded-lg shadow p-4 " +
        (resaltar ? "bg-pink-50 border border-pink-200" : "bg-white")
      }
    >
      <p className="text-sm text-gray-600">{titulo}</p>
      <p className="text-2xl font-bold">{valor}</p>
      {detalle && <p className="text-xs text-gray-500 mt-1">{detalle}</p>}
      {variacion && <p className="text-xs text-blue-700 mt-1">{variacion}</p>}
      {enlace && (
        <Link to={enlace} className="text-xs text-pink-600 mt-1 inline-block">
          {textoEnlace ?? "Ver detalle"}
        </Link>
      )}
    </div>
  );
}

export default function Reportes() {
  const { config } = useConfiguracion();

  const hoy = hoyISO();
  const mes = inicioMesISO(hoy);

  const [desde, setDesde] = useState(mes);
  const [hasta, setHasta] = useState(hoy);
  const [agrupacion, setAgrupacion] = useState<Agrupacion>("dia");
  const [comparar, setComparar] = useState(false);
  const [aplicado, setAplicado] = useState<Aplicado>({
    desde: mes,
    hasta: hoy,
    agrupacion: "dia",
    comparar: false,
  });
  const [errorFechas, setErrorFechas] = useState<string | null>(null);

  const [datos, setDatos] = useState<Datos | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setError(null);
      const [ventas, gastos, cobrado, cotizaciones, pendientes] =
        await Promise.all([
          obtenerVentasReporte(aplicado.desde, aplicado.hasta),
          obtenerGastosReporte(aplicado.desde, aplicado.hasta),
          obtenerCobradoPeriodo(aplicado.desde, aplicado.hasta),
          obtenerResumenCotizaciones(aplicado.desde, aplicado.hasta),
          obtenerPendientes(),
        ]);

      let ventasPrev: VentaReporte[] = [];
      let gastosPrev: GastoResumen[] = [];
      if (aplicado.comparar) {
        const p = periodoAnterior(aplicado.desde, aplicado.hasta);
        const previos = await Promise.all([
          obtenerVentasReporte(p.desde, p.hasta),
          obtenerGastosReporte(p.desde, p.hasta),
        ]);
        ventasPrev = previos[0];
        gastosPrev = previos[1];
      }

      setDatos({
        ventas,
        gastos,
        cobrado,
        cotizaciones,
        pendientes,
        ventasPrev,
        gastosPrev,
      });
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setLoading(false);
    }
  }, [aplicado]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function aplicar(e: FormEvent) {
    e.preventDefault();
    const problema = validar(desde, hasta, agrupacion);
    if (problema) {
      setErrorFechas(problema);
      return;
    }
    setErrorFechas(null);
    setMensaje(null);
    setAplicado({ desde, hasta, agrupacion, comparar });
  }

  function usarRango(d: string, h: string) {
    const problema = validar(d, h, agrupacion);
    setDesde(d);
    setHasta(h);
    if (problema) {
      setErrorFechas(problema);
      return;
    }
    setErrorFechas(null);
    setMensaje(null);
    setAplicado({ desde: d, hasta: h, agrupacion, comparar });
  }

  if (loading) {
    return <h2 className="p-6">Cargando reportes...</h2>;
  }

  const mesAnteriorFin = sumarDias(mes, -1);
  const mesAnteriorInicio = inicioMesISO(mesAnteriorFin);

  const ventas = datos ? datos.ventas : [];
  const gastos = datos ? datos.gastos : [];
  const resumen = resumirVentas(ventas);
  const totalG = totalGastos(gastos);
  const hayGastos = gastos.length > 0;
  const gananciaNeta = resumen.ganancia.minus(totalG);
  const serie = serieTemporal(
    ventas,
    gastos,
    aplicado.desde,
    aplicado.hasta,
    aplicado.agrupacion
  );
  const items = ventas.flatMap((v) => v.venta_items);
  const productos = rankingProductos(items, 1000);
  const modalidades = resumenPorModalidad(items);
  const categorias = gastosPorCategoria(gastos);
  const cotizaciones = datos ? datos.cotizaciones : null;
  const pendientes = datos ? datos.pendientes : null;
  const cobrado = datos ? datos.cobrado : new Decimal(0);

  const resumenPrev = resumirVentas(datos ? datos.ventasPrev : []);
  const totalGPrev = totalGastos(datos ? datos.gastosPrev : []);
  const hayPrev = aplicado.comparar && datos !== null;

  function textoVariacion(
    actual: Decimal.Value,
    anterior: Decimal.Value
  ): string | undefined {
    if (!hayPrev) {
      return undefined;
    }
    const v = variacionPct(actual, anterior);
    if (!v) {
      return `Sin base de comparación (anterior: ${dinero(anterior)})`;
    }
    const signo = v.gte(0) ? "+" : "";
    return `${signo}${v.toDecimalPlaces(1).toString()} % frente al período anterior (${dinero(
      anterior
    )})`;
  }

  const quizasIncompleto = ventas.length >= LIMITE_FILAS;

  const datosGrafico2 = serie.map((p) => ({
    etiqueta: p.etiqueta,
    ganancia: p.ganancia,
    gastos: p.gastos,
    neta: n(new Decimal(p.ganancia).minus(p.gastos)),
  }));
  const datosCategorias = categorias.map((c) => ({
    categoria: c.categoria,
    total: n(c.total),
  }));

  const indicadores: {
    etiqueta: string;
    monto?: number | string;
    otro?: number;
  }[] = [
    { etiqueta: "Ventas realizadas (total facturado)", monto: n(resumen.totalVentas) },
    { etiqueta: "Número de ventas", otro: resumen.cantidad },
    { etiqueta: "Cotizaciones emitidas (sin borradores)", otro: cotizaciones ? cotizaciones.emitidas : 0 },
    { etiqueta: "Cotizaciones aceptadas", otro: cotizaciones ? cotizaciones.aceptadas : 0 },
    {
      etiqueta: "Total de cotizaciones aceptadas (no es venta hasta convertirla)",
      monto: cotizaciones ? n(cotizaciones.totalAceptado) : 0,
    },
    { etiqueta: "Dinero cobrado en el período", monto: n(cobrado) },
    {
      etiqueta: "Saldos pendientes de cobro (todas las ventas)",
      monto: pendientes ? n(pendientes.saldoPorCobrar) : 0,
    },
    { etiqueta: "Ingresos de ventas (sin impuestos, con descuentos)", monto: n(resumen.ingresoNeto) },
    { etiqueta: "Costos de producción", monto: n(resumen.costos) },
    { etiqueta: "Ganancia bruta estimada", monto: n(resumen.ganancia) },
    {
      etiqueta: "Margen bruto (%)",
      otro: resumen.margenPct ? n(resumen.margenPct) : undefined,
    },
    { etiqueta: "Descuentos otorgados", monto: n(resumen.descuentos) },
    { etiqueta: "Impuestos recaudados", monto: n(resumen.impuestos) },
    { etiqueta: "Gastos registrados", monto: n(totalG) },
    {
      etiqueta: "Ganancia neta estimada",
      monto: hayGastos ? n(gananciaNeta) : "Sin gastos registrados",
    },
  ];

  const filasProductos = productos.map((p) => {
    const det = detalleProducto(p);
    return { p, det };
  });

  function exportarExcel() {
    if (!config) {
      return;
    }
    const hojas: HojaExcel[] = [
      {
        nombre: "Resumen",
        anchos: [62, 22, 22],
        formatos: ["texto", "moneda", "numero"],
        filas: [
          ["Reporte de ventas, costos y ganancias", null, null],
          ["Negocio", config.nombre_comercial, null],
          [
            "Período",
            `${formatoFecha(aplicado.desde)} al ${formatoFecha(aplicado.hasta)}`,
            null,
          ],
          [null, null, null],
          ["Indicador", "Monto (S/)", "Cantidad / %"],
          ...indicadores.map((i): (string | number | null)[] => [
            i.etiqueta,
            i.monto === undefined ? null : i.monto,
            i.otro === undefined ? null : i.otro,
          ]),
        ],
      },
      {
        nombre: "Por período",
        anchos: [16, 18, 18, 18, 18, 18],
        formatos: ["texto", "moneda", "moneda", "moneda", "moneda", "moneda"],
        filas: [
          ["Período", "Ingresos", "Costos", "Ganancia bruta", "Gastos", "Ganancia neta"],
          ...serie.map((p): (string | number | null)[] => [
            p.etiqueta,
            p.ingresos,
            p.costos,
            p.ganancia,
            hayGastos ? p.gastos : null,
            hayGastos ? n(new Decimal(p.ganancia).minus(p.gastos)) : null,
          ]),
        ],
      },
      {
        nombre: "Por producto",
        anchos: [32, 12, 16, 16, 16, 18, 18, 12],
        formatos: ["texto", "numero", "moneda", "moneda", "moneda", "moneda", "moneda", "porcentaje"],
        filas: [
          [
            "Producto",
            "Cantidad",
            "Ingresos",
            "Costos",
            "Ganancia",
            "Ganancia por unidad",
            "Ganancia por docena",
            "Margen",
          ],
          ...filasProductos.map(({ p, det }): (string | number | null)[] => [
            p.descripcion,
            n(p.cantidad),
            n(p.ingreso),
            n(p.costo),
            n(p.ganancia),
            det.gananciaUnidad ? n(det.gananciaUnidad) : null,
            det.gananciaDocena ? n(det.gananciaDocena) : null,
            det.margenPct ? n(det.margenPct) : null,
          ]),
        ],
      },
      {
        nombre: "Por modalidad",
        anchos: [18, 12, 16, 16, 16, 12],
        formatos: ["texto", "numero", "moneda", "moneda", "moneda", "porcentaje"],
        filas: [
          ["Modalidad", "Cantidad", "Ingresos", "Costos", "Ganancia", "Margen"],
          ...modalidades.map((m): (string | number | null)[] => [
            ETIQ_MODALIDAD[m.modalidad] ?? m.modalidad,
            n(m.cantidad),
            n(m.ingreso),
            n(m.costo),
            n(m.ganancia),
            m.margenPct ? n(m.margenPct) : null,
          ]),
        ],
      },
      {
        nombre: "Gastos",
        anchos: [30, 18],
        formatos: ["texto", "moneda"],
        filas: [
          ["Categoría", "Total"],
          ...categorias.map((c): (string | number | null)[] => [
            c.categoria,
            n(c.total),
          ]),
        ],
      },
    ];
    descargarExcel(`reporte_${aplicado.desde}_${aplicado.hasta}.xlsx`, hojas);
  }

  async function exportarPdf() {
    if (!config) {
      return;
    }
    try {
      await descargarPdfReporte(config, {
        desde: aplicado.desde,
        hasta: aplicado.hasta,
        indicadores: indicadores.map((i): [string, string] => {
          let valor = "-";
          if (typeof i.monto === "number") {
            valor = dinero(i.monto);
          } else if (typeof i.monto === "string") {
            valor = i.monto;
          } else if (i.otro !== undefined) {
            valor = i.etiqueta.includes("(%)") ? `${i.otro} %` : String(i.otro);
          }
          return [i.etiqueta, valor];
        }),
        periodos: serie.map((p) => ({
          etiqueta: p.etiqueta,
          ingresos: p.ingresos,
          costos: p.costos,
          ganancia: p.ganancia,
          gastos: hayGastos ? p.gastos : null,
          neta: hayGastos ? n(new Decimal(p.ganancia).minus(p.gastos)) : null,
        })),
        productos: filasProductos.slice(0, 15).map(({ p, det }) => ({
          descripcion: p.descripcion,
          cantidad: cantidadFmt(p.cantidad),
          ingreso: n(p.ingreso),
          ganancia: n(p.ganancia),
          margen: det.margenPct
            ? det.margenPct.toDecimalPlaces(1).toString() + " %"
            : "-",
        })),
        gastosCategoria: categorias.map((c) => ({
          categoria: c.categoria,
          total: n(c.total),
        })),
        notas: [
          "La ganancia bruta estimada es el ingreso (sin impuestos y con descuentos) menos el costo de producción registrado.",
          hayGastos
            ? "La ganancia neta estimada descuenta además los gastos registrados en el período."
            : "No hay gastos registrados en el período, por eso no se calcula la ganancia neta.",
          "Las cotizaciones aceptadas no cuentan como ventas hasta convertirlas en venta.",
        ],
      });
    } catch (err) {
      setMensaje("No se pudo generar el PDF: " + mensajeDeError(err));
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-3xl font-bold">Reportes</h1>
        <div className="flex gap-3">
          <button
            onClick={exportarExcel}
            className="border border-green-700 text-green-700 px-4 py-2 rounded"
          >
            Descargar Excel
          </button>
          <button
            onClick={exportarPdf}
            className="border border-pink-600 text-pink-600 px-4 py-2 rounded"
          >
            Descargar resumen PDF
          </button>
        </div>
      </div>

      {error && (
        <p className="text-red-600">No se pudo cargar el reporte: {error}</p>
      )}
      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} tono="error" />

      <form
        onSubmit={aplicar}
        className="bg-white p-4 rounded-lg shadow flex flex-wrap gap-3 items-end"
      >
        <div>
          <label className="block text-xs text-gray-500">Desde</label>
          <input
            type="date"
            className="border p-2 rounded"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Hasta</label>
          <input
            type="date"
            className="border p-2 rounded"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Agrupar</label>
          <select
            className="border p-2 rounded"
            value={agrupacion}
            onChange={(e) => setAgrupacion(e.target.value as Agrupacion)}
          >
            <option value="dia">Por día</option>
            <option value="semana">Por semana</option>
            <option value="mes">Por mes</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={comparar}
            onChange={(e) => setComparar(e.target.checked)}
          />
          Comparar con el período anterior
        </label>
        <button
          type="submit"
          className="bg-pink-600 text-white px-4 py-2 rounded hover:bg-pink-700"
        >
          Aplicar
        </button>
        <div className="w-full flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => usarRango(hoy, hoy)}
            className="border px-3 py-1 rounded text-sm"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => usarRango(inicioSemanaISO(hoy), hoy)}
            className="border px-3 py-1 rounded text-sm"
          >
            Esta semana
          </button>
          <button
            type="button"
            onClick={() => usarRango(mes, hoy)}
            className="border px-3 py-1 rounded text-sm"
          >
            Este mes
          </button>
          <button
            type="button"
            onClick={() => usarRango(mesAnteriorInicio, mesAnteriorFin)}
            className="border px-3 py-1 rounded text-sm"
          >
            Mes anterior
          </button>
          <button
            type="button"
            onClick={() => usarRango(sumarDias(hoy, -29), hoy)}
            className="border px-3 py-1 rounded text-sm"
          >
            Últimos 30 días
          </button>
        </div>
        {errorFechas && (
          <p className="text-sm text-red-600 w-full">{errorFechas}</p>
        )}
      </form>

      <p className="text-sm text-gray-600">
        Período: {formatoFecha(aplicado.desde)} al {formatoFecha(aplicado.hasta)}
        {hayPrev &&
          ` (comparado con ${formatoFecha(
            periodoAnterior(aplicado.desde, aplicado.hasta).desde
          )} al ${formatoFecha(
            periodoAnterior(aplicado.desde, aplicado.hasta).hasta
          )})`}
      </p>

      {quizasIncompleto && (
        <p className="bg-yellow-50 border border-yellow-300 text-yellow-800 rounded p-3 text-sm">
          Hay {LIMITE_FILAS} o más ventas en el rango: los totales pueden estar
          incompletos. Acorta el período.
        </p>
      )}

      <div>
        <h2 className="text-lg font-bold mb-2">
          Ventas, cotizaciones y cobros
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Tarjeta
            titulo="Ventas realizadas"
            valor={dinero(resumen.totalVentas)}
            detalle={`${resumen.cantidad} venta(s), total facturado`}
            variacion={textoVariacion(
              resumen.totalVentas,
              resumenPrev.totalVentas
            )}
            enlace="/ventas"
          />
          <Tarjeta
            titulo="Cotizaciones aceptadas"
            valor={String(cotizaciones ? cotizaciones.aceptadas : 0)}
            detalle={`${dinero(
              cotizaciones ? cotizaciones.totalAceptado : 0
            )}. No son ventas hasta convertirlas.`}
            enlace="/cotizaciones"
          />
          <Tarjeta
            titulo="Dinero cobrado"
            valor={dinero(cobrado)}
            detalle="Pagos registrados en el período"
          />
          <Tarjeta
            titulo="Saldos pendientes"
            valor={dinero(pendientes ? pendientes.saldoPorCobrar : 0)}
            detalle="De todas las ventas activas"
            enlace="/ventas"
          />
        </div>
      </div>

      <div>
        <h2 className="text-lg font-bold mb-2">Ingresos, costos y ganancias</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Tarjeta
            titulo="Ingresos de ventas"
            valor={dinero(resumen.ingresoNeto)}
            detalle="Con descuentos y sin impuestos"
            variacion={textoVariacion(
              resumen.ingresoNeto,
              resumenPrev.ingresoNeto
            )}
          />
          <Tarjeta
            titulo="Costos de producción"
            valor={dinero(resumen.costos)}
            variacion={textoVariacion(resumen.costos, resumenPrev.costos)}
          />
          <Tarjeta
            titulo="Ganancia bruta estimada"
            valor={dinero(resumen.ganancia)}
            detalle={
              resumen.margenPct
                ? `Margen ${resumen.margenPct.toDecimalPlaces(1).toString()} %`
                : undefined
            }
            variacion={textoVariacion(resumen.ganancia, resumenPrev.ganancia)}
            resaltar
          />
          <Tarjeta
            titulo="Descuentos otorgados"
            valor={dinero(resumen.descuentos)}
          />
          {resumen.impuestos.gt(0) && (
            <Tarjeta
              titulo="Impuestos recaudados"
              valor={dinero(resumen.impuestos)}
            />
          )}
          <Tarjeta
            titulo="Gastos registrados"
            valor={dinero(totalG)}
            variacion={textoVariacion(totalG, totalGPrev)}
            enlace="/gastos"
          />
          {hayGastos ? (
            <Tarjeta
              titulo="Ganancia neta estimada"
              valor={dinero(gananciaNeta)}
              detalle="Ganancia bruta menos gastos"
              variacion={textoVariacion(
                gananciaNeta,
                resumenPrev.ganancia.minus(totalGPrev)
              )}
              resaltar
            />
          ) : (
            <Tarjeta
              titulo="Ganancia neta estimada"
              valor="No disponible"
              detalle="No hay gastos registrados en el período."
              enlace="/gastos"
              textoEnlace="Registrar gastos"
            />
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-4">
        <h2 className="text-lg font-bold mb-2">
          Ingresos, costos y ganancia bruta
        </h2>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={serie}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="etiqueta" />
            <YAxis />
            <Tooltip formatter={(valor) => dinero(Number(valor))} />
            <Legend />
            <Bar dataKey="ingresos" name="Ingresos" fill="#db2777" />
            <Bar dataKey="costos" name="Costos" fill="#9ca3af" />
            <Bar dataKey="ganancia" name="Ganancia bruta" fill="#16a34a" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {hayGastos && (
        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-bold mb-2">
            Ganancia bruta, gastos y ganancia neta
          </h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={datosGrafico2}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="etiqueta" />
              <YAxis />
              <Tooltip formatter={(valor) => dinero(Number(valor))} />
              <Legend />
              <Bar dataKey="ganancia" name="Ganancia bruta" fill="#16a34a" />
              <Bar dataKey="gastos" name="Gastos" fill="#9333ea" />
              <Bar dataKey="neta" name="Ganancia neta" fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
          <p className="text-xs text-gray-500 mt-2">
            Los gastos se cuentan en la fecha en que se registraron, así que un
            gasto grande puede dejar negativa la ganancia neta de ese día o de
            esa semana.
          </p>
        </div>
      )}

      {categorias.length > 0 && (
        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-bold mb-2">Gastos por categoría</h2>
          <ResponsiveContainer
            width="100%"
            height={Math.max(200, categorias.length * 40)}
          >
            <BarChart layout="vertical" data={datosCategorias}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis type="category" dataKey="categoria" width={130} />
              <Tooltip formatter={(valor) => dinero(Number(valor))} />
              <Bar dataKey="total" name="Gasto" fill="#9333ea" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <h2 className="text-lg font-bold p-4 pb-2">Resumen por período</h2>
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Período</th>
              <th className="p-3">Ingresos</th>
              <th className="p-3">Costos</th>
              <th className="p-3">Ganancia bruta</th>
              <th className="p-3">Gastos</th>
              <th className="p-3">Ganancia neta</th>
            </tr>
          </thead>
          <tbody>
            {serie.map((p) => (
              <tr key={p.clave} className="border-t">
                <td className="p-3">{p.etiqueta}</td>
                <td className="p-3">{dinero(p.ingresos)}</td>
                <td className="p-3">{dinero(p.costos)}</td>
                <td className="p-3">{dinero(p.ganancia)}</td>
                <td className="p-3">{hayGastos ? dinero(p.gastos) : "-"}</td>
                <td className="p-3">
                  {hayGastos
                    ? dinero(new Decimal(p.ganancia).minus(p.gastos))
                    : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <h2 className="text-lg font-bold p-4 pb-2">Ganancia por producto</h2>
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Producto</th>
              <th className="p-3">Cantidad</th>
              <th className="p-3">Ingresos</th>
              <th className="p-3">Costos</th>
              <th className="p-3">Ganancia</th>
              <th className="p-3">Por unidad</th>
              <th className="p-3">Por docena</th>
              <th className="p-3">Margen</th>
            </tr>
          </thead>
          <tbody>
            {filasProductos.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={8}>
                  No hay ventas en el período.
                </td>
              </tr>
            )}
            {filasProductos.map(({ p, det }) => (
              <tr key={p.descripcion} className="border-t">
                <td className="p-3">{p.descripcion}</td>
                <td className="p-3">{cantidadFmt(p.cantidad)}</td>
                <td className="p-3">{dinero(p.ingreso)}</td>
                <td className="p-3">{dinero(p.costo)}</td>
                <td className="p-3">{dinero(p.ganancia)}</td>
                <td className="p-3">
                  {det.gananciaUnidad ? dinero(det.gananciaUnidad) : "-"}
                </td>
                <td className="p-3">
                  {det.gananciaDocena ? dinero(det.gananciaDocena) : "-"}
                </td>
                <td className="p-3">
                  {det.margenPct
                    ? det.margenPct.toDecimalPlaces(1).toString() + " %"
                    : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-gray-500 p-4">
          Calculada por producto, antes de descuentos generales y entrega. Por
          eso la suma puede diferir de la ganancia bruta total. "Por docena" es
          la ganancia por unidad multiplicada por 12.
        </p>
      </div>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <h2 className="text-lg font-bold p-4 pb-2">Por modalidad de venta</h2>
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Modalidad</th>
              <th className="p-3">Cantidad</th>
              <th className="p-3">Ingresos</th>
              <th className="p-3">Costos</th>
              <th className="p-3">Ganancia</th>
              <th className="p-3">Margen</th>
            </tr>
          </thead>
          <tbody>
            {modalidades.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={6}>
                  No hay ventas en el período.
                </td>
              </tr>
            )}
            {modalidades.map((m) => (
              <tr key={m.modalidad} className="border-t">
                <td className="p-3">
                  {ETIQ_MODALIDAD[m.modalidad] ?? m.modalidad}
                </td>
                <td className="p-3">{cantidadFmt(m.cantidad)}</td>
                <td className="p-3">{dinero(m.ingreso)}</td>
                <td className="p-3">{dinero(m.costo)}</td>
                <td className="p-3">{dinero(m.ganancia)}</td>
                <td className="p-3">
                  {m.margenPct
                    ? m.margenPct.toDecimalPlaces(1).toString() + " %"
                    : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-gray-500">
        La ganancia bruta es el ingreso (con descuentos y sin impuestos) menos el
        costo de producción registrado. La ganancia neta solo se muestra cuando
        hay gastos registrados en el período.
      </p>
    </div>
  );
}
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Decimal from "decimal.js";
import { useConfiguracion } from "../context/ConfiguracionContext";
import { useInsumos } from "../hooks/useInsumos";
import { useRecetas } from "../hooks/useRecetas";
import {
  LIMITE_FILAS,
  obtenerCobradoPeriodo,
  obtenerPendientes,
  obtenerResumenCotizaciones,
  obtenerUltimasVentas,
  obtenerVentasPeriodo,
  Pendientes,
  ResumenCotizaciones,
  UltimaVenta,
  VentaDashboard,
} from "../services/estadisticasService";
import { calcularCostosReceta } from "../utils/costos";
import {
  filtrarPorFechas,
  rankingProductos,
  resumirVentas,
} from "../utils/estadisticas";
import { formatoFecha, hoyISO } from "../utils/fechas";
import { cantidadFmt, dinero } from "../utils/formato";
import { margenBrutoPct } from "../utils/margenes";
import { inicioMesISO, inicioSemanaISO } from "../utils/periodos";

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

interface TarjetaProps {
  titulo: string;
  valor: string;
  detalle?: string;
  enlace?: string;
  textoEnlace?: string;
  resaltar?: boolean;
}

function Tarjeta({
  titulo,
  valor,
  detalle,
  enlace,
  textoEnlace,
  resaltar,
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
      {enlace && (
        <Link to={enlace} className="text-xs text-pink-600 mt-2 inline-block">
          {textoEnlace ?? "Ver detalle"}
        </Link>
      )}
    </div>
  );
}

const ETIQ_PAGO: Record<string, string> = {
  pendiente: "Pendiente",
  parcial: "Pago parcial",
  pagado: "Pagado",
};

const COLOR_PAGO: Record<string, string> = {
  pendiente: "bg-red-100 text-red-700",
  parcial: "bg-yellow-100 text-yellow-700",
  pagado: "bg-green-100 text-green-700",
};

export default function Dashboard() {
  const { config } = useConfiguracion();
  const { insumos } = useInsumos();
  const { recetas } = useRecetas();

  const hoy = hoyISO();
  const semana = inicioSemanaISO(hoy);
  const mes = inicioMesISO(hoy);

  const [desde, setDesde] = useState(mes);
  const [hasta, setHasta] = useState(hoy);
  const [aplicado, setAplicado] = useState({ desde: mes, hasta: hoy });
  const [errorFechas, setErrorFechas] = useState<string | null>(null);

  const [ventas, setVentas] = useState<VentaDashboard[]>([]);
  const [cobrado, setCobrado] = useState(new Decimal(0));
  const [cotizaciones, setCotizaciones] = useState<ResumenCotizaciones | null>(
    null
  );
  const [pendientes, setPendientes] = useState<Pendientes | null>(null);
  const [ultimas, setUltimas] = useState<UltimaVenta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setError(null);
      const hoyAhora = hoyISO();
      const inicioSem = inicioSemanaISO(hoyAhora);
      const inicioMes = inicioMesISO(hoyAhora);
      const minDesde = [aplicado.desde, inicioSem, inicioMes].sort()[0];
      const maxHasta = [aplicado.hasta, hoyAhora].sort().reverse()[0];

      const [v, c, q, p, u] = await Promise.all([
        obtenerVentasPeriodo(minDesde, maxHasta),
        obtenerCobradoPeriodo(aplicado.desde, aplicado.hasta),
        obtenerResumenCotizaciones(aplicado.desde, aplicado.hasta),
        obtenerPendientes(),
        obtenerUltimasVentas(5),
      ]);
      setVentas(v);
      setCobrado(c);
      setCotizaciones(q);
      setPendientes(p);
      setUltimas(u);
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
    if (!desde || !hasta) {
      setErrorFechas("Indica las dos fechas.");
      return;
    }
    if (desde > hasta) {
      setErrorFechas("La fecha inicial no puede ser posterior a la final.");
      return;
    }
    setErrorFechas(null);
    setAplicado({ desde, hasta });
  }

  function usarPeriodo(d: string, h: string) {
    setDesde(d);
    setHasta(h);
    setErrorFechas(null);
    setAplicado({ desde: d, hasta: h });
  }

  const ventasPeriodo = filtrarPorFechas(ventas, aplicado.desde, aplicado.hasta);
  const resumen = resumirVentas(ventasPeriodo);
  const resumenHoy = resumirVentas(filtrarPorFechas(ventas, hoy, hoy));
  const resumenSemana = resumirVentas(filtrarPorFechas(ventas, semana, hoy));
  const resumenMes = resumirVentas(filtrarPorFechas(ventas, mes, hoy));
  const ranking = rankingProductos(
    ventasPeriodo.flatMap((v) => v.venta_items),
    5
  );
  const quizasIncompleto = ventas.length >= LIMITE_FILAS;

  const mejoresMargenes = useMemo(() => {
    return recetas
      .filter((r) => r.estado === "activa" && r.precio_venta_unidad)
      .map((r) => {
        const costo = calcularCostosReceta({
          lineas: r.receta_ingredientes.map((ri) => ({
            cantidad: ri.cantidad,
            unidad: ri.unidad,
            costoUnitarioBase: ri.insumos?.costo_unitario ?? 0,
          })),
          manoObra: r.mano_obra,
          electricidad: r.costo_electricidad,
          gas: r.costo_gas,
          agua: r.costo_agua,
          otros: r.otros_indirectos,
          rendimiento: r.rendimiento,
        }).costoPorUnidad;
        const margen =
          costo && r.precio_venta_unidad
            ? margenBrutoPct(r.precio_venta_unidad, costo)
            : null;
        return { receta: r, costo, margen };
      })
      .filter((x) => x.margen !== null && x.costo !== null)
      .sort((a, b) => (b.margen as Decimal).comparedTo(a.margen as Decimal))
      .slice(0, 5);
  }, [recetas]);

  const stockBajo = useMemo(
    () =>
      insumos.filter(
        (i) =>
          i.stock_actual !== null &&
          i.stock_minimo !== null &&
          i.stock_actual <= i.stock_minimo
      ),
    [insumos]
  );

  if (loading) {
    return <h2 className="p-6">Cargando panel...</h2>;
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold">Dashboard</h1>

      {error && (
        <p className="text-red-600">No se pudo cargar el panel: {error}</p>
      )}

      <div className="grid sm:grid-cols-3 gap-4">
        <Tarjeta
          titulo="Ventas de hoy"
          valor={dinero(resumenHoy.totalVentas)}
          detalle={`${resumenHoy.cantidad} venta(s)`}
        />
        <Tarjeta
          titulo="Ventas de la semana"
          valor={dinero(resumenSemana.totalVentas)}
          detalle={`${resumenSemana.cantidad} venta(s) desde el lunes`}
        />
        <Tarjeta
          titulo="Ventas del mes"
          valor={dinero(resumenMes.totalVentas)}
          detalle={`${resumenMes.cantidad} venta(s)`}
          enlace="/ventas"
          textoEnlace="Ver ventas"
        />
      </div>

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
        <button
          type="submit"
          className="bg-pink-600 text-white px-4 py-2 rounded hover:bg-pink-700"
        >
          Aplicar
        </button>
        <button
          type="button"
          onClick={() => usarPeriodo(hoy, hoy)}
          className="border px-3 py-2 rounded"
        >
          Hoy
        </button>
        <button
          type="button"
          onClick={() => usarPeriodo(semana, hoy)}
          className="border px-3 py-2 rounded"
        >
          Esta semana
        </button>
        <button
          type="button"
          onClick={() => usarPeriodo(mes, hoy)}
          className="border px-3 py-2 rounded"
        >
          Este mes
        </button>
        {errorFechas && (
          <p className="text-sm text-red-600 w-full">{errorFechas}</p>
        )}
      </form>

      <p className="text-sm text-gray-600">
        Período: {formatoFecha(aplicado.desde)} al {formatoFecha(aplicado.hasta)}
      </p>

      {quizasIncompleto && (
        <p className="bg-yellow-50 border border-yellow-300 text-yellow-800 rounded p-3 text-sm">
          Hay {LIMITE_FILAS} o más ventas en el rango consultado: los totales
          pueden estar incompletos. Acorta el período.
        </p>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Tarjeta
          titulo="Ingresos de ventas"
          valor={dinero(resumen.ingresoNeto)}
          detalle={`${resumen.cantidad} venta(s), con descuentos y sin impuestos`}
          enlace="/ventas"
        />
        <Tarjeta
          titulo="Costos de producción"
          valor={dinero(resumen.costos)}
          detalle="Ingredientes, mano de obra, indirectos y adicionales"
        />
        <Tarjeta
          titulo="Ganancia bruta estimada"
          valor={dinero(resumen.ganancia)}
          detalle={
            resumen.margenPct
              ? `Margen ${resumen.margenPct.toDecimalPlaces(1).toString()} %. Aún sin gastos.`
              : "Aún sin gastos"
          }
          resaltar
        />
        <Tarjeta
          titulo="Dinero cobrado"
          valor={dinero(cobrado)}
          detalle="Pagos registrados en estas fechas"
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
          titulo="Pedidos (ventas)"
          valor={String(resumen.cantidad)}
          detalle="Ventas realizadas en el período"
        />
        <Tarjeta
          titulo="Cotizaciones emitidas"
          valor={String(cotizaciones ? cotizaciones.emitidas : 0)}
          detalle={
            cotizaciones
              ? `${cotizaciones.aceptadas} aceptada(s) por ${dinero(
                  cotizaciones.totalAceptado
                )}. No cuentan como venta hasta convertirlas.`
              : undefined
          }
          enlace="/cotizaciones"
        />
      </div>

      <p className="text-xs text-gray-500">
        Los ingresos no son ganancia: la ganancia bruta es el ingreso menos el
        costo de producción, y la ganancia neta se podrá calcular cuando se
        registren los gastos.
      </p>

      {pendientes && (
        <div className="grid sm:grid-cols-2 gap-4">
          <Tarjeta
            titulo="Saldo por cobrar (todas las ventas)"
            valor={dinero(pendientes.saldoPorCobrar)}
            detalle={`${pendientes.ventasConSaldo} venta(s) con saldo pendiente`}
            enlace="/ventas"
          />
          <Tarjeta
            titulo="Pedidos pendientes de entrega"
            valor={String(pendientes.pedidosPendientes)}
            enlace="/ventas"
          />
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-bold mb-2">Productos más vendidos</h2>
          {ranking.length === 0 ? (
            <p className="text-sm text-gray-500">
              No hay ventas en el período.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-gray-600 text-left">
                <tr>
                  <th className="py-1">Producto</th>
                  <th className="py-1">Cant.</th>
                  <th className="py-1">Ingreso</th>
                  <th className="py-1">Ganancia</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((p) => (
                  <tr key={p.descripcion} className="border-t">
                    <td className="py-1">{p.descripcion}</td>
                    <td className="py-1">{cantidadFmt(p.cantidad)}</td>
                    <td className="py-1">{dinero(p.ingreso)}</td>
                    <td className="py-1">{dinero(p.ganancia)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-bold mb-2">
            Recetas con mayor margen de ganancia
          </h2>
          {mejoresMargenes.length === 0 ? (
            <p className="text-sm text-gray-500">
              Aún no hay recetas activas con precio de venta.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-gray-600 text-left">
                <tr>
                  <th className="py-1">Receta</th>
                  <th className="py-1">Costo</th>
                  <th className="py-1">Precio</th>
                  <th className="py-1">Margen</th>
                </tr>
              </thead>
              <tbody>
                {mejoresMargenes.map((x) => (
                  <tr key={x.receta.id} className="border-t">
                    <td className="py-1">{x.receta.nombre}</td>
                    <td className="py-1">{x.costo ? dinero(x.costo) : "-"}</td>
                    <td className="py-1">
                      {dinero(x.receta.precio_venta_unidad as number)}
                    </td>
                    <td className="py-1">
                      {x.margen
                        ? x.margen.toDecimalPlaces(1).toString() + " %"
                        : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Link to="/precios" className="text-xs text-pink-600 mt-2 inline-block">
            Ver precios de venta
          </Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-bold mb-2">Últimas ventas</h2>
          {ultimas.length === 0 ? (
            <p className="text-sm text-gray-500">Aún no hay ventas.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-gray-600 text-left">
                <tr>
                  <th className="py-1">Número</th>
                  <th className="py-1">Cliente</th>
                  <th className="py-1">Total</th>
                  <th className="py-1">Pago</th>
                </tr>
              </thead>
              <tbody>
                {ultimas.map((u) => (
                  <tr key={u.id} className="border-t">
                    <td className="py-1 whitespace-nowrap">
                      {u.numero}
                      <div className="text-xs text-gray-500">
                        {formatoFecha(u.fecha_venta)}
                      </div>
                    </td>
                    <td className="py-1">{u.cliente_nombre}</td>
                    <td className="py-1 whitespace-nowrap">{dinero(u.total)}</td>
                    <td className="py-1">
                      <span
                        className={
                          "text-xs rounded px-2 py-0.5 " +
                          (COLOR_PAGO[u.estado_pago] ?? "")
                        }
                      >
                        {ETIQ_PAGO[u.estado_pago] ?? u.estado_pago}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-bold mb-2">Alertas de stock</h2>
          {!config?.control_inventario ? (
            <p className="text-sm text-gray-500">
              El control de inventario está desactivado. Puedes activarlo en
              Configuración.
            </p>
          ) : stockBajo.length === 0 ? (
            <p className="text-sm text-gray-500">
              No hay insumos por debajo de su stock mínimo.
            </p>
          ) : (
            <ul className="text-sm space-y-1">
              {stockBajo.map((i) => (
                <li key={i.id} className="flex justify-between">
                  <span>{i.nombre}</span>
                  <span className="text-red-600">
                    {i.stock_actual} / mínimo {i.stock_minimo} {i.unidad_base}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
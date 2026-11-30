import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import BotonWhatsApp from "../components/BotonWhatsApp";
import { mensajes } from "../utils/whatsapp";
import { Link } from "react-router-dom";
import Decimal from "decimal.js";
import {
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Package,
  ShoppingBag,
  TriangleAlert,
} from "lucide-react";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  Spinner,
  StatCard,
} from "../components/ui";
import { useConfiguracion } from "../context/ConfiguracionContext";
import { useInsumos } from "../hooks/useInsumos";
import { useRecetas } from "../hooks/useRecetas";
import {
  LIMITE_FILAS,
  obtenerCobradoPeriodo,
  EntregaProxima,
  obtenerPendientes,
  obtenerProximasEntregas,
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
import { formatoFecha, hoyISO, sumarDias } from "../utils/fechas";
import { cantidadFmt, dinero } from "../utils/formato";
import { margenBrutoPct } from "../utils/margenes";
import { inicioMesISO, inicioSemanaISO } from "../utils/periodos";
import { estadoStock } from "../utils/inventario";

const ETIQ_PEDIDO: Record<string, string> = {
  pendiente: "Pendiente",
  en_preparacion: "En preparación",
};

function cuandoEntrega(
  fecha: string,
  hoy: string
): { texto: string; tono: "peligro" | "aviso" | "info" | "neutro" } {
  if (fecha < hoy) {
    return { texto: "Atrasado", tono: "peligro" };
  }
  if (fecha === hoy) {
    return { texto: "Hoy", tono: "aviso" };
  }
  if (fecha === sumarDias(hoy, 1)) {
    return { texto: "Mañana", tono: "info" };
  }
  const [y, m, d] = fecha.split("-").map(Number);
  return {
    texto: new Date(y, m - 1, d).toLocaleDateString("es-PE", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }),
    tono: "neutro",
  };
}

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
        "rounded-xl border shadow-card p-4 " +
        (resaltar ? "bg-brand-50 border-brand-200" : "bg-white border-slate-200")
      }
    >
      <p className="text-sm text-slate-500">{titulo}</p>
      <p className="text-2xl font-semibold text-slate-900 tabular-nums">
        {valor}
      </p>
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
  const [entregas, setEntregas] = useState<EntregaProxima[]>([]);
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

      const [v, c, q, p, u, en] = await Promise.all([
        obtenerVentasPeriodo(minDesde, maxHasta),
        obtenerCobradoPeriodo(aplicado.desde, aplicado.hasta),
        obtenerResumenCotizaciones(aplicado.desde, aplicado.hasta),
        obtenerPendientes(),
        obtenerUltimasVentas(5),
        obtenerProximasEntregas(sumarDias(hoyAhora, 7)),
      ]);
      setVentas(v);
      setCobrado(c);
      setCotizaciones(q);
      setPendientes(p);
      setUltimas(u);
      setEntregas(en);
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
      insumos.filter((i) => {
        const e = estadoStock(i);
        return e === "bajo" || e === "agotado";
      }),
    [insumos]
  );

  if (loading) {
    return <Spinner texto="Cargando panel..." />;
  }

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <PageHeader
        titulo={`Hola${config?.nombre_comercial ? ", " + config.nombre_comercial : ""}`}
        descripcion={new Date().toLocaleDateString("es-PE", {
          weekday: "long",
          day: "numeric",
          month: "long",
        })}
      />

      {error && (
        <p className="text-red-600">No se pudo cargar el panel: {error}</p>
      )}

      <div className="grid sm:grid-cols-3 gap-4">
        <StatCard
          titulo="Ventas de hoy"
          valor={dinero(resumenHoy.totalVentas)}
          detalle={`${resumenHoy.cantidad} venta(s)`}
          icono={ShoppingBag}
          tono="marca"
        />
        <StatCard
          titulo="Ventas de la semana"
          valor={dinero(resumenSemana.totalVentas)}
          detalle={`${resumenSemana.cantidad} venta(s) desde el lunes`}
          icono={CalendarDays}
          tono="info"
        />
        <StatCard
          titulo="Ventas del mes"
          valor={dinero(resumenMes.totalVentas)}
          detalle={`${resumenMes.cantidad} venta(s)`}
          icono={CalendarRange}
          tono="exito"
          enlace="/ventas"
          textoEnlace="Ver ventas"
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card
          className="lg:col-span-2"
          titulo={
            <span className="flex items-center gap-2">
              <CalendarClock size={18} className="text-brand-600" />
              Próximas entregas
            </span>
          }
          accion={
            <Link
              to="/ventas"
              className="text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              Ver pedidos →
            </Link>
          }
        >
          {entregas.length === 0 ? (
            <EmptyState
              icono={CalendarClock}
              titulo="Sin entregas en los próximos 7 días"
              texto="Los pedidos con fecha de entrega aparecerán aquí."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {entregas.map((e) => {
                const c = cuandoEntrega(e.fecha_entrega, hoy);
                return (
                  <li
                    key={e.id}
                    className="py-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">
                        {e.cliente_nombre}
                        <span className="ml-2 text-xs font-normal text-slate-400">
                          {e.numero}
                        </span>
                      </p>
                      <p className="text-sm text-slate-500 truncate">
                        {e.venta_items
                          .map(
                            (i) => `${cantidadFmt(i.cantidad)} × ${i.descripcion}`
                          )
                          .join(", ") || "Sin productos"}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <span className="flex items-center gap-1">
                        <BotonWhatsApp
                          telefono={e.cliente_telefono}
                          mensaje={(negocio) =>
                            e.saldo > 0
                              ? mensajes.saldoPendiente({
                                  cliente: e.cliente_nombre,
                                  negocio,
                                  numero: e.numero,
                                  saldo: e.saldo,
                                  entrega: e.fecha_entrega,
                                })
                              : mensajes.entrega({
                                  cliente: e.cliente_nombre,
                                  negocio,
                                  numero: e.numero,
                                  entrega: e.fecha_entrega,
                                })
                          }
                        />
                        <Badge tono={c.tono}>{c.texto}</Badge>
                      </span>
                      <span className="text-xs text-slate-500">
                        {ETIQ_PEDIDO[e.estado_pedido] ?? e.estado_pedido}
                        {e.saldo > 0 && ` · debe ${dinero(e.saldo)}`}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          titulo={
            <span className="flex items-center gap-2">
              <TriangleAlert size={18} className="text-amber-500" />
              Alertas de stock
            </span>
          }
          accion={
            <Link
              to="/inventario"
              className="text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              Inventario →
            </Link>
          }
        >
          {!config?.control_inventario ? (
            <p className="text-sm text-slate-500">
              El control de inventario está desactivado. Puedes activarlo en
              Configuración.
            </p>
          ) : stockBajo.length === 0 ? (
            <EmptyState
              icono={Package}
              titulo="Todo en orden"
              texto="Ningún insumo está por debajo de su stock mínimo."
            />
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {stockBajo.map((i) => (
                <li key={i.id} className="py-2 flex justify-between gap-3">
                  <span>{i.nombre}</span>
                  <Badge
                    tono={estadoStock(i) === "agotado" ? "peligro" : "aviso"}
                  >
                    {estadoStock(i) === "agotado"
                      ? "Agotado"
                      : `${cantidadFmt(i.stock_actual ?? 0)} / ${cantidadFmt(
                          i.stock_minimo ?? 0
                        )} ${i.unidad_base}`}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <form
        onSubmit={aplicar}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-card flex flex-wrap gap-3 items-end"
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
        <div className="bg-white rounded-xl border border-slate-200 shadow-card p-4">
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

        <div className="bg-white rounded-xl border border-slate-200 shadow-card p-4">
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

      <div className="grid gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-card p-4">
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
      </div>
    </div>
  );
}
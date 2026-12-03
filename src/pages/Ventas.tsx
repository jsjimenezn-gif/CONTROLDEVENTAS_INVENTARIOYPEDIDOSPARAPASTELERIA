import { FormEvent, Fragment, useState } from "react";
import BotonWhatsApp from "../components/BotonWhatsApp";
import { mensajes } from "../utils/whatsapp";
import Decimal from "decimal.js";
import { useConfiguracion } from "../context/ConfiguracionContext";
import { useClientes } from "../hooks/useClientes";
import { useVentas } from "../hooks/useVentas";
import {
  actualizarPedido,
  anularPago,
  anularVenta,
  obtenerAuditoriaVenta,
  registrarPago,
} from "../services/ventaService";
import {
  ConceptoPago,
  EstadoPago,
  EstadoPedido,
  FiltrosVentas,
  Modalidad,
  Pago,
  RegistroAuditoria,
  Venta,
} from "../types/venta";
import { formatoFecha, hoyISO } from "../utils/fechas";
import { aNumero, dinero } from "../utils/formato";
import {
  estadoPagoDe,
  gananciaBrutaVenta,
  margenBrutoVenta,
} from "../utils/ventas";
import { AvisoFlotante } from "../components/ui";

const TAMANO = 15;

const FILTROS_VACIOS: FiltrosVentas = {
  texto: "",
  desde: "",
  hasta: "",
  clienteId: "",
  producto: "",
  modalidad: "",
  estadoPago: "",
  estadoVenta: "",
};

const ETIQ_PAGO: Record<EstadoPago, string> = {
  pendiente: "Pendiente",
  parcial: "Pago parcial",
  pagado: "Pagado",
};

const COLOR_PAGO: Record<EstadoPago, string> = {
  pendiente: "bg-red-100 text-red-700",
  parcial: "bg-yellow-100 text-yellow-700",
  pagado: "bg-green-100 text-green-700",
};

const ETIQ_PEDIDO: Record<EstadoPedido, string> = {
  pendiente: "Pendiente",
  en_preparacion: "En preparación",
  entregado: "Entregado",
};

const ETIQ_MODALIDAD: Record<Modalidad, string> = {
  unidad: "Por unidad",
  mayorista: "Mayorista",
  personalizado: "Personalizado",
};

const claseCampo = "border p-2 rounded w-full";

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

function texto(v: unknown): string {
  return v === null || v === undefined ? "-" : String(v);
}

function describirRegistro(r: RegistroAuditoria): string {
  const d = r.detalle ?? {};
  if (r.tabla === "ventas" && r.accion === "creacion") {
    return `Venta creada desde la cotización ${texto(d.cotizacion)} (total ${dinero(
      Number(d.total)
    )}).`;
  }
  if (r.tabla === "ventas") {
    const etiquetas: Record<string, string> = {
      estado_venta: "Estado de la venta",
      estado_pedido: "Estado del pedido",
      fecha_entrega: "Fecha de entrega",
      observaciones: "Observaciones",
    };
    return Object.entries(d)
      .map(([campo, valor]) => {
        const c = valor as { antes?: unknown; despues?: unknown; motivo?: unknown };
        const motivo = c.motivo ? ` (motivo: ${texto(c.motivo)})` : "";
        return `${etiquetas[campo] ?? campo}: ${texto(c.antes)} → ${texto(
          c.despues
        )}${motivo}`;
      })
      .join("; ");
  }
  if (r.accion === "registro") {
    return `Pago registrado: ${dinero(Number(d.monto))} con ${texto(d.metodo)}.`;
  }
  if (r.accion === "anulacion") {
    return `Pago anulado: ${dinero(Number(d.monto))}. Motivo: ${texto(d.motivo)}.`;
  }
  return `${r.accion} (${r.tabla})`;
}

interface DetalleProps {
  venta: Venta;
  metodos: string[];
  onCambio: (mensaje: string) => Promise<void>;
}

function DetalleVenta({ venta, metodos, onCambio }: DetalleProps) {
  const activa = venta.estado_venta === "activa";

  const [monto, setMonto] = useState("");
  const [metodo, setMetodo] = useState(metodos[0] ?? "");
  const [referencia, setReferencia] = useState("");
  const [fechaPago, setFechaPago] = useState(hoyISO());
  const [concepto, setConcepto] = useState<ConceptoPago>("abono");
  const [pagando, setPagando] = useState(false);

  const [estadoPedido, setEstadoPedido] = useState<EstadoPedido>(
    venta.estado_pedido
  );
  const [fechaEntrega, setFechaEntrega] = useState(venta.fecha_entrega ?? "");
  const [observaciones, setObservaciones] = useState(venta.observaciones ?? "");
  const [guardandoPedido, setGuardandoPedido] = useState(false);

  const [historial, setHistorial] = useState<RegistroAuditoria[] | null>(null);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const montoN = aNumero(monto);
  const estadoFuturo =
    montoN !== null && montoN > 0
      ? estadoPagoDe(venta.total, venta.total_pagado + montoN)
      : null;

  const ganancia = gananciaBrutaVenta(venta);
  const margen = margenBrutoVenta(venta);

  async function pagar(e: FormEvent) {
    e.preventDefault();
    setErrorLocal(null);

    if (montoN === null || montoN <= 0) {
      setErrorLocal("El monto del pago debe ser mayor a 0.");
      return;
    }
    if (new Decimal(montoN).decimalPlaces() > 2) {
      setErrorLocal("El monto no puede tener más de 2 decimales.");
      return;
    }
    if (new Decimal(montoN).gt(venta.saldo)) {
      setErrorLocal(
        `El pago supera el saldo pendiente (${dinero(venta.saldo)}).`
      );
      return;
    }
    if (!metodo) {
      setErrorLocal("Elige el método de pago.");
      return;
    }

    try {
      setPagando(true);
      await registrarPago(venta.id, {
        monto: montoN,
        metodo,
        referencia: referencia.trim() || null,
        fecha: fechaPago,
        concepto,
      });
      setMonto("");
      setReferencia("");
      setHistorial(null);
      await onCambio("Pago registrado.");
    } catch (err) {
      setErrorLocal("No se pudo registrar el pago: " + mensajeDeError(err));
    } finally {
      setPagando(false);
    }
  }

  async function anularUnPago(p: Pago) {
    const motivo = window.prompt(
      `Motivo para anular el pago de ${dinero(p.monto)} (${p.metodo}):`
    );
    if (motivo === null) {
      return;
    }
    if (!motivo.trim()) {
      setErrorLocal("Escribe el motivo de la anulación.");
      return;
    }
    try {
      setErrorLocal(null);
      await anularPago(p.id, motivo.trim());
      setHistorial(null);
      await onCambio("Pago anulado.");
    } catch (err) {
      setErrorLocal("No se pudo anular el pago: " + mensajeDeError(err));
    }
  }

  async function anularLaVenta() {
    const motivo = window.prompt(
      `Motivo para anular la venta ${venta.numero} (no se puede deshacer):`
    );
    if (motivo === null) {
      return;
    }
    if (!motivo.trim()) {
      setErrorLocal("Escribe el motivo de la anulación.");
      return;
    }
    try {
      setErrorLocal(null);
      await anularVenta(venta.id, motivo.trim());
      setHistorial(null);
      await onCambio(`Venta ${venta.numero} anulada.`);
    } catch (err) {
      setErrorLocal("No se pudo anular la venta: " + mensajeDeError(err));
    }
  }

  async function guardarPedido() {
    try {
      setErrorLocal(null);
      setGuardandoPedido(true);
      await actualizarPedido(venta.id, {
        estado_pedido: estadoPedido,
        fecha_entrega: fechaEntrega || null,
        observaciones: observaciones.trim() || null,
      });
      setHistorial(null);
      await onCambio("Pedido actualizado.");
    } catch (err) {
      setErrorLocal("No se pudo actualizar el pedido: " + mensajeDeError(err));
    } finally {
      setGuardandoPedido(false);
    }
  }

  async function verHistorial() {
    try {
      setCargandoHistorial(true);
      setHistorial(await obtenerAuditoriaVenta(venta));
    } catch (err) {
      setErrorLocal("No se pudo cargar el historial: " + mensajeDeError(err));
    } finally {
      setCargandoHistorial(false);
    }
  }

  return (
    <div className="space-y-6">
      {!activa && (
        <p className="bg-red-50 border border-red-200 text-red-700 rounded p-3 text-sm">
          Venta anulada. Motivo: {venta.anulada_motivo ?? "-"}
        </p>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <table className="w-full text-sm">
            <thead className="text-gray-600 text-left">
              <tr>
                <th className="py-1">Producto</th>
                <th className="py-1">Modalidad</th>
                <th className="py-1">Cant.</th>
                <th className="py-1">Precio</th>
                <th className="py-1">Total</th>
              </tr>
            </thead>
            <tbody>
              {[...venta.venta_items]
                .sort((a, b) => a.orden - b.orden)
                .map((i) => (
                  <tr key={i.id} className="border-t">
                    <td className="py-1">{i.descripcion}</td>
                    <td className="py-1">
                      {ETIQ_MODALIDAD[i.modalidad]}
                      {i.origen_precio &&
                        i.modalidad === "mayorista" &&
                        ` (${i.origen_precio})`}
                    </td>
                    <td className="py-1">{i.cantidad}</td>
                    <td className="py-1">{dinero(i.precio_unitario)}</td>
                    <td className="py-1">{dinero(i.total_linea)}</td>
                  </tr>
                ))}
              {[...venta.venta_adicionales]
                .sort((a, b) => a.orden - b.orden)
                .map((a) => (
                  <tr key={a.id} className="border-t">
                    <td className="py-1">
                      {a.nombre}{" "}
                      <span className="text-gray-500">(adicional)</span>
                    </td>
                    <td className="py-1">-</td>
                    <td className="py-1">{a.cantidad}</td>
                    <td className="py-1">{dinero(a.precio_unitario)}</td>
                    <td className="py-1">{dinero(a.total_linea)}</td>
                  </tr>
                ))}
            </tbody>
          </table>

          <div className="space-y-1 text-sm">
            <p className="flex justify-between">
              <span>Subtotal</span>
              <strong>{dinero(venta.subtotal)}</strong>
            </p>
            <p className="flex justify-between">
              <span>Descuento</span>
              <strong>- {dinero(venta.descuento_monto)}</strong>
            </p>
            <p className="flex justify-between">
              <span>Entrega</span>
              <strong>{dinero(venta.costo_entrega)}</strong>
            </p>
            {venta.impuesto_monto > 0 && (
              <p className="flex justify-between">
                <span>{venta.impuesto_nombre ?? "Impuesto"}</span>
                <strong>{dinero(venta.impuesto_monto)}</strong>
              </p>
            )}
            <p className="flex justify-between border-t pt-1 text-base">
              <span>Total de la venta</span>
              <strong>{dinero(venta.total)}</strong>
            </p>
            <p className="flex justify-between">
              <span>Cobrado</span>
              <strong>{dinero(venta.total_pagado)}</strong>
            </p>
            <p className="flex justify-between">
              <span>Saldo pendiente</span>
              <strong>{dinero(venta.saldo)}</strong>
            </p>
            <p className="flex justify-between border-t pt-1 text-gray-600">
              <span>Costo de producción (interno)</span>
              <span>{dinero(venta.costo_total)}</span>
            </p>
            <p className="flex justify-between text-gray-600">
              <span>Ganancia bruta estimada (interno)</span>
              <span>
                {dinero(ganancia)}
                {margen ? ` (${margen.toDecimalPlaces(1).toString()} %)` : ""}
              </span>
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="font-bold mb-2">Pagos</h3>
            {venta.pagos.length === 0 ? (
              <p className="text-sm text-gray-500">Aún no hay pagos.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-gray-600 text-left">
                  <tr>
                    <th className="py-1">Fecha</th>
                    <th className="py-1">Método</th>
                    <th className="py-1">Concepto</th>
                    <th className="py-1">Monto</th>
                    <th className="py-1"></th>
                  </tr>
                </thead>
                <tbody>
                  {[...venta.pagos]
                    .sort((a, b) => a.creado_en.localeCompare(b.creado_en))
                    .map((p) => (
                      <tr
                        key={p.id}
                        className={
                          "border-t " + (p.anulado ? "text-gray-400" : "")
                        }
                      >
                        <td className="py-1">{formatoFecha(p.fecha)}</td>
                        <td className="py-1">
                          {p.metodo}
                          {p.referencia ? ` (${p.referencia})` : ""}
                        </td>
                        <td className="py-1">{p.concepto}</td>
                        <td
                          className={
                            "py-1 " + (p.anulado ? "line-through" : "")
                          }
                        >
                          {dinero(p.monto)}
                        </td>
                        <td className="py-1 whitespace-nowrap">
                          {p.anulado ? (
                            <span title={p.anulado_motivo ?? ""}>Anulado</span>
                          ) : (
                            activa && (
                              <button
                                onClick={() => anularUnPago(p)}
                                className="text-red-600"
                              >
                                Anular
                              </button>
                            )
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>

          {activa && venta.saldo > 0 && (
            <form
              onSubmit={pagar}
              className="border rounded p-4 bg-white space-y-3"
            >
              <h3 className="font-bold">Registrar pago</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Monto (S/)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className={claseCampo}
                    value={monto}
                    onChange={(e) => setMonto(e.target.value)}
                    placeholder={`Saldo: ${venta.saldo}`}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Método
                  </label>
                  <select
                    className={claseCampo}
                    value={metodo}
                    onChange={(e) => setMetodo(e.target.value)}
                  >
                    {metodos.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Concepto
                  </label>
                  <select
                    className={claseCampo}
                    value={concepto}
                    onChange={(e) => setConcepto(e.target.value as ConceptoPago)}
                  >
                    <option value="anticipo">Anticipo</option>
                    <option value="abono">Abono</option>
                    <option value="saldo">Saldo final</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Fecha del pago
                  </label>
                  <input
                    type="date"
                    className={claseCampo}
                    value={fechaPago}
                    onChange={(e) => setFechaPago(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium mb-1">
                    Referencia (opcional)
                  </label>
                  <input
                    className={claseCampo}
                    value={referencia}
                    onChange={(e) => setReferencia(e.target.value)}
                    placeholder="N.º de operación"
                  />
                </div>
              </div>
              {estadoFuturo && (
                <p className="text-xs text-gray-500">
                  Con este pago, el estado quedará: {ETIQ_PAGO[estadoFuturo]}.
                </p>
              )}
              <button
                type="submit"
                disabled={pagando}
                className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
              >
                {pagando ? "Registrando..." : "Registrar pago"}
              </button>
            </form>
          )}

          {activa && (
            <div className="border rounded p-4 bg-white space-y-3">
              <h3 className="font-bold">Pedido</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Estado del pedido
                  </label>
                  <select
                    className={claseCampo}
                    value={estadoPedido}
                    onChange={(e) =>
                      setEstadoPedido(e.target.value as EstadoPedido)
                    }
                  >
                    {(Object.keys(ETIQ_PEDIDO) as EstadoPedido[]).map((e) => (
                      <option key={e} value={e}>
                        {ETIQ_PEDIDO[e]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Fecha de entrega
                  </label>
                  <input
                    type="date"
                    className={claseCampo}
                    value={fechaEntrega}
                    onChange={(e) => setFechaEntrega(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium mb-1">
                    Observaciones
                  </label>
                  <textarea
                    rows={2}
                    className={claseCampo}
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={guardarPedido}
                disabled={guardandoPedido}
                className="border border-pink-600 text-pink-600 px-4 py-2 rounded disabled:opacity-50"
              >
                {guardandoPedido ? "Guardando..." : "Guardar cambios del pedido"}
              </button>
            </div>
          )}
        </div>
      </div>

      {errorLocal && <p className="text-sm text-red-600">{errorLocal}</p>}

      <div className="flex flex-wrap gap-4 items-center">
        <button
          type="button"
          onClick={verHistorial}
          disabled={cargandoHistorial}
          className="text-pink-600"
        >
          {cargandoHistorial ? "Cargando..." : "Ver historial de cambios"}
        </button>
        {activa && (
          <button
            type="button"
            onClick={anularLaVenta}
            className="text-red-600"
          >
            Anular venta
          </button>
        )}
      </div>

      {historial && (
        <div className="border rounded p-4 bg-white">
          <h3 className="font-bold mb-2">Historial de cambios</h3>
          {historial.length === 0 ? (
            <p className="text-sm text-gray-500">Sin registros.</p>
          ) : (
            <ul className="text-sm space-y-1">
              {historial.map((r) => (
                <li key={r.id}>
                  <span className="text-gray-500">
                    {new Date(r.creado_en).toLocaleString("es-PE")}
                  </span>{" "}
                  - {describirRegistro(r)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function Ventas() {
  const { clientes } = useClientes();
  const { config } = useConfiguracion();

  const [formFiltros, setFormFiltros] = useState<FiltrosVentas>(FILTROS_VACIOS);
  const [filtros, setFiltros] = useState<FiltrosVentas>(FILTROS_VACIOS);
  const [pagina, setPagina] = useState(1);
  const { ventas, total, loading, actualizando, error, recargar } = useVentas(
    filtros,
    pagina,
    TAMANO
  );
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const totalPaginas = Math.max(1, Math.ceil(total / TAMANO));
  const metodos = config ? config.metodos_pago : [];

  function aplicar(e: FormEvent) {
    e.preventDefault();
    setFiltros({ ...formFiltros });
    setPagina(1);
    setDetalleId(null);
  }

  function limpiar() {
    setFormFiltros(FILTROS_VACIOS);
    setFiltros(FILTROS_VACIOS);
    setPagina(1);
    setDetalleId(null);
  }

  async function alCambiar(texto: string) {
    await recargar();
    setMensaje(texto);
  }

  if (loading) {
    return <h2 className="p-6">Cargando ventas...</h2>;
  }

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6">Ventas</h1>

      {error && (
        <p className="mb-4 text-red-600">
          No se pudieron cargar las ventas: {error}
        </p>
      )}
      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} />

      <form
        onSubmit={aplicar}
        className="bg-white p-4 rounded-lg shadow mb-6 space-y-3"
      >
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            className={claseCampo}
            placeholder="Número, cliente o teléfono"
            value={formFiltros.texto}
            onChange={(e) =>
              setFormFiltros({ ...formFiltros, texto: e.target.value })
            }
          />
          <input
            className={claseCampo}
            placeholder="Producto (ej: torta)"
            value={formFiltros.producto}
            onChange={(e) =>
              setFormFiltros({ ...formFiltros, producto: e.target.value })
            }
          />
          <select
            className={claseCampo}
            value={formFiltros.clienteId}
            onChange={(e) =>
              setFormFiltros({ ...formFiltros, clienteId: e.target.value })
            }
          >
            <option value="">Todos los clientes</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          <select
            className={claseCampo}
            value={formFiltros.modalidad}
            onChange={(e) =>
              setFormFiltros({
                ...formFiltros,
                modalidad: e.target.value as FiltrosVentas["modalidad"],
              })
            }
          >
            <option value="">Todas las modalidades</option>
            {(Object.keys(ETIQ_MODALIDAD) as Modalidad[]).map((m) => (
              <option key={m} value={m}>
                {ETIQ_MODALIDAD[m]}
              </option>
            ))}
          </select>
          <div>
            <label className="block text-xs text-gray-500">Desde</label>
            <input
              type="date"
              className={claseCampo}
              value={formFiltros.desde}
              onChange={(e) =>
                setFormFiltros({ ...formFiltros, desde: e.target.value })
              }
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Hasta</label>
            <input
              type="date"
              className={claseCampo}
              value={formFiltros.hasta}
              onChange={(e) =>
                setFormFiltros({ ...formFiltros, hasta: e.target.value })
              }
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Estado de pago</label>
            <select
              className={claseCampo}
              value={formFiltros.estadoPago}
              onChange={(e) =>
                setFormFiltros({
                  ...formFiltros,
                  estadoPago: e.target.value as FiltrosVentas["estadoPago"],
                })
              }
            >
              <option value="">Todos</option>
              {(Object.keys(ETIQ_PAGO) as EstadoPago[]).map((p) => (
                <option key={p} value={p}>
                  {ETIQ_PAGO[p]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500">Venta</label>
            <select
              className={claseCampo}
              value={formFiltros.estadoVenta}
              onChange={(e) =>
                setFormFiltros({
                  ...formFiltros,
                  estadoVenta: e.target.value as FiltrosVentas["estadoVenta"],
                })
              }
            >
              <option value="">Activas y anuladas</option>
              <option value="activa">Solo activas</option>
              <option value="anulada">Solo anuladas</option>
            </select>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            type="submit"
            className="bg-pink-600 text-white px-4 py-2 rounded hover:bg-pink-700"
          >
            Buscar
          </button>
          <button
            type="button"
            onClick={limpiar}
            className="border px-4 py-2 rounded"
          >
            Limpiar filtros
          </button>
        </div>
      </form>

      <p className="text-sm text-gray-600 mb-2">
        {total} venta(s) encontrada(s)
        {actualizando ? " - actualizando..." : ""}
      </p>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Número</th>
              <th className="p-3">Fecha</th>
              <th className="p-3">Cliente</th>
              <th className="p-3">Total</th>
              <th className="p-3">Cobrado</th>
              <th className="p-3">Saldo</th>
              <th className="p-3">Pago</th>
              <th className="p-3">Pedido</th>
              <th className="p-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {ventas.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={9}>
                  No hay ventas para mostrar. Para crear una, acepta una
                  cotización y conviértela en venta.
                </td>
              </tr>
            )}
            {ventas.map((v) => {
              const abierto = detalleId === v.id;
              const anulada = v.estado_venta === "anulada";
              return (
                <Fragment key={v.id}>
                  <tr className={"border-t " + (anulada ? "text-gray-400" : "")}>
                    <td className="p-3 whitespace-nowrap font-medium">
                      {v.numero}
                      {anulada && (
                        <span className="ml-2 text-xs bg-gray-200 text-gray-600 rounded px-2 py-0.5">
                          Anulada
                        </span>
                      )}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {formatoFecha(v.fecha_venta)}
                    </td>
                    <td className="p-3">
                      <div>{v.cliente_nombre}</div>
                      <div className="text-gray-500 flex items-center gap-1">
                        {v.cliente_telefono}
                        {!anulada && (
                          <BotonWhatsApp
                            telefono={v.cliente_telefono}
                            mensaje={(negocio) =>
                              v.saldo > 0
                                ? mensajes.saldoPendiente({
                                    cliente: v.cliente_nombre,
                                    negocio,
                                    numero: v.numero,
                                    saldo: v.saldo,
                                    entrega: v.fecha_entrega,
                                  })
                                : mensajes.entrega({
                                    cliente: v.cliente_nombre,
                                    negocio,
                                    numero: v.numero,
                                    entrega: v.fecha_entrega,
                                  })
                            }
                          />
                        )}
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">{dinero(v.total)}</td>
                    <td className="p-3 whitespace-nowrap">
                      {dinero(v.total_pagado)}
                    </td>
                    <td className="p-3 whitespace-nowrap">{dinero(v.saldo)}</td>
                    <td className="p-3">
                      <span
                        className={
                          "text-xs rounded px-2 py-0.5 " +
                          COLOR_PAGO[v.estado_pago]
                        }
                      >
                        {ETIQ_PAGO[v.estado_pago]}
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {ETIQ_PEDIDO[v.estado_pedido]}
                      {v.fecha_entrega && (
                        <div className="text-gray-500 text-xs">
                          Entrega: {formatoFecha(v.fecha_entrega)}
                        </div>
                      )}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <button
                        onClick={() => setDetalleId(abierto ? null : v.id)}
                        className="text-pink-600"
                      >
                        {abierto ? "Ocultar" : "Ver detalle"}
                      </button>
                    </td>
                  </tr>
                  {abierto && (
                    <tr className="border-t bg-gray-50">
                      <td colSpan={9} className="p-4">
                        <DetalleVenta
                          venta={v}
                          metodos={metodos}
                          onCambio={alCambiar}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between mt-4">
        <button
          onClick={() => {
            setPagina((p) => Math.max(1, p - 1));
            setDetalleId(null);
          }}
          disabled={pagina <= 1}
          className="border px-4 py-2 rounded disabled:opacity-50"
        >
          Anterior
        </button>
        <span className="text-sm text-gray-600">
          Página {pagina} de {totalPaginas}
        </span>
        <button
          onClick={() => {
            setPagina((p) => Math.min(totalPaginas, p + 1));
            setDetalleId(null);
          }}
          disabled={pagina >= totalPaginas}
          className="border px-4 py-2 rounded disabled:opacity-50"
        >
          Siguiente
        </button>
      </div>
    </div>
  );
}
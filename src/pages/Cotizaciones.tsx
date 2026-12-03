import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import BotonWhatsApp from "../components/BotonWhatsApp";
import { mensajes } from "../utils/whatsapp";
import { Link } from "react-router-dom";
import Decimal from "decimal.js";
import ConvertirVentaModal from "../components/ConvertirVentaModal";
import CotizacionForm from "../components/CotizacionForm";
import { useConfiguracion } from "../context/ConfiguracionContext";
import { useCotizaciones } from "../hooks/useCotizaciones";
import {
  cambiarEstadoCotizacion,
  eliminarBorrador,
  guardarCotizacion,
} from "../services/cotizacionService";
import { obtenerVentasPorCotizacion } from "../services/ventaService";
import {
  Cotizacion,
  CotizacionDatos,
  EstadoCotizacion,
} from "../types/cotizacion";
import { formatoFecha, hoyISO, sumarDias } from "../utils/fechas";
import { dinero } from "../utils/formato";
import {
  abrirPdfCotizacion,
  descargarPdfCotizacion,
} from "../utils/pdfCotizacion";
import { AvisoFlotante } from "../components/ui";

const ETIQUETAS: Record<EstadoCotizacion, string> = {
  borrador: "Borrador",
  enviada: "Enviada",
  aceptada: "Aceptada",
  rechazada: "Rechazada",
  vencida: "Vencida",
};

const COLORES: Record<EstadoCotizacion, string> = {
  borrador: "bg-gray-100 text-gray-700",
  enviada: "bg-blue-100 text-blue-700",
  aceptada: "bg-green-100 text-green-700",
  rechazada: "bg-red-100 text-red-700",
  vencida: "bg-yellow-100 text-yellow-700",
};

function soloDigitos(texto: string): string {
  return texto.replace(/\D/g, "");
}

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

export default function Cotizaciones() {
  const { cotizaciones, loading, error, recargar } = useCotizaciones();
  const { config } = useConfiguracion();

  const [mostrarForm, setMostrarForm] = useState(false);
  const [editando, setEditando] = useState<Cotizacion | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("");
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [convirtiendo, setConvirtiendo] = useState<Cotizacion | null>(null);
  const [ventasPorCot, setVentasPorCot] = useState<Record<string, string>>({});

  const cargarVentas = useCallback(async () => {
    try {
      setVentasPorCot(await obtenerVentasPorCotizacion());
    } catch {
      setVentasPorCot({});
    }
  }, []);

  useEffect(() => {
    cargarVentas();
  }, [cargarVentas, cotizaciones]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const qDigitos = soloDigitos(q);
    return cotizaciones.filter((c) => {
      const coincideTexto =
        !q ||
        c.numero.toLowerCase().includes(q) ||
        c.cliente_nombre.toLowerCase().includes(q) ||
        (qDigitos !== "" && soloDigitos(c.cliente_telefono).includes(qDigitos));
      const coincideEstado = !estadoFiltro || c.estado === estadoFiltro;
      return coincideTexto && coincideEstado;
    });
  }, [cotizaciones, busqueda, estadoFiltro]);

  function nueva() {
    setEditando(null);
    setMensaje(null);
    setMostrarForm(true);
  }

  function editar(c: Cotizacion) {
    setEditando(c);
    setMensaje(null);
    setMostrarForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function alGuardar(texto: string) {
    await recargar();
    setMostrarForm(false);
    setEditando(null);
    setMensaje(texto);
  }

  async function cambiarEstado(c: Cotizacion, nuevo: EstadoCotizacion) {
    const avisos: Partial<Record<EstadoCotizacion, string>> = {
      enviada: `¿Marcar ${c.numero} como enviada? Ya no podrás editarla (si necesitas cambios, la duplicas).`,
      aceptada: `¿Marcar ${c.numero} como aceptada por el cliente?`,
      rechazada: `¿Marcar ${c.numero} como rechazada?`,
    };
    if (!window.confirm(avisos[nuevo] ?? "¿Continuar?")) {
      return;
    }
    try {
      await cambiarEstadoCotizacion(c.id, nuevo);
      await recargar();
      setMensaje(`${c.numero} ahora está ${ETIQUETAS[nuevo].toLowerCase()}.`);
    } catch (err) {
      setMensaje("No se pudo cambiar el estado: " + mensajeDeError(err));
    }
  }

  async function duplicar(c: Cotizacion) {
    if (!config) {
      return;
    }
    const hoy = hoyISO();
    const datos: CotizacionDatos = {
      cliente_id: c.cliente_id,
      fecha_emision: hoy,
      fecha_vencimiento: sumarDias(hoy, config.validez_dias),
      tiempo_preparacion: c.tiempo_preparacion,
      instrucciones: c.instrucciones,
      observaciones: c.observaciones,
      condiciones: c.condiciones,
      descuento_tipo: c.descuento_tipo,
      descuento_valor: c.descuento_valor,
      costo_entrega: c.costo_entrega,
      impuesto_nombre: c.impuesto_nombre,
      impuesto_porcentaje: c.impuesto_porcentaje,
      anticipo_porcentaje: c.anticipo_porcentaje,
    };
    try {
      await guardarCotizacion(
        null,
        datos,
        [...c.cotizacion_items]
          .sort((a, b) => a.orden - b.orden)
          .map((i) => ({
            receta_id: i.receta_id,
            descripcion: i.descripcion,
            unidad: i.unidad,
            cantidad: i.cantidad,
            precio_unitario: i.precio_unitario,
            costo_unitario: i.costo_unitario,
            origen_precio: i.origen_precio,
          })),
        [...c.cotizacion_adicionales]
          .sort((a, b) => a.orden - b.orden)
          .map((a) => ({
            adicional_id: a.adicional_id,
            nombre: a.nombre,
            cantidad: a.cantidad,
            costo_unitario: a.costo_unitario,
            precio_unitario: a.precio_unitario,
          }))
      );
      await recargar();
      setMensaje(`Se creó un borrador nuevo a partir de ${c.numero}.`);
    } catch (err) {
      setMensaje("No se pudo duplicar: " + mensajeDeError(err));
    }
  }

  async function generarPdf(c: Cotizacion, accion: "descargar" | "abrir") {
    if (!config) {
      setMensaje("No se pudo cargar la configuración de la empresa.");
      return;
    }
    try {
      if (accion === "descargar") {
        await descargarPdfCotizacion(c, config);
      } else {
        await abrirPdfCotizacion(c, config);
      }
    } catch (err) {
      setMensaje("No se pudo generar el PDF: " + mensajeDeError(err));
    }
  }

  async function eliminar(c: Cotizacion) {
    if (!window.confirm(`¿Eliminar el borrador ${c.numero}? No se puede deshacer.`)) {
      return;
    }
    try {
      await eliminarBorrador(c.id);
      await recargar();
      setMensaje(`${c.numero} eliminada.`);
    } catch (err) {
      setMensaje("No se pudo eliminar: " + mensajeDeError(err));
    }
  }

  async function alConvertir(numeroCotizacion: string) {
    setConvirtiendo(null);
    await recargar();
    await cargarVentas();
    setMensaje(
      `${numeroCotizacion} se convirtió en venta. Puedes verla en la sección Ventas.`
    );
  }

  if (loading) {
    return <h2 className="p-6">Cargando cotizaciones...</h2>;
  }

  if (mostrarForm) {
    return (
      <div className="p-6">
        <CotizacionForm
          cotizacion={editando}
          onGuardado={alGuardar}
          onCancelar={() => {
            setMostrarForm(false);
            setEditando(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6 gap-4">
        <h1 className="text-3xl font-bold">Cotizaciones</h1>
        <button
          onClick={nueva}
          className="bg-pink-600 text-white px-4 py-2 rounded-lg hover:bg-pink-700"
        >
          + Nueva cotización
        </button>
      </div>

      {error && (
        <p className="mb-4 text-red-600">
          No se pudieron cargar las cotizaciones: {error}
        </p>
      )}
      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} />

      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input
          className="border p-2 rounded w-full sm:max-w-xs"
          placeholder="Buscar por número, cliente o teléfono"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <select
          className="border p-2 rounded w-full sm:max-w-xs"
          value={estadoFiltro}
          onChange={(e) => setEstadoFiltro(e.target.value)}
        >
          <option value="">Todos los estados</option>
          {(Object.keys(ETIQUETAS) as EstadoCotizacion[]).map((e) => (
            <option key={e} value={e}>
              {ETIQUETAS[e]}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Número</th>
              <th className="p-3">Cliente</th>
              <th className="p-3">Emisión</th>
              <th className="p-3">Válida hasta</th>
              <th className="p-3">Total</th>
              <th className="p-3">Anticipo</th>
              <th className="p-3">Estado</th>
              <th className="p-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtradas.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={8}>
                  No hay cotizaciones para mostrar.
                </td>
              </tr>
            )}
            {filtradas.map((c) => {
              const abierto = detalleId === c.id;
              const numeroVenta = ventasPorCot[c.id];
              const ingresoNeto = new Decimal(c.subtotal)
                .minus(c.descuento_monto)
                .plus(c.costo_entrega);
              const ganancia = ingresoNeto.minus(c.costo_total);
              return (
                <Fragment key={c.id}>
                  <tr className="border-t">
                    <td className="p-3 whitespace-nowrap font-medium">
                      {c.numero}
                    </td>
                    <td className="p-3">
                      <div>{c.cliente_nombre}</div>
                      <div className="text-gray-500 flex items-center gap-1">
                        {c.cliente_telefono}
                        <BotonWhatsApp
                          telefono={c.cliente_telefono}
                          mensaje={(negocio) =>
                            mensajes.cotizacion({
                              cliente: c.cliente_nombre,
                              negocio,
                              numero: c.numero,
                              total: c.total,
                              vence: c.fecha_vencimiento,
                              anticipo: c.anticipo_monto,
                            })
                          }
                        />
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {formatoFecha(c.fecha_emision)}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {formatoFecha(c.fecha_vencimiento)}
                    </td>
                    <td className="p-3 whitespace-nowrap">{dinero(c.total)}</td>
                    <td className="p-3 whitespace-nowrap">
                      {dinero(c.anticipo_monto)}
                    </td>
                    <td className="p-3">
                      <span
                        className={
                          "text-xs rounded px-2 py-0.5 " + COLORES[c.estado]
                        }
                      >
                        {ETIQUETAS[c.estado]}
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <button
                        onClick={() => setDetalleId(abierto ? null : c.id)}
                        className="text-pink-600 mr-3"
                      >
                        {abierto ? "Ocultar" : "Ver"}
                      </button>
                      {c.estado === "borrador" && (
                        <>
                          <button
                            onClick={() => editar(c)}
                            className="text-pink-600 mr-3"
                          >
                            Editar
                          </button>
                          <button
                            onClick={() => cambiarEstado(c, "enviada")}
                            className="text-blue-600 mr-3"
                          >
                            Marcar enviada
                          </button>
                        </>
                      )}
                      {c.estado === "enviada" && (
                        <>
                          <button
                            onClick={() => cambiarEstado(c, "aceptada")}
                            className="text-green-700 mr-3"
                          >
                            Aceptar
                          </button>
                          <button
                            onClick={() => cambiarEstado(c, "rechazada")}
                            className="text-red-600 mr-3"
                          >
                            Rechazar
                          </button>
                        </>
                      )}
                      {c.estado === "aceptada" &&
                        (numeroVenta ? (
                          <Link to="/ventas" className="text-green-700 mr-3">
                            Venta {numeroVenta}
                          </Link>
                        ) : (
                          <button
                            onClick={() => setConvirtiendo(c)}
                            className="text-green-700 font-medium mr-3"
                          >
                            Convertir en venta
                          </button>
                        ))}
                      <button
                        onClick={() => duplicar(c)}
                        className="text-pink-600 mr-3"
                      >
                        Duplicar
                      </button>
                      <button
                        onClick={() => generarPdf(c, "descargar")}
                        className="text-pink-600 mr-3"
                      >
                        PDF
                      </button>
                      <button
                        onClick={() => generarPdf(c, "abrir")}
                        className="text-pink-600 mr-3"
                      >
                        Ver / imprimir
                      </button>
                      {c.estado === "borrador" && (
                        <button
                          onClick={() => eliminar(c)}
                          className="text-red-600"
                        >
                          Eliminar
                        </button>
                      )}
                    </td>
                  </tr>

                  {abierto && (
                    <tr className="border-t bg-gray-50">
                      <td colSpan={8} className="p-4">
                        <div className="grid md:grid-cols-2 gap-6">
                          <div className="space-y-3">
                            <table className="w-full text-sm">
                              <thead className="text-gray-600 text-left">
                                <tr>
                                  <th className="py-1">Producto</th>
                                  <th className="py-1">Cant.</th>
                                  <th className="py-1">Precio</th>
                                  <th className="py-1">Total</th>
                                </tr>
                              </thead>
                              <tbody>
                                {[...c.cotizacion_items]
                                  .sort((a, b) => a.orden - b.orden)
                                  .map((i) => (
                                    <tr key={i.id} className="border-t">
                                      <td className="py-1">{i.descripcion}</td>
                                      <td className="py-1">{i.cantidad}</td>
                                      <td className="py-1">
                                        {dinero(i.precio_unitario)}
                                      </td>
                                      <td className="py-1">
                                        {dinero(i.total_linea)}
                                      </td>
                                    </tr>
                                  ))}
                                {[...c.cotizacion_adicionales]
                                  .sort((a, b) => a.orden - b.orden)
                                  .map((a) => (
                                    <tr key={a.id} className="border-t">
                                      <td className="py-1">
                                        {a.nombre}{" "}
                                        <span className="text-gray-500">
                                          (adicional)
                                        </span>
                                      </td>
                                      <td className="py-1">{a.cantidad}</td>
                                      <td className="py-1">
                                        {dinero(a.precio_unitario)}
                                      </td>
                                      <td className="py-1">
                                        {dinero(a.total_linea)}
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                            {c.tiempo_preparacion && (
                              <p className="text-sm">
                                <strong>Preparación:</strong>{" "}
                                {c.tiempo_preparacion}
                              </p>
                            )}
                            {c.instrucciones && (
                              <p className="text-sm">
                                <strong>Instrucciones:</strong> {c.instrucciones}
                              </p>
                            )}
                            {c.observaciones && (
                              <p className="text-sm">
                                <strong>Observaciones:</strong> {c.observaciones}
                              </p>
                            )}
                          </div>

                          <div className="space-y-1 text-sm">
                            <p className="flex justify-between">
                              <span>Subtotal</span>
                              <strong>{dinero(c.subtotal)}</strong>
                            </p>
                            <p className="flex justify-between">
                              <span>Descuento</span>
                              <strong>- {dinero(c.descuento_monto)}</strong>
                            </p>
                            <p className="flex justify-between">
                              <span>Entrega</span>
                              <strong>{dinero(c.costo_entrega)}</strong>
                            </p>
                            {c.impuesto_monto > 0 && (
                              <p className="flex justify-between">
                                <span>{c.impuesto_nombre ?? "Impuesto"}</span>
                                <strong>{dinero(c.impuesto_monto)}</strong>
                              </p>
                            )}
                            <p className="flex justify-between border-t pt-1">
                              <span>Total</span>
                              <strong>{dinero(c.total)}</strong>
                            </p>
                            <p className="flex justify-between">
                              <span>Anticipo ({c.anticipo_porcentaje} %)</span>
                              <strong>{dinero(c.anticipo_monto)}</strong>
                            </p>
                            <p className="flex justify-between">
                              <span>Saldo</span>
                              <strong>{dinero(c.saldo)}</strong>
                            </p>
                            <p className="flex justify-between border-t pt-1 text-gray-600">
                              <span>Costo (solo interno)</span>
                              <span>{dinero(c.costo_total)}</span>
                            </p>
                            <p className="flex justify-between text-gray-600">
                              <span>Ganancia bruta estimada (interno)</span>
                              <span>{dinero(ganancia)}</span>
                            </p>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {convirtiendo && (
        <ConvertirVentaModal
          cotizacion={convirtiendo}
          metodos={config?.metodos_pago ?? []}
          onCerrar={() => setConvirtiendo(null)}
          onConvertida={alConvertir}
        />
      )}
    </div>
  );
}
import { useMemo, useState } from "react";
import Decimal from "decimal.js";
import { useRecetas } from "../hooks/useRecetas";
import { useAdicionales } from "../hooks/useAdicionales";
import { crearAdicional } from "../services/adicionalService";
import { Adicional } from "../types/adicional";
import { AdicionalPedido, calcularProduccion } from "../utils/produccion";
import { Escala, escalaAplicable, precioPorCantidad } from "../utils/escalas";
import { aNumero, cantidadFmt, costoFmt, dinero } from "../utils/formato";
import { AvisoFlotante } from "../components/ui";

interface AdicionalForm {
  clave: number;
  nombre: string;
  cantidad: string;
  costo: string;
  precio: string;
  guardado: boolean;
}

const claseCampo = "border p-2 rounded w-full";

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

export default function Calculadora() {
  const { recetas, loading, error } = useRecetas();
  const { adicionales: catalogo, recargar: recargarCatalogo } =
    useAdicionales();

  const [recetaId, setRecetaId] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [margen, setMargen] = useState("40");
  const [precioManual, setPrecioManual] = useState("");
  const [adicionales, setAdicionales] = useState<AdicionalForm[]>([]);
  const [busquedaAdicional, setBusquedaAdicional] = useState("");
  const [mensaje, setMensaje] = useState<string | null>(null);

  const resultadosAdicionales = useMemo(() => {
    const q = busquedaAdicional.trim().toLowerCase();
    if (!q) {
      return [];
    }
    return catalogo
      .filter((a) => a.nombre.toLowerCase().includes(q))
      .slice(0, 8);
  }, [catalogo, busquedaAdicional]);

  const receta = recetas.find((r) => r.id === recetaId) ?? null;

  function elegirReceta(id: string) {
    setRecetaId(id);
    setMensaje(null);
    setPrecioManual("");
    const r = recetas.find((x) => x.id === id);
    if (r) {
      setCantidad(String(r.rendimiento));
      setMargen(String(r.margen_objetivo));
    }
  }

  function agregarDelCatalogo(a: Adicional) {
    setAdicionales((prev) => [
      ...prev,
      {
        clave: Date.now(),
        nombre: a.nombre,
        cantidad: "1",
        costo: String(a.costo_unitario),
        precio: String(a.precio_cliente),
        guardado: true,
      },
    ]);
    setBusquedaAdicional("");
  }

  function agregarNuevo() {
    setAdicionales((prev) => [
      ...prev,
      {
        clave: Date.now(),
        nombre: "",
        cantidad: "1",
        costo: "0",
        precio: "0",
        guardado: false,
      },
    ]);
  }

  function cambiarAdicional(clave: number, cambios: Partial<AdicionalForm>) {
    setAdicionales((prev) =>
      prev.map((a) => (a.clave === clave ? { ...a, ...cambios } : a))
    );
  }

  function quitarAdicional(clave: number) {
    setAdicionales((prev) => prev.filter((a) => a.clave !== clave));
  }

  async function guardarEnCatalogo(a: AdicionalForm) {
    setMensaje(null);
    const costo = aNumero(a.costo);
    const precio = aNumero(a.precio);
    if (!a.nombre.trim()) {
      setMensaje(
        "Escribe el nombre del adicional antes de guardarlo en el catálogo."
      );
      return;
    }
    if (costo === null || costo < 0 || precio === null || precio < 0) {
      setMensaje("Revisa el costo y el precio del adicional.");
      return;
    }
    try {
      await crearAdicional({
        nombre: a.nombre.trim(),
        categoria: null,
        costo_unitario: costo,
        precio_cliente: precio,
        observaciones: null,
      });
      await recargarCatalogo();
      cambiarAdicional(a.clave, { guardado: true });
      setMensaje(`"${a.nombre.trim()}" se guardó en el catálogo.`);
    } catch (err) {
      setMensaje("No se pudo guardar en el catálogo: " + mensajeDeError(err));
    }
  }

  if (loading) {
    return <h2 className="p-6">Cargando recetas...</h2>;
  }

  const cantidadN = aNumero(cantidad) ?? 0;
  const margenN = aNumero(margen);

  const escalas: Escala[] = receta
    ? (receta.receta_precios ?? []).map((p) => ({
        etiqueta: p.etiqueta,
        cantidad_minima: p.cantidad_minima,
        precio_unitario: p.precio_unitario,
      }))
    : [];
  const escalasOrdenadas = [...escalas].sort(
    (a, b) => a.cantidad_minima - b.cantidad_minima
  );
  const escala = escalaAplicable(escalas, cantidadN);
  const precioAuto = precioPorCantidad(
    receta ? receta.precio_venta_unidad : null,
    escalas,
    cantidadN
  );
  const precioManualN = aNumero(precioManual);
  const precioN = precioManualN ?? precioAuto;

  let origenPrecio = "Sin precio definido: configúralo en Precios de venta.";
  if (precioManualN !== null) {
    origenPrecio = "Precio personalizado para este pedido.";
  } else if (escala) {
    origenPrecio = `Escala "${escala.etiqueta}" (desde ${escala.cantidad_minima}).`;
  } else if (precioAuto !== null) {
    origenPrecio = "Precio por unidad de la receta.";
  }

  const adicionalesCalc: AdicionalPedido[] = adicionales.map((a) => ({
    nombre: a.nombre,
    cantidad: aNumero(a.cantidad) ?? 0,
    costoUnitario: aNumero(a.costo) ?? 0,
    precioUnitario: aNumero(a.precio) ?? 0,
  }));

  const resultado = receta
    ? calcularProduccion({
        ingredientes: [...receta.receta_ingredientes]
          .sort((a, b) => a.orden - b.orden)
          .map((ri) => ({
            nombre: ri.insumos?.nombre ?? "(insumo no disponible)",
            cantidad: ri.cantidad,
            unidad: ri.unidad,
            costoUnitarioBase: ri.insumos?.costo_unitario ?? 0,
          })),
        manoObra: receta.mano_obra,
        electricidad: receta.costo_electricidad,
        gas: receta.costo_gas,
        agua: receta.costo_agua,
        otros: receta.otros_indirectos,
        rendimiento: receta.rendimiento,
        cantidadAProducir: cantidadN,
        adicionales: adicionalesCalc,
        margenObjetivo: margenN ?? 0,
        precioVentaUnitario: precioN,
      })
    : null;

  const faltanPrecios =
    receta !== null &&
    receta.receta_ingredientes.some(
      (ri) => !ri.insumos || ri.insumos.costo_unitario <= 0
    );

  const unidadR = receta ? receta.unidad_rendimiento : "unidad";

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold">Calculadora de costos</h1>

      {error && (
        <p className="text-red-600">
          No se pudieron cargar las recetas: {error}
        </p>
      )}
      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} />

      <div className="bg-white p-6 rounded-lg shadow grid md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Receta</label>
          <select
            className={claseCampo}
            value={recetaId}
            onChange={(e) => elegirReceta(e.target.value)}
          >
            <option value="">Selecciona una receta</option>
            {recetas.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nombre}
                {r.estado === "borrador" ? " (borrador)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            Cantidad a producir ({unidadR})
          </label>
          <input
            type="number"
            step="any"
            min="0"
            className={claseCampo}
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            disabled={!receta}
          />
          {resultado && receta && (
            <p className="text-xs text-gray-500 mt-1">
              La receta rinde {receta.rendimiento} {receta.unidad_rendimiento}.
              Equivale a {cantidadFmt(resultado.factor)} receta(s).
            </p>
          )}
        </div>
      </div>

      {recetas.length === 0 && (
        <p className="text-gray-500">
          Aún no tienes recetas. Crea una en la sección Recetas.
        </p>
      )}

      {receta && resultado && (
        <>
          {faltanPrecios && (
            <p className="bg-yellow-50 border border-yellow-300 text-yellow-800 rounded p-3 text-sm">
              Hay ingredientes sin precio registrado o con un insumo no
              disponible. El cálculo es estimado: revisa los insumos.
            </p>
          )}

          <div className="bg-white rounded-lg shadow overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="p-3">Ingrediente</th>
                  <th className="p-3">Cantidad por receta</th>
                  <th className="p-3">Cantidad total requerida</th>
                  <th className="p-3">Unidad</th>
                  <th className="p-3">Precio unitario</th>
                  <th className="p-3">Costo total</th>
                </tr>
              </thead>
              <tbody>
                {resultado.lineas.length === 0 && (
                  <tr>
                    <td className="p-4 text-gray-500" colSpan={6}>
                      Esta receta no tiene ingredientes.
                    </td>
                  </tr>
                )}
                {resultado.lineas.map((l, n) => (
                  <tr key={n} className="border-t">
                    <td className="p-3">{l.nombre}</td>
                    <td className="p-3">{cantidadFmt(l.cantidadPorReceta)}</td>
                    <td className="p-3 font-medium">
                      {cantidadFmt(l.cantidadTotal)}
                    </td>
                    <td className="p-3">{l.unidad}</td>
                    <td className="p-3 whitespace-nowrap">
                      {costoFmt(l.costoUnitarioBase)}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {dinero(l.costoTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white p-6 rounded-lg shadow space-y-3">
            <div className="flex justify-between items-center gap-4">
              <h2 className="text-xl font-bold">Adicionales del pedido</h2>
              <button
                type="button"
                onClick={agregarNuevo}
                className="border border-pink-600 text-pink-600 px-3 py-1 rounded"
              >
                + Adicional nuevo
              </button>
            </div>

            <div className="relative max-w-md">
              <input
                className={claseCampo}
                placeholder="Buscar adicional guardado..."
                value={busquedaAdicional}
                onChange={(e) => setBusquedaAdicional(e.target.value)}
              />
              {busquedaAdicional.trim() !== "" && (
                <div className="absolute z-10 left-0 right-0 bg-white border rounded shadow mt-1 max-h-60 overflow-auto">
                  {resultadosAdicionales.length === 0 && (
                    <p className="p-3 text-sm text-gray-500">
                      No hay adicionales con ese nombre. Usa "+ Adicional
                      nuevo".
                    </p>
                  )}
                  {resultadosAdicionales.map((a) => (
                    <button
                      type="button"
                      key={a.id}
                      onClick={() => agregarDelCatalogo(a)}
                      className="block w-full text-left px-3 py-2 hover:bg-pink-50"
                    >
                      {a.nombre}{" "}
                      <span className="text-gray-500 text-sm">
                        (costo {dinero(a.costo_unitario)} · cobro{" "}
                        {dinero(a.precio_cliente)})
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {adicionales.length === 0 && (
              <p className="text-sm text-gray-500">
                Velas, cajas, flores, transporte... Búscalos en el catálogo o
                crea uno nuevo. Los cambios que hagas aquí solo afectan a este
                pedido.
              </p>
            )}

            {adicionales.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-gray-600">
                    <tr>
                      <th className="p-2">Nombre</th>
                      <th className="p-2">Cantidad</th>
                      <th className="p-2">Costo por unidad (S/)</th>
                      <th className="p-2">Cobro por unidad (S/)</th>
                      <th className="p-2">Costo total</th>
                      <th className="p-2">Cobro total</th>
                      <th className="p-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adicionales.map((a) => (
                      <tr key={a.clave} className="border-t">
                        <td className="p-2">
                          <input
                            className="border p-1 rounded w-40"
                            value={a.nombre}
                            placeholder="Ej: Velas"
                            onChange={(e) =>
                              cambiarAdicional(a.clave, {
                                nombre: e.target.value,
                              })
                            }
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            className="border p-1 rounded w-20"
                            value={a.cantidad}
                            onChange={(e) =>
                              cambiarAdicional(a.clave, {
                                cantidad: e.target.value,
                              })
                            }
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            className="border p-1 rounded w-24"
                            value={a.costo}
                            onChange={(e) =>
                              cambiarAdicional(a.clave, {
                                costo: e.target.value,
                              })
                            }
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            className="border p-1 rounded w-24"
                            value={a.precio}
                            onChange={(e) =>
                              cambiarAdicional(a.clave, {
                                precio: e.target.value,
                              })
                            }
                          />
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          {dinero(
                            new Decimal(aNumero(a.cantidad) ?? 0).times(
                              aNumero(a.costo) ?? 0
                            )
                          )}
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          {dinero(
                            new Decimal(aNumero(a.cantidad) ?? 0).times(
                              aNumero(a.precio) ?? 0
                            )
                          )}
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          {a.guardado ? (
                            <span className="text-gray-500 mr-3">
                              En catálogo
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => guardarEnCatalogo(a)}
                              className="text-pink-600 mr-3"
                            >
                              Guardar en catálogo
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => quitarAdicional(a.clave)}
                            className="text-red-600"
                          >
                            Quitar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-pink-50 border border-pink-200 rounded-lg p-6 space-y-2 text-sm">
              <h2 className="text-xl font-bold mb-2">Costos</h2>
              <p className="flex justify-between">
                <span>Costo total de ingredientes</span>
                <strong>{dinero(resultado.costoIngredientes)}</strong>
              </p>
              <p className="flex justify-between">
                <span>Mano de obra</span>
                <strong>{dinero(resultado.manoObra)}</strong>
              </p>
              <p className="flex justify-between">
                <span>Costos indirectos (electricidad, gas, agua, otros)</span>
                <strong>{dinero(resultado.indirectos)}</strong>
              </p>
              <p className="flex justify-between">
                <span>Adicionales</span>
                <strong>{dinero(resultado.costoAdicionales)}</strong>
              </p>
              <p className="flex justify-between border-t pt-2 text-base">
                <span>Costo total de producción</span>
                <strong>{dinero(resultado.costoTotal)}</strong>
              </p>
              <p className="flex justify-between">
                <span>Costo por {unidadR}</span>
                <strong>
                  {resultado.costoPorUnidad
                    ? dinero(resultado.costoPorUnidad)
                    : "-"}
                </strong>
              </p>
            </div>

            <div className="bg-gray-50 border rounded-lg p-6 space-y-3 text-sm">
              <h2 className="text-xl font-bold">Venta y ganancia</h2>

              {escalasOrdenadas.length > 0 && (
                <p className="text-xs text-gray-600">
                  Escalas de esta receta:{" "}
                  {receta.precio_venta_unidad !== null &&
                    `Unidad ${dinero(receta.precio_venta_unidad)} · `}
                  {escalasOrdenadas
                    .map(
                      (e) =>
                        `${e.etiqueta} (desde ${e.cantidad_minima}) ${dinero(
                          e.precio_unitario
                        )}`
                    )
                    .join(" · ")}
                </p>
              )}

              <div>
                <label className="block text-sm font-medium mb-1">
                  Precio de venta por {unidadR} (S/)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className={claseCampo}
                    value={precioManual}
                    placeholder={
                      precioAuto !== null ? String(precioAuto) : "Sin precio"
                    }
                    onChange={(e) => setPrecioManual(e.target.value)}
                  />
                  {precioManual !== "" && (
                    <button
                      type="button"
                      onClick={() => setPrecioManual("")}
                      className="border px-3 rounded whitespace-nowrap"
                    >
                      Automático
                    </button>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {origenPrecio} Escribe un valor para usar un precio
                  personalizado.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Margen de ganancia objetivo (%)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  className={claseCampo}
                  value={margen}
                  onChange={(e) => setMargen(e.target.value)}
                />
                {margenN !== null && margenN >= 100 && (
                  <p className="text-xs text-red-600 mt-1">
                    El margen debe ser menor a 100 %.
                  </p>
                )}
              </div>

              <p className="flex justify-between">
                <span>Precio sugerido por {unidadR}</span>
                <span>
                  <strong>
                    {resultado.precioSugerido
                      ? dinero(resultado.precioSugerido)
                      : "-"}
                  </strong>{" "}
                  <button
                    type="button"
                    disabled={!resultado.precioSugerido}
                    onClick={() =>
                      resultado.precioSugerido &&
                      setPrecioManual(
                        resultado.precioSugerido.toDecimalPlaces(2).toString()
                      )
                    }
                    className="text-pink-600 ml-2 disabled:opacity-50"
                  >
                    Usar
                  </button>
                </span>
              </p>

              <p className="flex justify-between border-t pt-2">
                <span>Ingreso esperado por la venta</span>
                <strong>
                  {resultado.ingresoTotal ? dinero(resultado.ingresoTotal) : "-"}
                </strong>
              </p>
              <p className="flex justify-between">
                <span>Ganancia estimada</span>
                <strong
                  className={
                    resultado.ganancia && resultado.ganancia.lt(0)
                      ? "text-red-600"
                      : ""
                  }
                >
                  {resultado.ganancia ? dinero(resultado.ganancia) : "-"}
                </strong>
              </p>
              <p className="flex justify-between">
                <span>Margen de ganancia</span>
                <strong>
                  {resultado.margenPct
                    ? resultado.margenPct.toDecimalPlaces(1).toString() + " %"
                    : "-"}
                </strong>
              </p>
              <p className="text-xs text-gray-500">
                Es una ganancia bruta estimada: solo considera los costos que
                aparecen aquí. No incluye gastos fijos, impuestos ni otros
                gastos no registrados.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
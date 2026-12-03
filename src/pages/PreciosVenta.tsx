import { useState } from "react";
import Decimal from "decimal.js";
import { useRecetas } from "../hooks/useRecetas";
import {
  guardarPreciosReceta,
  PrecioEscalaDatos,
} from "../services/recetaService";
import { calcularCostosReceta } from "../utils/costos";
import { precioObjetivo } from "../utils/precios";
import { gananciaUnitaria, margenBrutoPct } from "../utils/margenes";
import { aNumero, dinero } from "../utils/formato";
import { AvisoFlotante } from "../components/ui";

interface EscalaForm {
  clave: number;
  etiqueta: string;
  cantidad: string;
  precio: string;
}

const claseCampo = "border p-2 rounded w-full";

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

export default function PreciosVenta() {
  const { recetas, loading, error, recargar } = useRecetas();

  const [recetaId, setRecetaId] = useState("");
  const [precioUnidad, setPrecioUnidad] = useState("");
  const [margen, setMargen] = useState("40");
  const [escalas, setEscalas] = useState<EscalaForm[]>([]);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const receta = recetas.find((r) => r.id === recetaId) ?? null;

  function elegirReceta(id: string) {
    setRecetaId(id);
    setErrorForm(null);
    setMensaje(null);
    const r = recetas.find((x) => x.id === id);
    if (r) {
      setPrecioUnidad(
        r.precio_venta_unidad === null ? "" : String(r.precio_venta_unidad)
      );
      setMargen(String(r.margen_objetivo));
      setEscalas(
        [...(r.receta_precios ?? [])]
          .sort((a, b) => a.cantidad_minima - b.cantidad_minima)
          .map((p, n) => ({
            clave: Date.now() + n,
            etiqueta: p.etiqueta,
            cantidad: String(p.cantidad_minima),
            precio: String(p.precio_unitario),
          }))
      );
    }
  }

  function agregarEscala() {
    setEscalas((prev) => [
      ...prev,
      { clave: Date.now(), etiqueta: "", cantidad: "", precio: "" },
    ]);
  }

  function cambiarEscala(clave: number, cambios: Partial<EscalaForm>) {
    setEscalas((prev) =>
      prev.map((e) => (e.clave === clave ? { ...e, ...cambios } : e))
    );
  }

  function quitarEscala(clave: number) {
    setEscalas((prev) => prev.filter((e) => e.clave !== clave));
  }

  async function guardar() {
    if (!receta) {
      return;
    }
    setErrorForm(null);
    setMensaje(null);

    const pu = aNumero(precioUnidad);
    if (precioUnidad.trim() !== "" && (pu === null || pu < 0)) {
      setErrorForm("El precio por unidad debe ser un número igual o mayor a 0.");
      return;
    }

    const lista: PrecioEscalaDatos[] = [];
    const vistas = new Set<number>();
    for (const e of escalas) {
      const cantidad = aNumero(e.cantidad);
      const precio = aNumero(e.precio);
      if (!e.etiqueta.trim()) {
        setErrorForm(
          "Escribe un nombre para cada escala (por ejemplo: Docena)."
        );
        return;
      }
      if (cantidad === null || cantidad <= 1) {
        setErrorForm(
          `La cantidad "desde" de "${e.etiqueta.trim()}" debe ser mayor a 1. El precio de 1 unidad se define en la primera fila.`
        );
        return;
      }
      if (precio === null || precio < 0) {
        setErrorForm(
          `El precio de "${e.etiqueta.trim()}" debe ser un número igual o mayor a 0.`
        );
        return;
      }
      if (vistas.has(cantidad)) {
        setErrorForm(`Hay dos escalas que empiezan en ${cantidad} unidades.`);
        return;
      }
      vistas.add(cantidad);
      lista.push({
        etiqueta: e.etiqueta.trim(),
        cantidad_minima: cantidad,
        precio_unitario: precio,
      });
    }

    try {
      setGuardando(true);
      await guardarPreciosReceta(receta.id, pu, lista);
      await recargar();
      setMensaje("Precios guardados correctamente.");
    } catch (err) {
      setErrorForm("No se pudo guardar: " + mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  if (loading) {
    return <h2 className="p-6">Cargando recetas...</h2>;
  }

  const costo: Decimal | null = receta
    ? calcularCostosReceta({
        lineas: receta.receta_ingredientes.map((ri) => ({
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
      }).costoPorUnidad
    : null;

  const margenN = aNumero(margen);
  const sugerido =
    costo && margenN !== null ? precioObjetivo(costo, margenN) : null;
  const unidadR = receta ? receta.unidad_rendimiento : "unidad";
  const faltanPrecios =
    receta !== null &&
    receta.receta_ingredientes.some(
      (ri) => !ri.insumos || ri.insumos.costo_unitario <= 0
    );

  function analizar(precioTxt: string, cantidadTxt: string) {
    const precio = aNumero(precioTxt);
    const cantidad = aNumero(cantidadTxt);
    if (precio === null || precio <= 0 || costo === null) {
      return null;
    }
    const ganancia = gananciaUnitaria(precio, costo);
    return {
      ganancia,
      margen: margenBrutoPct(precio, costo),
      recargo: costo.gt(0) ? ganancia.div(costo).times(100) : null,
      porPedido:
        cantidad !== null && cantidad > 0 ? ganancia.times(cantidad) : null,
      perdida: ganancia.lt(0),
    };
  }

  function celdas(a: ReturnType<typeof analizar>) {
    if (!a) {
      return (
        <>
          <td className="p-2">-</td>
          <td className="p-2">-</td>
          <td className="p-2">-</td>
          <td className="p-2">-</td>
        </>
      );
    }
    const color = a.perdida ? "text-red-600 font-medium" : "";
    return (
      <>
        <td className={"p-2 whitespace-nowrap " + color}>
          {dinero(a.ganancia)}
        </td>
        <td className={"p-2 whitespace-nowrap " + color}>
          {a.margen ? a.margen.toDecimalPlaces(1).toString() + " %" : "-"}
        </td>
        <td className="p-2 whitespace-nowrap">
          {a.recargo ? a.recargo.toDecimalPlaces(1).toString() + " %" : "-"}
        </td>
        <td className={"p-2 whitespace-nowrap " + color}>
          {a.porPedido ? dinero(a.porPedido) : "-"}
        </td>
      </>
    );
  }

  const filaUnidad = analizar(precioUnidad, "1");

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold">Precios de venta</h1>

      {error && (
        <p className="text-red-600">
          No se pudieron cargar las recetas: {error}
        </p>
      )}
      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} />

      <div className="bg-white p-6 rounded-lg shadow max-w-xl">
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
            </option>
          ))}
        </select>
      </div>

      {recetas.length === 0 && (
        <p className="text-gray-500">
          Aún no tienes recetas. Crea una en la sección Recetas.
        </p>
      )}

      {receta && (
        <>
          {faltanPrecios && (
            <p className="bg-yellow-50 border border-yellow-300 text-yellow-800 rounded p-3 text-sm">
              Hay ingredientes sin precio registrado o con un insumo no
              disponible. El costo es estimado: revisa los insumos.
            </p>
          )}

          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-pink-50 border border-pink-200 rounded-lg p-4 text-sm">
              <p className="text-gray-600">Costo por {unidadR}</p>
              <p className="text-2xl font-bold">
                {costo ? dinero(costo) : "-"}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Ingredientes, mano de obra y costos indirectos de la receta.
              </p>
            </div>
            <div className="bg-gray-50 border rounded-lg p-4 text-sm">
              <label className="block font-medium mb-1">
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
            <div className="bg-gray-50 border rounded-lg p-4 text-sm">
              <p className="text-gray-600">Precio sugerido por {unidadR}</p>
              <p className="text-2xl font-bold">
                {sugerido ? dinero(sugerido) : "-"}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Precio = costo ÷ (1 − margen). Solo es una guía: el margen
                objetivo de aquí no se guarda.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6 space-y-4">
            <div className="flex justify-between items-center gap-4">
              <h2 className="text-xl font-bold">Precios por cantidad</h2>
              <button
                type="button"
                onClick={agregarEscala}
                className="border border-pink-600 text-pink-600 px-3 py-1 rounded"
              >
                + Agregar escala
              </button>
            </div>

            <p className="text-sm text-gray-500">
              Una escala vale desde la cantidad que indiques. Por ejemplo, una
              escala "Mayor" desde 25 se aplica a pedidos de 25 o más.{" "}
              <strong>Margen</strong> = ganancia ÷ precio;{" "}
              <strong>recargo</strong> = ganancia ÷ costo.
            </p>

            <div className="overflow-x-auto border rounded">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="p-2">Escala</th>
                    <th className="p-2">Desde (cantidad)</th>
                    <th className="p-2">Precio por {unidadR} (S/)</th>
                    <th className="p-2">Ganancia por {unidadR}</th>
                    <th className="p-2">Margen</th>
                    <th className="p-2">Recargo sobre costo</th>
                    <th className="p-2">Ganancia del pedido</th>
                    <th className="p-2">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t">
                    <td className="p-2 font-medium">Por unidad</td>
                    <td className="p-2">1</td>
                    <td className="p-2">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        className="border p-1 rounded w-28"
                        value={precioUnidad}
                        onChange={(e) => setPrecioUnidad(e.target.value)}
                      />
                    </td>
                    {celdas(filaUnidad)}
                    <td className="p-2">
                      <button
                        type="button"
                        disabled={!sugerido}
                        onClick={() =>
                          sugerido &&
                          setPrecioUnidad(
                            sugerido.toDecimalPlaces(2).toString()
                          )
                        }
                        className="text-pink-600 disabled:opacity-50"
                      >
                        Usar sugerido
                      </button>
                    </td>
                  </tr>

                  {escalas.map((e) => (
                    <tr key={e.clave} className="border-t">
                      <td className="p-2">
                        <input
                          className="border p-1 rounded w-36"
                          placeholder="Ej: Docena"
                          value={e.etiqueta}
                          onChange={(ev) =>
                            cambiarEscala(e.clave, { etiqueta: ev.target.value })
                          }
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          className="border p-1 rounded w-24"
                          value={e.cantidad}
                          onChange={(ev) =>
                            cambiarEscala(e.clave, { cantidad: ev.target.value })
                          }
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          className="border p-1 rounded w-28"
                          value={e.precio}
                          onChange={(ev) =>
                            cambiarEscala(e.clave, { precio: ev.target.value })
                          }
                        />
                      </td>
                      {celdas(analizar(e.precio, e.cantidad))}
                      <td className="p-2 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!sugerido}
                          onClick={() =>
                            sugerido &&
                            cambiarEscala(e.clave, {
                              precio: sugerido.toDecimalPlaces(2).toString(),
                            })
                          }
                          className="text-pink-600 mr-3 disabled:opacity-50"
                        >
                          Usar sugerido
                        </button>
                        <button
                          type="button"
                          onClick={() => quitarEscala(e.clave)}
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

            <p className="text-xs text-gray-500">
              La ganancia es bruta y estimada: solo descuenta el costo de la
              receta. Si una fila sale en rojo, ese precio está por debajo del
              costo.
            </p>

            {errorForm && <p className="text-sm text-red-600">{errorForm}</p>}

            <button
              type="button"
              onClick={guardar}
              disabled={guardando}
              className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
            >
              {guardando ? "Guardando..." : "Guardar precios"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
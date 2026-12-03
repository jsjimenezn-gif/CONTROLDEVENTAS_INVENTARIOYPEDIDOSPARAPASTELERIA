import { useMemo, useState } from "react";
import Decimal from "decimal.js";
import { useRecetas } from "../hooks/useRecetas";
import { useInsumos } from "../hooks/useInsumos";
import { archivarReceta, guardarReceta } from "../services/recetaService";
import {
  EstadoReceta,
  IngredienteForm,
  Receta,
  RecetaForm,
} from "../types/receta";
import { Insumo, UnidadCompra } from "../types/insumo";
import { unidadesCompatibles } from "../utils/conversiones";
import { calcularCostosReceta, costoIngrediente } from "../utils/costos";
import { precioObjetivo } from "../utils/precios";
import RecetaIngredientes from "../components/RecetaIngredientes";
import { gananciaUnitaria, margenBrutoPct } from "../utils/margenes";
import { AvisoFlotante } from "../components/ui";

interface FilaIngrediente {
  insumo_id: string;
  nombre: string;
  costo_unitario: number;
  unidad_base: "g" | "ml" | "unidad";
  cantidad: string;
  unidad: UnidadCompra;
}

interface FormState {
  nombre: string;
  categoria: string;
  descripcion: string;
  rendimiento: string;
  unidad_rendimiento: string;
  mano_obra: string;
  costo_electricidad: string;
  costo_gas: string;
  costo_agua: string;
  otros_indirectos: string;
  margen_objetivo: string;
  precio_venta_unidad: string;
}

const VACIO: FormState = {
  nombre: "",
  categoria: "",
  descripcion: "",
  rendimiento: "1",
  unidad_rendimiento: "unidad",
  mano_obra: "0",
  costo_electricidad: "0",
  costo_gas: "0",
  costo_agua: "0",
  otros_indirectos: "0",
  margen_objetivo: "40",
  precio_venta_unidad: "",
};

const claseCampo = "border p-2 rounded w-full";

function aNumero(texto: string): number | null {
  if (texto.trim() === "") {
    return null;
  }
  const n = Number(texto.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function dinero(valor: Decimal.Value): string {
  return (
    "S/ " +
    new Decimal(valor).toNumber().toLocaleString("es-PE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function costoFmt(n: number): string {
  return "S/ " + n.toLocaleString("es-PE", { maximumFractionDigits: 6 });
}

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

function calcularDeReceta(r: Receta) {
  return calcularCostosReceta({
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
  });
}

function formDesdeReceta(r: Receta): FormState {
  return {
    nombre: r.nombre,
    categoria: r.categoria ?? "",
    descripcion: r.descripcion ?? "",
    rendimiento: String(r.rendimiento),
    unidad_rendimiento: r.unidad_rendimiento,
    mano_obra: String(r.mano_obra),
    costo_electricidad: String(r.costo_electricidad),
    costo_gas: String(r.costo_gas),
    costo_agua: String(r.costo_agua),
    otros_indirectos: String(r.otros_indirectos),
    margen_objetivo: String(r.margen_objetivo),
    precio_venta_unidad:
      r.precio_venta_unidad === null ? "" : String(r.precio_venta_unidad),
  };
}

function filasDesdeReceta(r: Receta): FilaIngrediente[] {
  return [...r.receta_ingredientes]
    .sort((a, b) => a.orden - b.orden)
    .map((ri) => ({
      insumo_id: ri.insumo_id,
      nombre: ri.insumos?.nombre ?? "(insumo no disponible)",
      costo_unitario: ri.insumos?.costo_unitario ?? 0,
      unidad_base: ri.insumos?.unidad_base ?? "unidad",
      cantidad: String(ri.cantidad),
      unidad: ri.unidad,
    }));
}

export default function Recetas() {
  const { recetas, loading, error, recargar } = useRecetas();
  const { insumos } = useInsumos();

  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(VACIO);
  const [filas, setFilas] = useState<FilaIngrediente[]>([]);
  const [busquedaInsumo, setBusquedaInsumo] = useState("");
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("");
  const [verReceta, setVerReceta] = useState<Receta | null>(null);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return recetas.filter((r) => {
      const coincideTexto =
        !q ||
        r.nombre.toLowerCase().includes(q) ||
        (r.categoria ?? "").toLowerCase().includes(q);
      const coincideEstado = !estadoFiltro || r.estado === estadoFiltro;
      return coincideTexto && coincideEstado;
    });
  }, [recetas, busqueda, estadoFiltro]);

  const resultadosInsumos = useMemo(() => {
    const q = busquedaInsumo.trim().toLowerCase();
    if (!q) {
      return [];
    }
    return insumos
      .filter(
        (i) =>
          i.nombre.toLowerCase().includes(q) &&
          !filas.some((f) => f.insumo_id === i.id)
      )
      .slice(0, 8);
  }, [insumos, busquedaInsumo, filas]);

  function cambiar(campo: keyof FormState, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor } as FormState));
  }

  function nueva() {
    setEditandoId(null);
    setForm(VACIO);
    setFilas([]);
    setBusquedaInsumo("");
    setErrorForm(null);
    setMensaje(null);
    setMostrarForm(true);
  }

  function cerrarFormulario() {
    setMostrarForm(false);
    setEditandoId(null);
    setForm(VACIO);
    setFilas([]);
    setBusquedaInsumo("");
    setErrorForm(null);
  }

  function editar(r: Receta) {
    setEditandoId(r.id);
    setForm(formDesdeReceta(r));
    setFilas(filasDesdeReceta(r));
    setBusquedaInsumo("");
    setErrorForm(null);
    setMensaje(null);
    setMostrarForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function agregarInsumo(i: Insumo) {
    setFilas((prev) => [
      ...prev,
      {
        insumo_id: i.id,
        nombre: i.nombre,
        costo_unitario: i.costo_unitario,
        unidad_base: i.unidad_base,
        cantidad: "",
        unidad: i.unidad_base,
      },
    ]);
    setBusquedaInsumo("");
    setErrorForm(null);
  }

  function cambiarFila(indice: number, cambios: Partial<FilaIngrediente>) {
    setFilas((prev) =>
      prev.map((f, n) => (n === indice ? { ...f, ...cambios } : f))
    );
  }

  function quitarFila(indice: number) {
    setFilas((prev) => prev.filter((_, n) => n !== indice));
  }

  async function guardarComo(estado: EstadoReceta) {
    setErrorForm(null);

    const rendimiento = aNumero(form.rendimiento);
    const margen = aNumero(form.margen_objetivo);
    const precio = aNumero(form.precio_venta_unidad);
    const mano = aNumero(form.mano_obra);
    const elec = aNumero(form.costo_electricidad);
    const gas = aNumero(form.costo_gas);
    const agua = aNumero(form.costo_agua);
    const otros = aNumero(form.otros_indirectos);

    if (!form.nombre.trim()) {
      setErrorForm("Escribe el nombre de la receta.");
      return;
    }
    if (rendimiento === null || rendimiento <= 0) {
      setErrorForm("El rendimiento debe ser mayor a 0.");
      return;
    }
    if (margen === null || margen < 0 || margen >= 100) {
      setErrorForm("El margen objetivo debe estar entre 0 y menos de 100.");
      return;
    }
    if (precio !== null && precio < 0) {
      setErrorForm("El precio de venta no puede ser negativo.");
      return;
    }
    const costos = [mano, elec, gas, agua, otros];
    if (costos.some((c) => c === null || c < 0)) {
      setErrorForm(
        "Los costos de mano de obra, electricidad, gas, agua y otros deben ser números iguales o mayores a 0."
      );
      return;
    }
    if (estado === "activa" && filas.length === 0) {
      setErrorForm("Agrega al menos un ingrediente para activar la receta.");
      return;
    }

    const ingredientes: IngredienteForm[] = [];
    for (const f of filas) {
      const cantidad = aNumero(f.cantidad);
      if (cantidad === null || cantidad <= 0) {
        setErrorForm(`Escribe una cantidad mayor a 0 para "${f.nombre}".`);
        return;
      }
      ingredientes.push({
        insumo_id: f.insumo_id,
        cantidad,
        unidad: f.unidad,
      });
    }

    const datos: RecetaForm = {
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim() || null,
      categoria: form.categoria.trim() || null,
      rendimiento,
      unidad_rendimiento: form.unidad_rendimiento.trim() || "unidad",
      mano_obra: mano ?? 0,
      costo_electricidad: elec ?? 0,
      costo_gas: gas ?? 0,
      costo_agua: agua ?? 0,
      otros_indirectos: otros ?? 0,
      margen_objetivo: margen,
      precio_venta_unidad: precio,
      estado,
    };

    try {
      setGuardando(true);
      await guardarReceta(editandoId, datos, ingredientes);
      await recargar();
      cerrarFormulario();
      setMensaje(
        estado === "activa"
          ? "Receta guardada y activada."
          : "Receta guardada como borrador."
      );
    } catch (err) {
      setErrorForm("No se pudo guardar: " + mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function duplicar(r: Receta) {
    try {
      const datos: RecetaForm = {
        nombre: r.nombre + " (copia)",
        descripcion: r.descripcion,
        categoria: r.categoria,
        rendimiento: r.rendimiento,
        unidad_rendimiento: r.unidad_rendimiento,
        mano_obra: r.mano_obra,
        costo_electricidad: r.costo_electricidad,
        costo_gas: r.costo_gas,
        costo_agua: r.costo_agua,
        otros_indirectos: r.otros_indirectos,
        margen_objetivo: r.margen_objetivo,
        precio_venta_unidad: r.precio_venta_unidad,
        estado: "borrador",
      };
      const ingredientes: IngredienteForm[] = [...r.receta_ingredientes]
        .sort((a, b) => a.orden - b.orden)
        .map((ri) => ({
          insumo_id: ri.insumo_id,
          cantidad: ri.cantidad,
          unidad: ri.unidad,
        }));
      await guardarReceta(null, datos, ingredientes);
      await recargar();
      setMensaje("Receta duplicada como borrador.");
    } catch (err) {
      setMensaje("No se pudo duplicar: " + mensajeDeError(err));
    }
  }

  async function eliminar(r: Receta) {
    const ok = window.confirm(
      `¿Eliminar la receta "${r.nombre}"? Dejará de aparecer en la lista.`
    );
    if (!ok) {
      return;
    }
    try {
      await archivarReceta(r.id);
      await recargar();
      setMensaje("Receta eliminada.");
    } catch (err) {
      setMensaje("No se pudo eliminar: " + mensajeDeError(err));
    }
  }

  // Cálculos en vivo del formulario
  const rendimientoN = aNumero(form.rendimiento) ?? 0;
  const resultado = calcularCostosReceta({
    lineas: filas.map((f) => ({
      cantidad: aNumero(f.cantidad) ?? 0,
      unidad: f.unidad,
      costoUnitarioBase: f.costo_unitario,
    })),
    manoObra: aNumero(form.mano_obra) ?? 0,
    electricidad: aNumero(form.costo_electricidad) ?? 0,
    gas: aNumero(form.costo_gas) ?? 0,
    agua: aNumero(form.costo_agua) ?? 0,
    otros: aNumero(form.otros_indirectos) ?? 0,
    rendimiento: rendimientoN,
  });
  const margenN = aNumero(form.margen_objetivo);
  const sugerido =
    resultado.costoPorUnidad && margenN !== null
      ? precioObjetivo(resultado.costoPorUnidad, margenN)
      : null;
  const precioN = aNumero(form.precio_venta_unidad);
  const hayPrecio = precioN !== null && precioN > 0;
  const ganancia =
    resultado.costoPorUnidad && hayPrecio
      ? gananciaUnitaria(precioN as number, resultado.costoPorUnidad)
      : null;
  const margenReal =
    resultado.costoPorUnidad && hayPrecio
      ? margenBrutoPct(precioN as number, resultado.costoPorUnidad)
      : null;
  const unidadR = form.unidad_rendimiento.trim() || "unidad";

  if (loading) {
    return <h2 className="p-6">Cargando recetas...</h2>;
  }

  return (
    <div className="p-6">

    <p className="text-sm text-gray-500 mb-4">
        Pulsa el nombre de una receta para ver sus ingredientes con su precio y
        preparar el doble (o la cantidad que necesites).
      </p>
      {verReceta && (
        <RecetaIngredientes
          receta={verReceta}
          onCerrar={() => setVerReceta(null)}
        />
      )}
      <div className="flex justify-between items-center mb-6 gap-4">
        <h1 className="text-3xl font-bold">Recetas</h1>
        <button
          onClick={nueva}
          className="bg-pink-600 text-white px-4 py-2 rounded-lg hover:bg-pink-700"
        >
          + Nueva receta
        </button>
      </div>

      {error && (
        <p className="mb-4 text-red-600">
          No se pudieron cargar las recetas: {error}
        </p>
      )}
      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} />

      {mostrarForm && (
        <div className="bg-white p-6 rounded-lg shadow mb-6 space-y-6">
          <h2 className="text-xl font-bold">
            {editandoId ? "Editar receta" : "Nueva receta"}
          </h2>

          <div className="grid md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">Nombre *</label>
              <input
                className={claseCampo}
                value={form.nombre}
                onChange={(e) => cambiar("nombre", e.target.value)}
                placeholder="Ej: Torta de chocolate"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Categoría</label>
              <input
                className={claseCampo}
                value={form.categoria}
                onChange={(e) => cambiar("categoria", e.target.value)}
                placeholder="Ej: Tortas"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-sm font-medium mb-1">
                Descripción
              </label>
              <textarea
                className={claseCampo}
                value={form.descripcion}
                onChange={(e) => cambiar("descripcion", e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Rendimiento estándar *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={form.rendimiento}
                onChange={(e) => cambiar("rendimiento", e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Unidad de rendimiento
              </label>
              <input
                className={claseCampo}
                value={form.unidad_rendimiento}
                onChange={(e) => cambiar("unidad_rendimiento", e.target.value)}
                placeholder="tortas, porciones, cupcakes..."
              />
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-2">Ingredientes</h3>

            <div className="relative mb-3 max-w-md">
              <input
                className={claseCampo}
                placeholder="Buscar insumo para agregar..."
                value={busquedaInsumo}
                onChange={(e) => setBusquedaInsumo(e.target.value)}
              />
              {busquedaInsumo.trim() !== "" && (
                <div className="absolute z-10 left-0 right-0 bg-white border rounded shadow mt-1 max-h-60 overflow-auto">
                  {resultadosInsumos.length === 0 && (
                    <p className="p-3 text-sm text-gray-500">
                      No hay insumos con ese nombre (o ya están en la receta).
                      Créalos en la sección Insumos.
                    </p>
                  )}
                  {resultadosInsumos.map((i) => (
                    <button
                      type="button"
                      key={i.id}
                      onClick={() => agregarInsumo(i)}
                      className="block w-full text-left px-3 py-2 hover:bg-pink-50"
                    >
                      {i.nombre}{" "}
                      <span className="text-gray-500 text-sm">
                        ({costoFmt(i.costo_unitario)} / {i.unidad_base})
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="overflow-x-auto border rounded">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="p-2">Ingrediente</th>
                    <th className="p-2">Cantidad</th>
                    <th className="p-2">Unidad</th>
                    <th className="p-2">Precio unitario</th>
                    <th className="p-2">Costo total</th>
                    <th className="p-2">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.length === 0 && (
                    <tr>
                      <td className="p-3 text-gray-500" colSpan={6}>
                        Aún no hay ingredientes. Búscalos arriba para agregarlos.
                      </td>
                    </tr>
                  )}
                  {filas.map((f, n) => (
                    <tr key={f.insumo_id} className="border-t">
                      <td className="p-2">{f.nombre}</td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          className="border p-1 rounded w-28"
                          value={f.cantidad}
                          onChange={(e) =>
                            cambiarFila(n, { cantidad: e.target.value })
                          }
                        />
                      </td>
                      <td className="p-2">
                        <select
                          className="border p-1 rounded"
                          value={f.unidad}
                          onChange={(e) =>
                            cambiarFila(n, {
                              unidad: e.target.value as UnidadCompra,
                            })
                          }
                        >
                          {unidadesCompatibles(f.unidad_base).map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {costoFmt(f.costo_unitario)} / {f.unidad_base}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {dinero(
                          costoIngrediente(
                            aNumero(f.cantidad) ?? 0,
                            f.unidad,
                            f.costo_unitario
                          )
                        )}
                      </td>
                      <td className="p-2">
                        <button
                          type="button"
                          onClick={() => quitarFila(n)}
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
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-2">
              Otros costos (por receta completa)
            </h3>
            <div className="grid sm:grid-cols-2 md:grid-cols-5 gap-4">
              {(
                [
                  ["mano_obra", "Mano de obra (S/)"],
                  ["costo_electricidad", "Electricidad (S/)"],
                  ["costo_gas", "Gas (S/)"],
                  ["costo_agua", "Agua (S/)"],
                  ["otros_indirectos", "Otros indirectos (S/)"],
                ] as [keyof FormState, string][]
              ).map(([campo, etiqueta]) => (
                <div key={campo}>
                  <label className="block text-sm font-medium mb-1">
                    {etiqueta}
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className={claseCampo}
                    value={form[campo]}
                    onChange={(e) => cambiar(campo, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-pink-50 border border-pink-200 rounded p-4 space-y-2 text-sm">
              <h3 className="text-lg font-semibold">Resumen de costos</h3>
              <p className="flex justify-between">
                <span>Costo de ingredientes</span>
                <strong>{dinero(resultado.costoIngredientes)}</strong>
              </p>
              <p className="flex justify-between">
                <span>Mano de obra y otros costos</span>
                <strong>{dinero(resultado.costoIndirectos)}</strong>
              </p>
              <p className="flex justify-between border-t pt-2">
                <span>Costo total de preparación</span>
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

            <div className="bg-gray-50 border rounded p-4 space-y-3 text-sm">
              <h3 className="text-lg font-semibold">Precio de venta</h3>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Margen de ganancia objetivo (%)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  className={claseCampo}
                  value={form.margen_objetivo}
                  onChange={(e) => cambiar("margen_objetivo", e.target.value)}
                />
              </div>
              <p className="flex justify-between">
                <span>Precio sugerido por {unidadR}</span>
                <strong>{sugerido ? dinero(sugerido) : "-"}</strong>
              </p>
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
                    value={form.precio_venta_unidad}
                    onChange={(e) =>
                      cambiar("precio_venta_unidad", e.target.value)
                    }
                  />
                  <button
                    type="button"
                    disabled={!sugerido}
                    onClick={() =>
                      sugerido &&
                      cambiar(
                        "precio_venta_unidad",
                        sugerido.toDecimalPlaces(2).toString()
                      )
                    }
                    className="border px-3 rounded whitespace-nowrap disabled:opacity-50"
                  >
                    Usar sugerido
                  </button>
                </div>
              </div>
              <p className="flex justify-between">
                <span>Ganancia por {unidadR}</span>
                <strong>{ganancia ? dinero(ganancia) : "-"}</strong>
              </p>
              <p className="flex justify-between">
                <span>Margen de ganancia real</span>
                <strong>
                  {margenReal
                    ? margenReal.toDecimalPlaces(1).toString() + " %"
                    : "-"}
                </strong>
              </p>
              <p className="text-xs text-gray-500">
                Ganancia bruta estimada: no incluye gastos que no estén
                registrados en la receta.
              </p>
            </div>
          </div>

          {errorForm && <p className="text-sm text-red-600">{errorForm}</p>}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={guardando}
              onClick={() => guardarComo("activa")}
              className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
            >
              {guardando ? "Guardando..." : "Guardar receta"}
            </button>
            <button
              type="button"
              disabled={guardando}
              onClick={() => guardarComo("borrador")}
              className="border border-pink-600 text-pink-600 px-4 py-2 rounded disabled:opacity-50"
            >
              Guardar como borrador
            </button>
            <button
              type="button"
              onClick={cerrarFormulario}
              className="border px-4 py-2 rounded"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input
          className="border p-2 rounded w-full sm:max-w-xs"
          placeholder="Buscar por nombre o categoría"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <select
          className="border p-2 rounded w-full sm:max-w-xs"
          value={estadoFiltro}
          onChange={(e) => setEstadoFiltro(e.target.value)}
        >
          <option value="">Todos los estados</option>
          <option value="activa">Activas</option>
          <option value="borrador">Borradores</option>
        </select>
      </div>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Receta</th>
              <th className="p-3">Rinde</th>
              <th className="p-3">Costo total</th>
              <th className="p-3">Costo por unidad</th>
              <th className="p-3">Precio de venta</th>
              <th className="p-3">Margen</th>
              <th className="p-3">Estado</th>
              <th className="p-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtradas.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={8}>
                  No hay recetas para mostrar.
                </td>
              </tr>
            )}
            {filtradas.map((r) => {
              const calc = calcularDeReceta(r);
              const margen =
                calc.costoPorUnidad && r.precio_venta_unidad
                  ? margenBrutoPct(r.precio_venta_unidad, calc.costoPorUnidad)
                  : null;
              return (
                <tr key={r.id} className="border-t">
                  <td className="p-3">
                     <button
                      type="button"
                      onClick={() => setVerReceta(r)}
                      className="font-medium text-left text-pink-700 hover:underline"
                    >
                      {r.nombre}
                    </button>
                    {r.categoria && (
                      <div className="text-gray-500">{r.categoria}</div>
                    )}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {r.rendimiento} {r.unidad_rendimiento}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {dinero(calc.costoTotal)}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {calc.costoPorUnidad ? dinero(calc.costoPorUnidad) : "-"}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {r.precio_venta_unidad !== null
                      ? dinero(r.precio_venta_unidad)
                      : "-"}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {margen ? margen.toDecimalPlaces(1).toString() + " %" : "-"}
                  </td>
                  <td className="p-3">
                    <span
                      className={
                        "text-xs rounded px-2 py-0.5 " +
                        (r.estado === "activa"
                          ? "bg-green-100 text-green-700"
                          : "bg-yellow-100 text-yellow-700")
                      }
                    >
                      {r.estado === "activa" ? "Activa" : "Borrador"}
                    </span>
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <button
                      onClick={() => editar(r)}
                      className="text-pink-600 mr-3"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => duplicar(r)}
                      className="text-pink-600 mr-3"
                    >
                      Duplicar
                    </button>
                    <button onClick={() => eliminar(r)} className="text-red-600">
                      Eliminar
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
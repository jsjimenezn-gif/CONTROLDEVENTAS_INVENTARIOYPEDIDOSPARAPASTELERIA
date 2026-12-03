import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useInsumos } from "../hooks/useInsumos";
import {
  actualizarInsumo,
  archivarInsumo,
  crearInsumo,
} from "../services/insumoService";
import { Insumo, InsumoForm, UnidadCompra } from "../types/insumo";
import { UNIDAD_BASE } from "../utils/conversiones";
import { costoUnitarioInsumo } from "../utils/costos";
import { AvisoFlotante } from "../components/ui";

interface FormState {
  nombre: string;
  categoria: string;
  marca_proveedor: string;
  precio_compra: string;
  cantidad_comprada: string;
  unidad_compra: UnidadCompra;
  cantidad_neta: string;
  stock_actual: string;
  stock_minimo: string;
  observaciones: string;
}

const VACIO: FormState = {
  nombre: "",
  categoria: "",
  marca_proveedor: "",
  precio_compra: "",
  cantidad_comprada: "",
  unidad_compra: "kg",
  cantidad_neta: "",
  stock_actual: "",
  stock_minimo: "",
  observaciones: "",
};

const UNIDADES: { valor: UnidadCompra; texto: string }[] = [
  { valor: "kg", texto: "Kilogramos (kg)" },
  { valor: "g", texto: "Gramos (g)" },
  { valor: "l", texto: "Litros (l)" },
  { valor: "ml", texto: "Mililitros (ml)" },
  { valor: "unidad", texto: "Unidades" },
];

function aNumero(texto: string): number | null {
  if (texto.trim() === "") {
    return null;
  }
  const n = Number(texto.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function dinero(n: number): string {
  return (
    "S/ " +
    n.toLocaleString("es-PE", {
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

const claseCampo = "border p-2 rounded w-full";

export default function Insumos() {
  const { insumos, loading, error, recargar } = useInsumos();

  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(VACIO);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState("");

  const categorias = useMemo(() => {
    const lista = insumos
      .map((i) => i.categoria)
      .filter((c): c is string => !!c);
    return Array.from(new Set(lista)).sort();
  }, [insumos]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return insumos.filter((i) => {
      const coincideTexto =
        !q ||
        i.nombre.toLowerCase().includes(q) ||
        (i.marca_proveedor ?? "").toLowerCase().includes(q);
      const coincideCategoria =
        !categoriaFiltro || i.categoria === categoriaFiltro;
      return coincideTexto && coincideCategoria;
    });
  }, [insumos, busqueda, categoriaFiltro]);

  function cambiar(campo: keyof FormState, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor } as FormState));
  }

  function nuevo() {
    setEditandoId(null);
    setForm(VACIO);
    setErrorForm(null);
    setMensaje(null);
    setMostrarForm(true);
  }

  function cerrarFormulario() {
    setMostrarForm(false);
    setEditandoId(null);
    setForm(VACIO);
    setErrorForm(null);
  }

  function editar(i: Insumo) {
    setEditandoId(i.id);
    setForm({
      nombre: i.nombre,
      categoria: i.categoria ?? "",
      marca_proveedor: i.marca_proveedor ?? "",
      precio_compra: String(i.precio_compra),
      cantidad_comprada: String(i.cantidad_comprada),
      unidad_compra: i.unidad_compra,
      cantidad_neta: i.cantidad_neta === null ? "" : String(i.cantidad_neta),
      stock_actual: i.stock_actual === null ? "" : String(i.stock_actual),
      stock_minimo: i.stock_minimo === null ? "" : String(i.stock_minimo),
      observaciones: i.observaciones ?? "",
    });
    setErrorForm(null);
    setMensaje(null);
    setMostrarForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setErrorForm(null);

    const precio = aNumero(form.precio_compra);
    const cantidad = aNumero(form.cantidad_comprada);
    const neta = aNumero(form.cantidad_neta);
    const stock = aNumero(form.stock_actual);
    const minimo = aNumero(form.stock_minimo);

    if (!form.nombre.trim()) {
      setErrorForm("Escribe el nombre del insumo.");
      return;
    }
    if (precio === null || precio < 0) {
      setErrorForm("El precio de compra debe ser un número igual o mayor a 0.");
      return;
    }
    if (cantidad === null || cantidad <= 0) {
      setErrorForm("La cantidad comprada debe ser mayor a 0.");
      return;
    }
    if (neta !== null && (neta <= 0 || neta > cantidad)) {
      setErrorForm(
        "La cantidad neta debe ser mayor a 0 y no puede superar la cantidad comprada."
      );
      return;
    }
    if ((stock !== null && stock < 0) || (minimo !== null && minimo < 0)) {
      setErrorForm("El stock no puede ser negativo.");
      return;
    }

    const datos: InsumoForm = {
      nombre: form.nombre.trim(),
      categoria: form.categoria.trim() || null,
      marca_proveedor: form.marca_proveedor.trim() || null,
      precio_compra: precio,
      cantidad_comprada: cantidad,
      unidad_compra: form.unidad_compra,
      cantidad_neta: neta,
      stock_actual: stock,
      stock_minimo: minimo,
      observaciones: form.observaciones.trim() || null,
    };

    try {
      setGuardando(true);
      if (editandoId) {
        await actualizarInsumo(editandoId, datos);
      } else {
        await crearInsumo(datos);
      }
      await recargar();
      cerrarFormulario();
      setMensaje("Insumo guardado correctamente.");
    } catch (err) {
      setErrorForm("No se pudo guardar: " + mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(i: Insumo) {
    const ok = window.confirm(
      `¿Eliminar "${i.nombre}"? Dejará de aparecer en la lista, pero se conserva su historial de precios.`
    );
    if (!ok) {
      return;
    }
    try {
      await archivarInsumo(i.id);
      await recargar();
      setMensaje("Insumo eliminado.");
    } catch (err) {
      setMensaje("No se pudo eliminar: " + mensajeDeError(err));
    }
  }

  const precioForm = aNumero(form.precio_compra);
  const cantidadForm = aNumero(form.cantidad_comprada);
  const costoPrevio =
    precioForm !== null && cantidadForm !== null
      ? costoUnitarioInsumo(
          precioForm,
          cantidadForm,
          form.unidad_compra,
          aNumero(form.cantidad_neta)
        )
      : null;

  if (loading) {
    return <h2 className="p-6">Cargando insumos...</h2>;
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6 gap-4">
        <h1 className="text-3xl font-bold">Insumos</h1>
        <button
          onClick={nuevo}
          className="bg-pink-600 text-white px-4 py-2 rounded-lg hover:bg-pink-700"
        >
          + Nuevo insumo
        </button>
      </div>

      {error && (
        <p className="mb-4 text-red-600">
          No se pudieron cargar los insumos: {error}
        </p>
      )}
      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} />

      {mostrarForm && (
        <form
          onSubmit={guardar}
          className="bg-white p-6 rounded-lg shadow mb-6 space-y-4"
        >
          <h2 className="text-xl font-bold">
            {editandoId ? "Editar insumo" : "Nuevo insumo"}
          </h2>

          <div className="grid md:grid-cols-3 gap-4">
            <div className="md:col-span-3">
              <label className="block text-sm font-medium mb-1">Nombre *</label>
              <input
                className={claseCampo}
                value={form.nombre}
                onChange={(e) => cambiar("nombre", e.target.value)}
                placeholder="Ej: Harina sin preparar"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Categoría</label>
              <input
                className={claseCampo}
                value={form.categoria}
                onChange={(e) => cambiar("categoria", e.target.value)}
                placeholder="Ej: Secos, Lácteos"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">
                Marca o proveedor
              </label>
              <input
                className={claseCampo}
                value={form.marca_proveedor}
                onChange={(e) => cambiar("marca_proveedor", e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Precio de compra (S/) *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={form.precio_compra}
                onChange={(e) => cambiar("precio_compra", e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Cantidad comprada *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={form.cantidad_comprada}
                onChange={(e) => cambiar("cantidad_comprada", e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Unidad de compra *
              </label>
              <select
                className={claseCampo}
                value={form.unidad_compra}
                onChange={(e) => cambiar("unidad_compra", e.target.value)}
              >
                {UNIDADES.map((u) => (
                  <option key={u.valor} value={u.valor}>
                    {u.texto}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Cantidad neta aprovechable (opcional)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={form.cantidad_neta}
                onChange={(e) => cambiar("cantidad_neta", e.target.value)}
                placeholder="Misma unidad de compra"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Stock actual en {UNIDAD_BASE[form.unidad_compra]} (opcional)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={form.stock_actual}
                onChange={(e) => cambiar("stock_actual", e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Stock mínimo en {UNIDAD_BASE[form.unidad_compra]} (opcional)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={form.stock_minimo}
                onChange={(e) => cambiar("stock_minimo", e.target.value)}
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-sm font-medium mb-1">
                Observaciones
              </label>
              <textarea
                className={claseCampo}
                value={form.observaciones}
                onChange={(e) => cambiar("observaciones", e.target.value)}
              />
            </div>
          </div>

          <p className="text-xs text-gray-500">
            Para registrar compras, mermas o producción usa la sección{" "}
            <Link to="/inventario" className="text-pink-600 underline">
              Inventario
            </Link>
            : así cada cambio de stock queda en el historial.
          </p>

          {costoPrevio !== null && (
            <p className="text-sm bg-pink-50 border border-pink-200 rounded p-3">
              Costo calculado:{" "}
              <strong>
                {costoFmt(costoPrevio)} por {UNIDAD_BASE[form.unidad_compra]}
              </strong>
            </p>
          )}

          {errorForm && <p className="text-sm text-red-600">{errorForm}</p>}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={guardando}
              className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
            >
              {guardando ? "Guardando..." : "Guardar"}
            </button>
            <button
              type="button"
              onClick={cerrarFormulario}
              className="border px-4 py-2 rounded"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input
          className="border p-2 rounded w-full sm:max-w-xs"
          placeholder="Buscar por nombre o marca"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <select
          className="border p-2 rounded w-full sm:max-w-xs"
          value={categoriaFiltro}
          onChange={(e) => setCategoriaFiltro(e.target.value)}
        >
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Insumo</th>
              <th className="p-3">Categoría</th>
              <th className="p-3">Compra</th>
              <th className="p-3">Costo unitario</th>
              <th className="p-3">Precio actualizado</th>
              <th className="p-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={6}>
                  No hay insumos para mostrar.
                </td>
              </tr>
            )}
            {filtrados.map((i) => {
              const stockBajo =
                i.stock_actual !== null &&
                i.stock_minimo !== null &&
                i.stock_actual <= i.stock_minimo;
              return (
                <tr key={i.id} className="border-t">
                  <td className="p-3">
                    <div className="font-medium">{i.nombre}</div>
                    {i.marca_proveedor && (
                      <div className="text-gray-500">{i.marca_proveedor}</div>
                    )}
                    {stockBajo && (
                      <span className="inline-block mt-1 text-xs bg-red-100 text-red-700 rounded px-2 py-0.5">
                        Stock bajo
                      </span>
                    )}
                  </td>
                  <td className="p-3">{i.categoria ?? "-"}</td>
                  <td className="p-3 whitespace-nowrap">
                    {dinero(i.precio_compra)} / {i.cantidad_comprada}{" "}
                    {i.unidad_compra}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {costoFmt(i.costo_unitario)} / {i.unidad_base}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {new Date(i.precio_actualizado_en).toLocaleDateString(
                      "es-PE"
                    )}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <button
                      onClick={() => editar(i)}
                      className="text-pink-600 mr-4"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => eliminar(i)}
                      className="text-red-600"
                    >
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
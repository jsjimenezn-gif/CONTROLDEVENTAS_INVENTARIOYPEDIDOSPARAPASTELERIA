import { FormEvent, useMemo, useState } from "react";
import { useAdicionales } from "../hooks/useAdicionales";
import {
  actualizarAdicional,
  archivarAdicional,
  crearAdicional,
} from "../services/adicionalService";
import { Adicional, AdicionalDatos } from "../types/adicional";
import { aNumero, dinero } from "../utils/formato";
import { gananciaUnitaria, margenBrutoPct } from "../utils/margenes";
import { AvisoFlotante } from "../components/ui";

interface FormState {
  nombre: string;
  categoria: string;
  costo_unitario: string;
  precio_cliente: string;
  observaciones: string;
}

const VACIO: FormState = {
  nombre: "",
  categoria: "",
  costo_unitario: "",
  precio_cliente: "",
  observaciones: "",
};

const claseCampo = "border p-2 rounded w-full";

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

export default function Adicionales() {
  const { adicionales, loading, error, recargar } = useAdicionales();

  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(VACIO);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return adicionales.filter(
      (a) =>
        !q ||
        a.nombre.toLowerCase().includes(q) ||
        (a.categoria ?? "").toLowerCase().includes(q)
    );
  }, [adicionales, busqueda]);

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

  function editar(a: Adicional) {
    setEditandoId(a.id);
    setForm({
      nombre: a.nombre,
      categoria: a.categoria ?? "",
      costo_unitario: String(a.costo_unitario),
      precio_cliente: String(a.precio_cliente),
      observaciones: a.observaciones ?? "",
    });
    setErrorForm(null);
    setMensaje(null);
    setMostrarForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setErrorForm(null);

    const costo = aNumero(form.costo_unitario);
    const precio = aNumero(form.precio_cliente);

    if (!form.nombre.trim()) {
      setErrorForm("Escribe el nombre del adicional.");
      return;
    }
    if (costo === null || costo < 0) {
      setErrorForm("El costo por unidad debe ser un número igual o mayor a 0.");
      return;
    }
    if (precio === null || precio < 0) {
      setErrorForm(
        "El precio cobrado al cliente debe ser un número igual o mayor a 0."
      );
      return;
    }

    const datos: AdicionalDatos = {
      nombre: form.nombre.trim(),
      categoria: form.categoria.trim() || null,
      costo_unitario: costo,
      precio_cliente: precio,
      observaciones: form.observaciones.trim() || null,
    };

    try {
      setGuardando(true);
      if (editandoId) {
        await actualizarAdicional(editandoId, datos);
      } else {
        await crearAdicional(datos);
      }
      await recargar();
      cerrarFormulario();
      setMensaje("Adicional guardado correctamente.");
    } catch (err) {
      setErrorForm("No se pudo guardar: " + mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(a: Adicional) {
    const ok = window.confirm(
      `¿Eliminar "${a.nombre}"? Dejará de aparecer en el catálogo.`
    );
    if (!ok) {
      return;
    }
    try {
      await archivarAdicional(a.id);
      await recargar();
      setMensaje("Adicional eliminado.");
    } catch (err) {
      setMensaje("No se pudo eliminar: " + mensajeDeError(err));
    }
  }

  const costoForm = aNumero(form.costo_unitario);
  const precioForm = aNumero(form.precio_cliente);
  const hayVistaPrevia =
    costoForm !== null && precioForm !== null && precioForm > 0;

  if (loading) {
    return <h2 className="p-6">Cargando adicionales...</h2>;
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6 gap-4">
        <h1 className="text-3xl font-bold">Adicionales</h1>
        <button
          onClick={nuevo}
          className="bg-pink-600 text-white px-4 py-2 rounded-lg hover:bg-pink-700"
        >
          + Nuevo adicional
        </button>
      </div>

      {error && (
        <p className="mb-4 text-red-600">
          No se pudieron cargar los adicionales: {error}
        </p>
      )}
      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} />

      {mostrarForm && (
        <form
          onSubmit={guardar}
          className="bg-white p-6 rounded-lg shadow mb-6 space-y-4"
        >
          <h2 className="text-xl font-bold">
            {editandoId ? "Editar adicional" : "Nuevo adicional"}
          </h2>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Nombre *</label>
              <input
                className={claseCampo}
                value={form.nombre}
                onChange={(e) => cambiar("nombre", e.target.value)}
                placeholder="Ej: Velas, Caja, Topper personalizado"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Categoría</label>
              <input
                className={claseCampo}
                value={form.categoria}
                onChange={(e) => cambiar("categoria", e.target.value)}
                placeholder="Ej: Decoración, Empaque"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Costo por unidad (S/) *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={form.costo_unitario}
                onChange={(e) => cambiar("costo_unitario", e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Precio cobrado al cliente por unidad (S/) *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={form.precio_cliente}
                onChange={(e) => cambiar("precio_cliente", e.target.value)}
              />
            </div>
            <div className="md:col-span-2">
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

          {hayVistaPrevia && (
            <p className="text-sm bg-pink-50 border border-pink-200 rounded p-3">
              Ganancia por unidad:{" "}
              <strong>
                {dinero(gananciaUnitaria(precioForm as number, costoForm as number))}
              </strong>{" "}
              (margen{" "}
              <strong>
                {margenBrutoPct(precioForm as number, costoForm as number)
                  ?.toDecimalPlaces(1)
                  .toString()}{" "}
                %
              </strong>
              )
              {(precioForm as number) < (costoForm as number) && (
                <span className="text-red-600">
                  {" "}
                  — El precio es menor que el costo: perderías dinero.
                </span>
              )}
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

      <div className="mb-4">
        <input
          className="border p-2 rounded w-full sm:max-w-xs"
          placeholder="Buscar por nombre o categoría"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Adicional</th>
              <th className="p-3">Categoría</th>
              <th className="p-3">Costo</th>
              <th className="p-3">Precio al cliente</th>
              <th className="p-3">Ganancia</th>
              <th className="p-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={6}>
                  No hay adicionales para mostrar.
                </td>
              </tr>
            )}
            {filtrados.map((a) => (
              <tr key={a.id} className="border-t">
                <td className="p-3">
                  <div className="font-medium">{a.nombre}</div>
                  {a.observaciones && (
                    <div className="text-gray-500">{a.observaciones}</div>
                  )}
                </td>
                <td className="p-3">{a.categoria ?? "-"}</td>
                <td className="p-3 whitespace-nowrap">
                  {dinero(a.costo_unitario)}
                </td>
                <td className="p-3 whitespace-nowrap">
                  {dinero(a.precio_cliente)}
                </td>
                <td className="p-3 whitespace-nowrap">
                  {dinero(gananciaUnitaria(a.precio_cliente, a.costo_unitario))}
                </td>
                <td className="p-3 whitespace-nowrap">
                  <button
                    onClick={() => editar(a)}
                    className="text-pink-600 mr-4"
                  >
                    Editar
                  </button>
                  <button onClick={() => eliminar(a)} className="text-red-600">
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
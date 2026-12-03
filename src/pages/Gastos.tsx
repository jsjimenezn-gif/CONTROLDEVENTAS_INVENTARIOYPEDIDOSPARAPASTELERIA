import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { useConfiguracion } from "../context/ConfiguracionContext";
import {
  actualizarGasto,
  anularGasto,
  crearGasto,
  obtenerGastos,
} from "../services/gastoService";
import { Gasto, GastoDatos } from "../types/gasto";
import { formatoFecha, hoyISO } from "../utils/fechas";
import { aNumero, dinero } from "../utils/formato";
import { gastosPorCategoria, totalGastos } from "../utils/gastos";
import { inicioMesISO } from "../utils/periodos";
import { AvisoFlotante } from "../components/ui";

interface FormState {
  fecha: string;
  categoria: string;
  descripcion: string;
  monto: string;
  metodo: string;
  proveedor: string;
  observaciones: string;
}

const CATEGORIAS_SUGERIDAS = [
  "Alquiler",
  "Luz",
  "Agua",
  "Gas",
  "Internet y teléfono",
  "Publicidad",
  "Transporte",
  "Sueldos",
  "Mantenimiento",
  "Empaques generales",
  "Impuestos y tasas",
  "Otros",
];

const claseCampo = "border p-2 rounded w-full";

function formVacio(): FormState {
  return {
    fecha: hoyISO(),
    categoria: "",
    descripcion: "",
    monto: "",
    metodo: "",
    proveedor: "",
    observaciones: "",
  };
}

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

export default function Gastos() {
  const { config } = useConfiguracion();
  const hoy = hoyISO();
  const mes = inicioMesISO(hoy);

  const [desde, setDesde] = useState(mes);
  const [hasta, setHasta] = useState(hoy);
  const [aplicado, setAplicado] = useState({ desde: mes, hasta: hoy });
  const [errorFechas, setErrorFechas] = useState<string | null>(null);

  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const [categoriaFiltro, setCategoriaFiltro] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [verAnulados, setVerAnulados] = useState(false);

  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(formVacio());
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setError(null);
      setGastos(await obtenerGastos(aplicado.desde, aplicado.hasta));
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setLoading(false);
    }
  }, [aplicado]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const categorias = useMemo(() => {
    const existentes = gastos.map((g) => g.categoria);
    const todas = CATEGORIAS_SUGERIDAS.concat(existentes);
    const unicas: string[] = [];
    todas.forEach((c) => {
      if (!unicas.some((u) => u.toLowerCase() === c.toLowerCase())) {
        unicas.push(c);
      }
    });
    return unicas.sort();
  }, [gastos]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return gastos.filter((g) => {
      if (g.anulado && !verAnulados) {
        return false;
      }
      if (
        categoriaFiltro &&
        g.categoria.toLowerCase() !== categoriaFiltro.toLowerCase()
      ) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        g.descripcion.toLowerCase().includes(q) ||
        g.categoria.toLowerCase().includes(q) ||
        (g.proveedor ?? "").toLowerCase().includes(q)
      );
    });
  }, [gastos, categoriaFiltro, busqueda, verAnulados]);

  const vigentes = filtrados.filter((g) => !g.anulado);
  const total = totalGastos(vigentes);
  const porCategoria = gastosPorCategoria(vigentes);

  function cambiar(campo: keyof FormState, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor } as FormState));
  }

  function aplicarFechas(e: FormEvent) {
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

  function nuevo() {
    setEditandoId(null);
    setForm(formVacio());
    setErrorForm(null);
    setMensaje(null);
    setMostrarForm(true);
  }

  function cerrarFormulario() {
    setMostrarForm(false);
    setEditandoId(null);
    setForm(formVacio());
    setErrorForm(null);
  }

  function editar(g: Gasto) {
    setEditandoId(g.id);
    setForm({
      fecha: g.fecha,
      categoria: g.categoria,
      descripcion: g.descripcion,
      monto: String(g.monto),
      metodo: g.metodo ?? "",
      proveedor: g.proveedor ?? "",
      observaciones: g.observaciones ?? "",
    });
    setErrorForm(null);
    setMensaje(null);
    setMostrarForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setErrorForm(null);

    const monto = aNumero(form.monto);
    if (!form.fecha) {
      setErrorForm("Indica la fecha del gasto.");
      return;
    }
    if (!form.categoria.trim()) {
      setErrorForm("Escribe o elige una categoría.");
      return;
    }
    if (!form.descripcion.trim()) {
      setErrorForm("Escribe una descripción.");
      return;
    }
    if (monto === null || monto <= 0) {
      setErrorForm("El monto debe ser mayor a 0.");
      return;
    }
    if (new Decimal(monto).decimalPlaces() > 2) {
      setErrorForm("El monto no puede tener más de 2 decimales.");
      return;
    }

    const datos: GastoDatos = {
      fecha: form.fecha,
      categoria: form.categoria.trim(),
      descripcion: form.descripcion.trim(),
      monto,
      metodo: form.metodo || null,
      proveedor: form.proveedor.trim() || null,
      observaciones: form.observaciones.trim() || null,
    };

    try {
      setGuardando(true);
      if (editandoId) {
        await actualizarGasto(editandoId, datos);
      } else {
        await crearGasto(datos);
      }
      await cargar();
      cerrarFormulario();
      setMensaje("Gasto guardado correctamente.");
    } catch (err) {
      setErrorForm("No se pudo guardar: " + mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function anular(g: Gasto) {
    const motivo = window.prompt(
      `Motivo para anular el gasto "${g.descripcion}" (${dinero(g.monto)}):`
    );
    if (motivo === null) {
      return;
    }
    if (!motivo.trim()) {
      setMensaje("Escribe el motivo de la anulación.");
      return;
    }
    try {
      await anularGasto(g.id, motivo.trim());
      await cargar();
      setMensaje("Gasto anulado.");
    } catch (err) {
      setMensaje("No se pudo anular: " + mensajeDeError(err));
    }
  }

  if (loading) {
    return <h2 className="p-6">Cargando gastos...</h2>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center gap-4">
        <h1 className="text-3xl font-bold">Gastos</h1>
        <button
          onClick={nuevo}
          className="bg-pink-600 text-white px-4 py-2 rounded-lg hover:bg-pink-700"
        >
          + Nuevo gasto
        </button>
      </div>

      <p className="bg-yellow-50 border border-yellow-300 text-yellow-800 rounded p-3 text-sm">
        Registra aquí solo lo que no incluiste en tus recetas (alquiler,
        publicidad, sueldos fijos, etc.). La mano de obra, la electricidad, el
        gas y el agua que ya pusiste en las recetas se descuentan como costo de
        producción: si también los registras aquí, se contarían dos veces.
      </p>

      {error && (
        <p className="text-red-600">No se pudieron cargar los gastos: {error}</p>
      )}
      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} />

      {mostrarForm && (
        <form
          onSubmit={guardar}
          className="bg-white p-6 rounded-lg shadow space-y-4"
        >
          <h2 className="text-xl font-bold">
            {editandoId ? "Editar gasto" : "Nuevo gasto"}
          </h2>

          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Fecha *</label>
              <input
                type="date"
                className={claseCampo}
                value={form.fecha}
                onChange={(e) => cambiar("fecha", e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Categoría *
              </label>
              <input
                list="categorias-gasto"
                className={claseCampo}
                value={form.categoria}
                onChange={(e) => cambiar("categoria", e.target.value)}
                placeholder="Elige o escribe una"
              />
              <datalist id="categorias-gasto">
                {categorias.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Monto (S/) *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={form.monto}
                onChange={(e) => cambiar("monto", e.target.value)}
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-sm font-medium mb-1">
                Descripción *
              </label>
              <input
                className={claseCampo}
                value={form.descripcion}
                onChange={(e) => cambiar("descripcion", e.target.value)}
                placeholder="Ej: Alquiler del local de noviembre"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Método de pago
              </label>
              <select
                className={claseCampo}
                value={form.metodo}
                onChange={(e) => cambiar("metodo", e.target.value)}
              >
                <option value="">Sin indicar</option>
                {(config ? config.metodos_pago : []).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">
                Proveedor (opcional)
              </label>
              <input
                className={claseCampo}
                value={form.proveedor}
                onChange={(e) => cambiar("proveedor", e.target.value)}
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-sm font-medium mb-1">
                Observaciones
              </label>
              <textarea
                rows={2}
                className={claseCampo}
                value={form.observaciones}
                onChange={(e) => cambiar("observaciones", e.target.value)}
              />
            </div>
          </div>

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

      <form
        onSubmit={aplicarFechas}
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
          Aplicar fechas
        </button>
        <div>
          <label className="block text-xs text-gray-500">Categoría</label>
          <select
            className="border p-2 rounded"
            value={categoriaFiltro}
            onChange={(e) => setCategoriaFiltro(e.target.value)}
          >
            <option value="">Todas</option>
            {categorias.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <input
          className="border p-2 rounded"
          placeholder="Buscar..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={verAnulados}
            onChange={(e) => setVerAnulados(e.target.checked)}
          />
          Mostrar anulados
        </label>
        {errorFechas && (
          <p className="text-sm text-red-600 w-full">{errorFechas}</p>
        )}
      </form>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="bg-pink-50 border border-pink-200 rounded-lg p-4">
          <p className="text-sm text-gray-600">
            Total de gastos ({formatoFecha(aplicado.desde)} al{" "}
            {formatoFecha(aplicado.hasta)})
          </p>
          <p className="text-2xl font-bold">{dinero(total)}</p>
          <p className="text-xs text-gray-500">
            {vigentes.length} gasto(s) vigente(s)
          </p>
        </div>
        <div className="bg-white rounded-lg shadow p-4 lg:col-span-2">
          <h2 className="font-bold mb-2">Por categoría</h2>
          {porCategoria.length === 0 ? (
            <p className="text-sm text-gray-500">Sin gastos en el período.</p>
          ) : (
            <ul className="text-sm grid sm:grid-cols-2 gap-x-6 gap-y-1">
              {porCategoria.map((c) => (
                <li key={c.categoria} className="flex justify-between">
                  <span>{c.categoria}</span>
                  <strong>{dinero(c.total)}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Fecha</th>
              <th className="p-3">Categoría</th>
              <th className="p-3">Descripción</th>
              <th className="p-3">Proveedor</th>
              <th className="p-3">Método</th>
              <th className="p-3">Monto</th>
              <th className="p-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={7}>
                  No hay gastos para mostrar.
                </td>
              </tr>
            )}
            {filtrados.map((g) => (
              <tr
                key={g.id}
                className={"border-t " + (g.anulado ? "text-gray-400" : "")}
              >
                <td className="p-3 whitespace-nowrap">{formatoFecha(g.fecha)}</td>
                <td className="p-3">{g.categoria}</td>
                <td className="p-3">
                  <div className={g.anulado ? "line-through" : ""}>
                    {g.descripcion}
                  </div>
                  {g.observaciones && (
                    <div className="text-gray-500 text-xs">{g.observaciones}</div>
                  )}
                  {g.anulado && (
                    <div className="text-xs">
                      Anulado: {g.anulado_motivo ?? "-"}
                    </div>
                  )}
                </td>
                <td className="p-3">{g.proveedor ?? "-"}</td>
                <td className="p-3">{g.metodo ?? "-"}</td>
                <td
                  className={
                    "p-3 whitespace-nowrap " + (g.anulado ? "line-through" : "")
                  }
                >
                  {dinero(g.monto)}
                </td>
                <td className="p-3 whitespace-nowrap">
                  {!g.anulado && (
                    <>
                      <button
                        onClick={() => editar(g)}
                        className="text-pink-600 mr-4"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => anular(g)}
                        className="text-red-600"
                      >
                        Anular
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
import { FormEvent, Fragment, useEffect, useMemo, useState } from "react";
import BotonWhatsApp from "../components/BotonWhatsApp";
import { mensajes } from "../utils/whatsapp";
import Decimal from "decimal.js";
import { useClientes } from "../hooks/useClientes";
import {
  actualizarCliente,
  archivarCliente,
  crearCliente,
} from "../services/clienteService";
import {
  HistorialClienteDatos,
  obtenerHistorialCliente,
  obtenerSaldosPorCliente,
} from "../services/historialClienteService";
import { Cliente, ClienteDatos } from "../types/cliente";
import { formatoFecha } from "../utils/fechas";
import { dinero } from "../utils/formato";
import { AvisoFlotante } from "../components/ui";

interface FormState {
  nombre: string;
  telefono: string;
  correo: string;
  direccion_entrega: string;
  observaciones: string;
}

const VACIO: FormState = {
  nombre: "",
  telefono: "",
  correo: "",
  direccion_entrega: "",
  observaciones: "",
};

const claseCampo = "border p-2 rounded w-full";

const ETIQ_PEDIDO: Record<string, string> = {
  pendiente: "Pendiente",
  en_preparacion: "En preparación",
  entregado: "Entregado",
};

const ETIQ_PAGO: Record<string, string> = {
  pendiente: "Pendiente",
  parcial: "Pago parcial",
  pagado: "Pagado",
};

const ETIQ_COT: Record<string, string> = {
  borrador: "Borrador",
  enviada: "Enviada",
  aceptada: "Aceptada",
  rechazada: "Rechazada",
  vencida: "Vencida",
};

function soloDigitos(texto: string): string {
  return texto.replace(/\D/g, "");
}

function mensajeDeError(err: unknown): string {
  const e = err as { message?: string; code?: string };
  if (e?.code === "23505") {
    return "Ya existe un cliente con ese teléfono.";
  }
  return e?.message ?? "error desconocido";
}

function HistorialCliente({ clienteId }: { clienteId: string }) {
  const [datos, setDatos] = useState<HistorialClienteDatos | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    obtenerHistorialCliente(clienteId)
      .then((d) => {
        if (activo) {
          setDatos(d);
        }
      })
      .catch((err) => {
        if (activo) {
          setError(mensajeDeError(err));
        }
      });
    return () => {
      activo = false;
    };
  }, [clienteId]);

  if (error) {
    return <p className="text-red-600 text-sm">No se pudo cargar: {error}</p>;
  }
  if (!datos) {
    return <p className="text-sm text-gray-500">Cargando historial...</p>;
  }

  const activas = datos.ventas.filter((v) => v.estado_venta === "activa");
  const totalComprado = activas.reduce(
    (acc, v) => acc.plus(v.total),
    new Decimal(0)
  );
  const saldo = activas.reduce((acc, v) => acc.plus(v.saldo), new Decimal(0));
  const pendientes = activas.filter((v) => v.estado_pedido !== "entregado");

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-4 gap-3">
        <div className="bg-white rounded p-3 shadow-sm">
          <p className="text-xs text-gray-500">Total comprado</p>
          <p className="font-bold">{dinero(totalComprado)}</p>
          <p className="text-xs text-gray-500">{activas.length} venta(s)</p>
        </div>
        <div className="bg-white rounded p-3 shadow-sm">
          <p className="text-xs text-gray-500">Saldo pendiente</p>
          <p className={"font-bold " + (saldo.gt(0) ? "text-red-600" : "")}>
            {dinero(saldo)}
          </p>
        </div>
        <div className="bg-white rounded p-3 shadow-sm">
          <p className="text-xs text-gray-500">Pedidos pendientes</p>
          <p className="font-bold">{pendientes.length}</p>
        </div>
        <div className="bg-white rounded p-3 shadow-sm">
          <p className="text-xs text-gray-500">Cotizaciones</p>
          <p className="font-bold">{datos.cotizaciones.length}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div>
          <h3 className="font-bold mb-1">Historial de compras</h3>
          {datos.ventas.length === 0 ? (
            <p className="text-sm text-gray-500">Aún no tiene compras.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-gray-600 text-left">
                <tr>
                  <th className="py-1">Venta</th>
                  <th className="py-1">Total</th>
                  <th className="py-1">Saldo</th>
                  <th className="py-1">Estado</th>
                </tr>
              </thead>
              <tbody>
                {datos.ventas.map((v) => (
                  <tr
                    key={v.id}
                    className={
                      "border-t " +
                      (v.estado_venta === "anulada" ? "text-gray-400" : "")
                    }
                  >
                    <td className="py-1 whitespace-nowrap">
                      {v.numero}
                      <div className="text-xs text-gray-500">
                        {formatoFecha(v.fecha_venta)}
                      </div>
                    </td>
                    <td className="py-1">{dinero(v.total)}</td>
                    <td className="py-1">{dinero(v.saldo)}</td>
                    <td className="py-1 text-xs">
                      {v.estado_venta === "anulada"
                        ? "Anulada"
                        : `${ETIQ_PAGO[v.estado_pago] ?? v.estado_pago} / ${
                            ETIQ_PEDIDO[v.estado_pedido] ?? v.estado_pedido
                          }`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div>
          <h3 className="font-bold mb-1">Cotizaciones anteriores</h3>
          {datos.cotizaciones.length === 0 ? (
            <p className="text-sm text-gray-500">Aún no tiene cotizaciones.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-gray-600 text-left">
                <tr>
                  <th className="py-1">Cotización</th>
                  <th className="py-1">Total</th>
                  <th className="py-1">Estado</th>
                </tr>
              </thead>
              <tbody>
                {datos.cotizaciones.map((c) => (
                  <tr key={c.id} className="border-t">
                    <td className="py-1 whitespace-nowrap">
                      {c.numero}
                      <div className="text-xs text-gray-500">
                        {formatoFecha(c.fecha_emision)}
                      </div>
                    </td>
                    <td className="py-1">{dinero(c.total)}</td>
                    <td className="py-1 text-xs">
                      {ETIQ_COT[c.estado] ?? c.estado}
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

export default function Clientes() {
  const { clientes, loading, error, recargar } = useClientes();

  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(VACIO);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [saldos, setSaldos] = useState<Record<string, number>>({});

  useEffect(() => {
    obtenerSaldosPorCliente()
      .then(setSaldos)
      .catch(() => setSaldos({}));
  }, [clientes]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const qDigitos = soloDigitos(q);
    if (!q) {
      return clientes;
    }
    return clientes.filter(
      (c) =>
        c.nombre.toLowerCase().includes(q) ||
        (qDigitos !== "" && soloDigitos(c.telefono).includes(qDigitos)) ||
        (c.correo ?? "").toLowerCase().includes(q)
    );
  }, [clientes, busqueda]);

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

  function editar(c: Cliente) {
    setEditandoId(c.id);
    setForm({
      nombre: c.nombre,
      telefono: c.telefono,
      correo: c.correo ?? "",
      direccion_entrega: c.direccion_entrega ?? "",
      observaciones: c.observaciones ?? "",
    });
    setErrorForm(null);
    setMensaje(null);
    setMostrarForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setErrorForm(null);

    const nombre = form.nombre.trim();
    const telefono = form.telefono.trim();
    const correo = form.correo.trim();

    if (!nombre) {
      setErrorForm("Escribe el nombre del cliente.");
      return;
    }
    if (soloDigitos(telefono).length < 7) {
      setErrorForm("Escribe un teléfono válido (al menos 7 dígitos).");
      return;
    }
    if (correo !== "" && !/^\S+@\S+\.\S+$/.test(correo)) {
      setErrorForm("El correo electrónico no parece válido.");
      return;
    }

    const mismoTelefono = clientes.find(
      (c) =>
        c.id !== editandoId &&
        soloDigitos(c.telefono) === soloDigitos(telefono)
    );
    if (mismoTelefono) {
      setErrorForm(
        `Ya existe un cliente con ese teléfono: ${mismoTelefono.nombre}.`
      );
      return;
    }

    const mismoNombre = clientes.find(
      (c) =>
        c.id !== editandoId &&
        c.nombre.trim().toLowerCase() === nombre.toLowerCase()
    );
    if (
      mismoNombre &&
      !window.confirm(
        `Ya existe un cliente llamado "${mismoNombre.nombre}" con otro teléfono. ¿Crear otro de todos modos?`
      )
    ) {
      return;
    }

    const datos: ClienteDatos = {
      nombre,
      telefono,
      correo: correo || null,
      direccion_entrega: form.direccion_entrega.trim() || null,
      observaciones: form.observaciones.trim() || null,
    };

    try {
      setGuardando(true);
      if (editandoId) {
        await actualizarCliente(editandoId, datos);
      } else {
        await crearCliente(datos);
      }
      await recargar();
      cerrarFormulario();
      setMensaje("Cliente guardado correctamente.");
    } catch (err) {
      setErrorForm("No se pudo guardar: " + mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(c: Cliente) {
    const ok = window.confirm(
      `¿Eliminar a "${c.nombre}"? Dejará de aparecer en la lista, pero se conserva su historial.`
    );
    if (!ok) {
      return;
    }
    try {
      await archivarCliente(c.id);
      await recargar();
      setMensaje("Cliente eliminado.");
    } catch (err) {
      setMensaje("No se pudo eliminar: " + mensajeDeError(err));
    }
  }

  if (loading) {
    return <h2 className="p-6">Cargando clientes...</h2>;
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6 gap-4">
        <h1 className="text-3xl font-bold">Clientes</h1>
        <button
          onClick={nuevo}
          className="bg-pink-600 text-white px-4 py-2 rounded-lg hover:bg-pink-700"
        >
          + Nuevo cliente
        </button>
      </div>

      {error && (
        <p className="mb-4 text-red-600">
          No se pudieron cargar los clientes: {error}
        </p>
      )}
      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} />

      {mostrarForm && (
        <form
          onSubmit={guardar}
          className="bg-white p-6 rounded-lg shadow mb-6 space-y-4"
        >
          <h2 className="text-xl font-bold">
            {editandoId ? "Editar cliente" : "Nuevo cliente"}
          </h2>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Nombre *</label>
              <input
                className={claseCampo}
                value={form.nombre}
                onChange={(e) => cambiar("nombre", e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Teléfono *
              </label>
              <input
                type="tel"
                className={claseCampo}
                value={form.telefono}
                onChange={(e) => cambiar("telefono", e.target.value)}
                placeholder="999 999 999"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Correo electrónico
              </label>
              <input
                type="email"
                className={claseCampo}
                value={form.correo}
                onChange={(e) => cambiar("correo", e.target.value)}
                placeholder="Opcional"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Dirección de entrega
              </label>
              <input
                className={claseCampo}
                value={form.direccion_entrega}
                onChange={(e) => cambiar("direccion_entrega", e.target.value)}
                placeholder="Opcional"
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
          placeholder="Buscar por nombre o teléfono"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Cliente</th>
              <th className="p-3">Teléfono</th>
              <th className="p-3">Correo</th>
              <th className="p-3">Dirección de entrega</th>
              <th className="p-3">Saldo pendiente</th>
              <th className="p-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={6}>
                  No hay clientes para mostrar.
                </td>
              </tr>
            )}
            {filtrados.map((c) => {
              const abierto = detalleId === c.id;
              const saldo = saldos[c.id] ?? 0;
              return (
                <Fragment key={c.id}>
                  <tr className="border-t">
                    <td className="p-3">
                      <div className="font-medium">{c.nombre}</div>
                      {c.observaciones && (
                        <div className="text-gray-500">{c.observaciones}</div>
                      )}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        {c.telefono}
                        <BotonWhatsApp
                          telefono={c.telefono}
                          mensaje={(negocio) =>
                            saldo > 0
                              ? `${mensajes.saludo(c.nombre, negocio)}
Te escribimos por el saldo pendiente de ${dinero(saldo)}.`
                              : mensajes.saludo(c.nombre, negocio)
                          }
                        />
                      </span>
                    </td>
                    <td className="p-3">{c.correo ?? "-"}</td>
                    <td className="p-3">{c.direccion_entrega ?? "-"}</td>
                    <td
                      className={
                        "p-3 whitespace-nowrap " +
                        (saldo > 0 ? "text-red-600 font-medium" : "")
                      }
                    >
                      {dinero(saldo)}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <button
                        onClick={() => setDetalleId(abierto ? null : c.id)}
                        className="text-pink-600 mr-4"
                      >
                        {abierto ? "Ocultar historial" : "Ver historial"}
                      </button>
                      <button
                        onClick={() => editar(c)}
                        className="text-pink-600 mr-4"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => eliminar(c)}
                        className="text-red-600"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                  {abierto && (
                    <tr className="border-t bg-gray-50">
                      <td colSpan={6} className="p-4">
                        <HistorialCliente clienteId={c.id} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
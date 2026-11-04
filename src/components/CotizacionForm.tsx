import { FormEvent, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { useRecetas } from "../hooks/useRecetas";
import { useClientes } from "../hooks/useClientes";
import { useAdicionales } from "../hooks/useAdicionales";
import { useConfiguracion } from "../context/ConfiguracionContext";
import { crearCliente } from "../services/clienteService";
import { crearAdicional } from "../services/adicionalService";
import { guardarCotizacion } from "../services/cotizacionService";
import { Adicional } from "../types/adicional";
import { Cliente } from "../types/cliente";
import { Configuracion } from "../types/configuracion";
import {
  Cotizacion,
  CotizacionAdicionalDatos,
  CotizacionDatos,
  CotizacionItemDatos,
} from "../types/cotizacion";
import { Receta } from "../types/receta";
import { calcularCostosReceta } from "../utils/costos";
import {
  calcularTotalesCotizacion,
  TipoDescuento,
  totalLinea,
} from "../utils/cotizacion";
import { Escala, escalaAplicable, precioPorCantidad } from "../utils/escalas";
import { hoyISO, sumarDias } from "../utils/fechas";
import { aNumero, dinero } from "../utils/formato";

interface NuevoClienteForm {
  nombre: string;
  telefono: string;
  direccion: string;
}

interface ItemForm {
  clave: number;
  recetaId: string;
  descripcion: string;
  unidad: string;
  cantidad: string;
  precioManual: string;
  costoGuardado: number;
}

interface AdicionalForm {
  clave: number;
  adicionalId: string | null;
  nombre: string;
  cantidad: string;
  costo: string;
  precio: string;
  guardado: boolean;
}

const claseCampo = "border p-2 rounded w-full";

function claveNueva(): number {
  return Date.now() + Math.random();
}

function soloDigitos(texto: string): string {
  return texto.replace(/\D/g, "");
}

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

function escalasDeReceta(r: Receta): Escala[] {
  return (r.receta_precios ?? []).map((p) => ({
    etiqueta: p.etiqueta,
    cantidad_minima: p.cantidad_minima,
    precio_unitario: p.precio_unitario,
  }));
}

// Precio según la cantidad, redondeado a centavos
function precioAutomatico(r: Receta, cantidad: number): number | null {
  const p = precioPorCantidad(
    r.precio_venta_unidad,
    escalasDeReceta(r),
    cantidad
  );
  return p === null ? null : new Decimal(p).toDecimalPlaces(2).toNumber();
}

function costoUnitarioReceta(r: Receta): number | null {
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
  return costo ? costo.toNumber() : null;
}

function itemsIniciales(c: Cotizacion | null, recetas: Receta[]): ItemForm[] {
  if (!c) {
    return [];
  }
  return [...c.cotizacion_items]
    .sort((a, b) => a.orden - b.orden)
    .map((it) => {
      const receta = recetas.find((r) => r.id === it.receta_id) ?? null;
      let precioManual = String(it.precio_unitario);
      if (receta) {
        const auto = precioAutomatico(receta, it.cantidad);
        if (auto !== null && auto === it.precio_unitario) {
          precioManual = "";
        }
      }
      return {
        clave: claveNueva(),
        recetaId: it.receta_id ?? "",
        descripcion: it.descripcion,
        unidad: it.unidad ?? "",
        cantidad: String(it.cantidad),
        precioManual,
        costoGuardado: it.costo_unitario,
      };
    });
}

function adicionalesIniciales(c: Cotizacion | null): AdicionalForm[] {
  if (!c) {
    return [];
  }
  return [...c.cotizacion_adicionales]
    .sort((a, b) => a.orden - b.orden)
    .map((a) => ({
      clave: claveNueva(),
      adicionalId: a.adicional_id,
      nombre: a.nombre,
      cantidad: String(a.cantidad),
      costo: String(a.costo_unitario),
      precio: String(a.precio_unitario),
      guardado: a.adicional_id !== null,
    }));
}

interface Props {
  cotizacion: Cotizacion | null;
  onGuardado: (mensaje: string) => void;
  onCancelar: () => void;
}

export default function CotizacionForm({
  cotizacion,
  onGuardado,
  onCancelar,
}: Props) {
  const { recetas, loading: cargandoRecetas } = useRecetas();
  const {
    clientes,
    loading: cargandoClientes,
    recargar: recargarClientes,
  } = useClientes();
  const {
    adicionales: catalogo,
    loading: cargandoCatalogo,
    recargar: recargarCatalogo,
  } = useAdicionales();
  const { config, cargando: cargandoConfig } = useConfiguracion();

  if (cargandoRecetas || cargandoClientes || cargandoCatalogo || cargandoConfig) {
    return <p className="p-4">Cargando formulario...</p>;
  }

  if (!config) {
    return (
      <p className="p-4 text-red-600">
        No se pudo cargar la configuración de la empresa.
      </p>
    );
  }

  return (
    <Formulario
      cotizacion={cotizacion}
      recetas={recetas}
      clientes={clientes}
      catalogo={catalogo}
      config={config}
      recargarClientes={recargarClientes}
      recargarCatalogo={recargarCatalogo}
      onGuardado={onGuardado}
      onCancelar={onCancelar}
    />
  );
}

interface FormularioProps extends Props {
  recetas: Receta[];
  clientes: Cliente[];
  catalogo: Adicional[];
  config: Configuracion;
  recargarClientes: () => Promise<void>;
  recargarCatalogo: () => Promise<void>;
}

function Formulario({
  cotizacion,
  recetas,
  clientes,
  catalogo,
  config,
  recargarClientes,
  recargarCatalogo,
  onGuardado,
  onCancelar,
}: FormularioProps) {
  const [clienteId, setClienteId] = useState(cotizacion?.cliente_id ?? "");
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [nuevoCliente, setNuevoCliente] = useState<NuevoClienteForm | null>(
    null
  );
  const [guardandoCliente, setGuardandoCliente] = useState(false);

  const [items, setItems] = useState<ItemForm[]>(() =>
    itemsIniciales(cotizacion, recetas)
  );
  const [busquedaReceta, setBusquedaReceta] = useState("");

  const [adicionales, setAdicionales] = useState<AdicionalForm[]>(() =>
    adicionalesIniciales(cotizacion)
  );
  const [busquedaAdicional, setBusquedaAdicional] = useState("");

  const [descuentoTipo, setDescuentoTipo] = useState<TipoDescuento>(
    cotizacion?.descuento_tipo ?? "monto"
  );
  const [descuentoValor, setDescuentoValor] = useState(
    cotizacion ? String(cotizacion.descuento_valor) : "0"
  );
  const [entrega, setEntrega] = useState(
    cotizacion ? String(cotizacion.costo_entrega) : "0"
  );
  const [anticipo, setAnticipo] = useState(
    cotizacion
      ? String(cotizacion.anticipo_porcentaje)
      : String(config.anticipo_porcentaje)
  );

  const [fechaEmision, setFechaEmision] = useState(
    cotizacion?.fecha_emision ?? hoyISO()
  );
  const [fechaVencimiento, setFechaVencimiento] = useState(
    cotizacion?.fecha_vencimiento ?? sumarDias(hoyISO(), config.validez_dias)
  );
  const [vencTocado, setVencTocado] = useState(cotizacion !== null);
  const [tiempoPrep, setTiempoPrep] = useState(
    cotizacion?.tiempo_preparacion ?? ""
  );
  const [instrucciones, setInstrucciones] = useState(
    cotizacion?.instrucciones ?? ""
  );
  const [observaciones, setObservaciones] = useState(
    cotizacion?.observaciones ?? ""
  );
  const [condiciones, setCondiciones] = useState(
    cotizacion
      ? cotizacion.condiciones ?? ""
      : config.condiciones_comerciales ?? ""
  );

  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const impuestoPct = config.aplicar_impuestos ? config.impuesto_porcentaje : 0;

  const clienteSel = clientes.find((c) => c.id === clienteId) ?? null;
  const clienteNombre = clienteSel?.nombre ?? cotizacion?.cliente_nombre ?? "";
  const clienteTelefono =
    clienteSel?.telefono ?? cotizacion?.cliente_telefono ?? "";

  const resultadosClientes = useMemo(() => {
    const q = busquedaCliente.trim().toLowerCase();
    const qDigitos = soloDigitos(q);
    if (!q) {
      return [];
    }
    return clientes
      .filter(
        (c) =>
          c.nombre.toLowerCase().includes(q) ||
          (qDigitos !== "" && soloDigitos(c.telefono).includes(qDigitos))
      )
      .slice(0, 8);
  }, [clientes, busquedaCliente]);

  const resultadosRecetas = useMemo(() => {
    const q = busquedaReceta.trim().toLowerCase();
    if (!q) {
      return [];
    }
    return recetas
      .filter(
        (r) =>
          r.nombre.toLowerCase().includes(q) ||
          (r.categoria ?? "").toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [recetas, busquedaReceta]);

  const resultadosAdicionales = useMemo(() => {
    const q = busquedaAdicional.trim().toLowerCase();
    if (!q) {
      return [];
    }
    return catalogo
      .filter((a) => a.nombre.toLowerCase().includes(q))
      .slice(0, 8);
  }, [catalogo, busquedaAdicional]);

  // ---------- Cliente ----------
  function elegirCliente(c: Cliente) {
    setClienteId(c.id);
    setBusquedaCliente("");
    setError(null);
  }

  async function guardarClienteNuevo() {
    if (!nuevoCliente) {
      return;
    }
    setError(null);
    const nombre = nuevoCliente.nombre.trim();
    const telefono = nuevoCliente.telefono.trim();

    if (!nombre) {
      setError("Escribe el nombre del cliente.");
      return;
    }
    if (soloDigitos(telefono).length < 7) {
      setError("Escribe un teléfono válido (al menos 7 dígitos).");
      return;
    }
    const existente = clientes.find(
      (c) => soloDigitos(c.telefono) === soloDigitos(telefono)
    );
    if (existente) {
      setError(
        `Ya existe un cliente con ese teléfono: ${existente.nombre}. Búscalo en el cuadro de arriba.`
      );
      return;
    }

    try {
      setGuardandoCliente(true);
      const creado = await crearCliente({
        nombre,
        telefono,
        correo: null,
        direccion_entrega: nuevoCliente.direccion.trim() || null,
        observaciones: null,
      });
      await recargarClientes();
      setClienteId(creado.id);
      setNuevoCliente(null);
    } catch (err) {
      setError("No se pudo crear el cliente: " + mensajeDeError(err));
    } finally {
      setGuardandoCliente(false);
    }
  }

  // ---------- Productos ----------
  function agregarReceta(r: Receta) {
    setItems((prev) => [
      ...prev,
      {
        clave: claveNueva(),
        recetaId: r.id,
        descripcion: r.nombre,
        unidad: r.unidad_rendimiento,
        cantidad: "1",
        precioManual: "",
        costoGuardado: 0,
      },
    ]);
    setBusquedaReceta("");
    setError(null);
  }

  function cambiarItem(clave: number, cambios: Partial<ItemForm>) {
    setItems((prev) =>
      prev.map((i) => (i.clave === clave ? { ...i, ...cambios } : i))
    );
  }

  function quitarItem(clave: number) {
    setItems((prev) => prev.filter((i) => i.clave !== clave));
  }

  // ---------- Adicionales ----------
  function agregarDelCatalogo(a: Adicional) {
    setAdicionales((prev) => [
      ...prev,
      {
        clave: claveNueva(),
        adicionalId: a.id,
        nombre: a.nombre,
        cantidad: "1",
        costo: String(a.costo_unitario),
        precio: String(a.precio_cliente),
        guardado: true,
      },
    ]);
    setBusquedaAdicional("");
  }

  function agregarAdicionalNuevo() {
    setAdicionales((prev) => [
      ...prev,
      {
        clave: claveNueva(),
        adicionalId: null,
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
    setAviso(null);
    const costo = aNumero(a.costo);
    const precio = aNumero(a.precio);
    if (!a.nombre.trim()) {
      setAviso("Escribe el nombre del adicional antes de guardarlo en el catálogo.");
      return;
    }
    if (costo === null || costo < 0 || precio === null || precio < 0) {
      setAviso("Revisa el costo y el precio del adicional.");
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
      setAviso(`"${a.nombre.trim()}" se guardó en el catálogo.`);
    } catch (err) {
      setAviso("No se pudo guardar en el catálogo: " + mensajeDeError(err));
    }
  }

  // ---------- Fechas ----------
  function cambiarEmision(valor: string) {
    setFechaEmision(valor);
    if (!vencTocado && valor) {
      setFechaVencimiento(sumarDias(valor, config.validez_dias));
    }
  }

  // ---------- Cálculos ----------
  const itemsCalc = items.map((it) => {
    const receta = recetas.find((r) => r.id === it.recetaId) ?? null;
    const cantidad = aNumero(it.cantidad) ?? 0;
    const auto = receta ? precioAutomatico(receta, cantidad) : null;
    const manual = aNumero(it.precioManual);
    const precio = manual ?? auto;
    const costo = receta
      ? costoUnitarioReceta(receta) ?? it.costoGuardado
      : it.costoGuardado;
    const escala = receta
      ? escalaAplicable(escalasDeReceta(receta), cantidad)
      : null;
    let origen = "Sin precio definido";
    if (manual !== null) {
      origen = "Personalizado";
    } else if (escala) {
      origen = escala.etiqueta;
    } else if (auto !== null) {
      origen = "Por unidad";
    }
    return { it, receta, cantidad, auto, precio, costo, origen };
  });

  const adicionalesCalc = adicionales.map((a) => ({
    a,
    cantidad: aNumero(a.cantidad) ?? 0,
    costo: aNumero(a.costo) ?? 0,
    precio: aNumero(a.precio) ?? 0,
  }));

  const totales = calcularTotalesCotizacion({
    productos: itemsCalc.map((x) => ({
      cantidad: x.cantidad,
      precioUnitario: x.precio ?? 0,
      costoUnitario: x.costo,
    })),
    adicionales: adicionalesCalc.map((x) => ({
      cantidad: x.cantidad,
      precioUnitario: x.precio,
      costoUnitario: x.costo,
    })),
    descuentoTipo,
    descuentoValor: aNumero(descuentoValor) ?? 0,
    costoEntrega: aNumero(entrega) ?? 0,
    impuestoPorcentaje: impuestoPct,
    anticipoPorcentaje: aNumero(anticipo) ?? 0,
  });

  // ---------- Guardar ----------
  async function guardar(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!clienteId) {
      setError("Selecciona un cliente o crea uno nuevo.");
      return;
    }
    if (itemsCalc.length === 0) {
      setError("Agrega al menos un producto.");
      return;
    }

    const itemsDatos: CotizacionItemDatos[] = [];
    for (const x of itemsCalc) {
      if (x.cantidad <= 0) {
        setError(`La cantidad de "${x.it.descripcion}" debe ser mayor a 0.`);
        return;
      }
      if (x.precio === null || x.precio < 0) {
        setError(`Define el precio de "${x.it.descripcion}".`);
        return;
      }
      if (new Decimal(x.precio).decimalPlaces() > 2) {
        setError(
          `El precio de "${x.it.descripcion}" no puede tener más de 2 decimales.`
        );
        return;
      }
      itemsDatos.push({
        receta_id: x.it.recetaId || null,
        descripcion: x.it.descripcion,
        unidad: x.it.unidad || null,
        cantidad: x.cantidad,
        precio_unitario: x.precio,
        costo_unitario: x.costo,
        origen_precio: x.origen,
      });
    }

    const adicionalesDatos: CotizacionAdicionalDatos[] = [];
    for (const x of adicionalesCalc) {
      const nombre = x.a.nombre.trim();
      if (!nombre) {
        setError("Escribe el nombre de cada adicional (o quítalo).");
        return;
      }
      if (x.cantidad <= 0) {
        setError(`La cantidad de "${nombre}" debe ser mayor a 0.`);
        return;
      }
      if (new Decimal(x.precio).decimalPlaces() > 2) {
        setError(`El cobro de "${nombre}" no puede tener más de 2 decimales.`);
        return;
      }
      adicionalesDatos.push({
        adicional_id: x.a.adicionalId,
        nombre,
        cantidad: x.cantidad,
        costo_unitario: x.costo,
        precio_unitario: x.precio,
      });
    }

    const descValor = aNumero(descuentoValor);
    const costoEntrega = aNumero(entrega);
    const anticipoPct = aNumero(anticipo);

    if (descValor === null || descValor < 0) {
      setError("El descuento debe ser un número igual o mayor a 0.");
      return;
    }
    if (!totales.descuentoValido) {
      setError(
        "El descuento no puede ser mayor al subtotal (ni superar el 100 %)."
      );
      return;
    }
    if (costoEntrega === null || costoEntrega < 0) {
      setError("El costo de entrega debe ser un número igual o mayor a 0.");
      return;
    }
    if (anticipoPct === null || anticipoPct < 0 || anticipoPct > 100) {
      setError("El anticipo debe estar entre 0 y 100 %.");
      return;
    }
    if (!fechaEmision || !fechaVencimiento) {
      setError("Indica las fechas de emisión y vencimiento.");
      return;
    }
    if (fechaVencimiento < fechaEmision) {
      setError("El vencimiento no puede ser anterior a la emisión.");
      return;
    }

    const hayPerdida = itemsCalc.some(
      (x) => x.precio !== null && x.precio < x.costo
    );
    if (
      hayPerdida &&
      !window.confirm(
        "Hay productos con precio por debajo de su costo. ¿Guardar de todos modos?"
      )
    ) {
      return;
    }

    const datos: CotizacionDatos = {
      cliente_id: clienteId,
      fecha_emision: fechaEmision,
      fecha_vencimiento: fechaVencimiento,
      tiempo_preparacion: tiempoPrep.trim() || null,
      instrucciones: instrucciones.trim() || null,
      observaciones: observaciones.trim() || null,
      condiciones: condiciones.trim() || null,
      descuento_tipo: descuentoTipo,
      descuento_valor: descValor,
      costo_entrega: costoEntrega,
      impuesto_nombre: config.aplicar_impuestos ? config.impuesto_nombre : null,
      impuesto_porcentaje: impuestoPct,
      anticipo_porcentaje: anticipoPct,
    };

    try {
      setGuardando(true);
      await guardarCotizacion(
        cotizacion ? cotizacion.id : null,
        datos,
        itemsDatos,
        adicionalesDatos
      );
      onGuardado(
        cotizacion
          ? `Cotización ${cotizacion.numero} actualizada.`
          : "Cotización guardada como borrador."
      );
    } catch (err) {
      setError("No se pudo guardar: " + mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  const ganancia = totales.ganancia;

  return (
    <form onSubmit={guardar} className="grid lg:grid-cols-3 gap-6 items-start">
      <div className="lg:col-span-2 space-y-6">
        <h2 className="text-2xl font-bold">
          {cotizacion
            ? `Editar cotización ${cotizacion.numero}`
            : "Nueva cotización"}
        </h2>

        {/* 1. Cliente */}
        <section className="bg-white p-6 rounded-lg shadow space-y-3">
          <h3 className="text-xl font-bold">1. Cliente</h3>

          {clienteId ? (
            <div className="flex items-center justify-between gap-3 border rounded p-3">
              <div>
                <div className="font-medium">{clienteNombre}</div>
                <div className="text-sm text-gray-500">{clienteTelefono}</div>
              </div>
              <button
                type="button"
                onClick={() => setClienteId("")}
                className="text-pink-600"
              >
                Cambiar
              </button>
            </div>
          ) : (
            <>
              <div className="relative max-w-md">
                <input
                  className={claseCampo}
                  placeholder="Buscar cliente por nombre o teléfono..."
                  value={busquedaCliente}
                  onChange={(e) => setBusquedaCliente(e.target.value)}
                />
                {busquedaCliente.trim() !== "" && (
                  <div className="absolute z-10 left-0 right-0 bg-white border rounded shadow mt-1 max-h-60 overflow-auto">
                    {resultadosClientes.length === 0 && (
                      <p className="p-3 text-sm text-gray-500">
                        No hay clientes con ese dato. Crea uno nuevo abajo.
                      </p>
                    )}
                    {resultadosClientes.map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => elegirCliente(c)}
                        className="block w-full text-left px-3 py-2 hover:bg-pink-50"
                      >
                        {c.nombre}{" "}
                        <span className="text-gray-500 text-sm">
                          ({c.telefono})
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {nuevoCliente === null ? (
                <button
                  type="button"
                  onClick={() =>
                    setNuevoCliente({ nombre: "", telefono: "", direccion: "" })
                  }
                  className="text-pink-600"
                >
                  + Cliente nuevo
                </button>
              ) : (
                <div className="border rounded p-4 space-y-3 bg-gray-50">
                  <div className="grid md:grid-cols-3 gap-3">
                    <input
                      className={claseCampo}
                      placeholder="Nombre *"
                      value={nuevoCliente.nombre}
                      onChange={(e) =>
                        setNuevoCliente({
                          ...nuevoCliente,
                          nombre: e.target.value,
                        })
                      }
                    />
                    <input
                      type="tel"
                      className={claseCampo}
                      placeholder="Teléfono *"
                      value={nuevoCliente.telefono}
                      onChange={(e) =>
                        setNuevoCliente({
                          ...nuevoCliente,
                          telefono: e.target.value,
                        })
                      }
                    />
                    <input
                      className={claseCampo}
                      placeholder="Dirección de entrega (opcional)"
                      value={nuevoCliente.direccion}
                      onChange={(e) =>
                        setNuevoCliente({
                          ...nuevoCliente,
                          direccion: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      disabled={guardandoCliente}
                      onClick={guardarClienteNuevo}
                      className="bg-green-600 text-white px-3 py-1 rounded disabled:opacity-50"
                    >
                      {guardandoCliente ? "Guardando..." : "Guardar cliente"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNuevoCliente(null)}
                      className="border px-3 py-1 rounded"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* 2. Productos */}
        <section className="bg-white p-6 rounded-lg shadow space-y-3">
          <h3 className="text-xl font-bold">2. Productos</h3>

          <div className="relative max-w-md">
            <input
              className={claseCampo}
              placeholder="Buscar receta para agregar..."
              value={busquedaReceta}
              onChange={(e) => setBusquedaReceta(e.target.value)}
            />
            {busquedaReceta.trim() !== "" && (
              <div className="absolute z-10 left-0 right-0 bg-white border rounded shadow mt-1 max-h-60 overflow-auto">
                {resultadosRecetas.length === 0 && (
                  <p className="p-3 text-sm text-gray-500">
                    No hay recetas con ese nombre.
                  </p>
                )}
                {resultadosRecetas.map((r) => (
                  <button
                    type="button"
                    key={r.id}
                    onClick={() => agregarReceta(r)}
                    className="block w-full text-left px-3 py-2 hover:bg-pink-50"
                  >
                    {r.nombre}
                    {r.estado === "borrador" ? " (borrador)" : ""}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="overflow-x-auto border rounded">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="p-2">Producto</th>
                  <th className="p-2">Cantidad</th>
                  <th className="p-2">Precio unitario (S/)</th>
                  <th className="p-2">Total</th>
                  <th className="p-2">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {itemsCalc.length === 0 && (
                  <tr>
                    <td className="p-3 text-gray-500" colSpan={5}>
                      Aún no hay productos. Búscalos arriba para agregarlos.
                    </td>
                  </tr>
                )}
                {itemsCalc.map((x) => (
                  <tr key={x.it.clave} className="border-t align-top">
                    <td className="p-2">
                      <div className="font-medium">{x.it.descripcion}</div>
                      {x.it.unidad && (
                        <div className="text-xs text-gray-500">
                          Unidad: {x.it.unidad}
                        </div>
                      )}
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        className="border p-1 rounded w-24"
                        value={x.it.cantidad}
                        onChange={(e) =>
                          cambiarItem(x.it.clave, { cantidad: e.target.value })
                        }
                      />
                    </td>
                    <td className="p-2">
                      <div className="flex gap-2 items-center">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          className="border p-1 rounded w-28"
                          value={x.it.precioManual}
                          placeholder={
                            x.auto !== null ? String(x.auto) : "Sin precio"
                          }
                          onChange={(e) =>
                            cambiarItem(x.it.clave, {
                              precioManual: e.target.value,
                            })
                          }
                        />
                        {x.it.precioManual !== "" && x.receta && (
                          <button
                            type="button"
                            onClick={() =>
                              cambiarItem(x.it.clave, { precioManual: "" })
                            }
                            className="text-pink-600 text-xs"
                          >
                            Auto
                          </button>
                        )}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {x.origen}
                      </div>
                      {x.precio !== null && x.precio < x.costo && (
                        <div className="text-xs text-red-600">
                          Por debajo del costo ({dinero(x.costo)})
                        </div>
                      )}
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      {x.precio !== null
                        ? dinero(totalLinea(x.cantidad, x.precio))
                        : "-"}
                    </td>
                    <td className="p-2">
                      <button
                        type="button"
                        onClick={() => quitarItem(x.it.clave)}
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
            El precio se toma solo de la escala que corresponde a la cantidad.
            Escribe un valor para usar un precio personalizado en este pedido.
          </p>
        </section>

        {/* 3. Adicionales */}
        <section className="bg-white p-6 rounded-lg shadow space-y-3">
          <div className="flex justify-between items-center gap-4">
            <h3 className="text-xl font-bold">3. Adicionales</h3>
            <button
              type="button"
              onClick={agregarAdicionalNuevo}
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
                    No hay adicionales con ese nombre. Usa "+ Adicional nuevo".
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

          {aviso && <p className="text-sm text-green-700">{aviso}</p>}

          {adicionales.length === 0 ? (
            <p className="text-sm text-gray-500">
              Velas, cajas, flores, toppers... Los cambios que hagas aquí solo
              afectan a esta cotización.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-gray-600">
                  <tr>
                    <th className="p-2">Nombre</th>
                    <th className="p-2">Cantidad</th>
                    <th className="p-2">Costo por unidad (S/)</th>
                    <th className="p-2">Cobro por unidad (S/)</th>
                    <th className="p-2">Cobro total</th>
                    <th className="p-2">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {adicionalesCalc.map((x) => (
                    <tr key={x.a.clave} className="border-t">
                      <td className="p-2">
                        <input
                          className="border p-1 rounded w-40"
                          value={x.a.nombre}
                          placeholder="Ej: Velas"
                          onChange={(e) =>
                            cambiarAdicional(x.a.clave, {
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
                          value={x.a.cantidad}
                          onChange={(e) =>
                            cambiarAdicional(x.a.clave, {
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
                          value={x.a.costo}
                          onChange={(e) =>
                            cambiarAdicional(x.a.clave, {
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
                          value={x.a.precio}
                          onChange={(e) =>
                            cambiarAdicional(x.a.clave, {
                              precio: e.target.value,
                            })
                          }
                        />
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {dinero(totalLinea(x.cantidad, x.precio))}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {x.a.guardado ? (
                          <span className="text-gray-500 mr-3">En catálogo</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => guardarEnCatalogo(x.a)}
                            className="text-pink-600 mr-3"
                          >
                            Guardar en catálogo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => quitarAdicional(x.a.clave)}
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
        </section>

        {/* 4. Descuento, entrega y anticipo */}
        <section className="bg-white p-6 rounded-lg shadow space-y-4">
          <h3 className="text-xl font-bold">4. Descuento, entrega y anticipo</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Descuento</label>
              <div className="flex gap-2">
                <select
                  className="border p-2 rounded"
                  value={descuentoTipo}
                  onChange={(e) =>
                    setDescuentoTipo(e.target.value as TipoDescuento)
                  }
                >
                  <option value="monto">Monto (S/)</option>
                  <option value="porcentaje">Porcentaje (%)</option>
                </select>
                <input
                  type="number"
                  step="any"
                  min="0"
                  className={claseCampo}
                  value={descuentoValor}
                  onChange={(e) => setDescuentoValor(e.target.value)}
                />
              </div>
              {!totales.descuentoValido && (
                <p className="text-xs text-red-600 mt-1">
                  El descuento es mayor al subtotal.
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Costo de entrega (S/)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={entrega}
                onChange={(e) => setEntrega(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Anticipo (%)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                max="100"
                className={claseCampo}
                value={anticipo}
                onChange={(e) => setAnticipo(e.target.value)}
              />
              <p className="text-xs text-gray-500 mt-1">
                Estándar: {config.anticipo_porcentaje} %. Puedes cambiarlo en
                este pedido.
              </p>
            </div>
            {config.aplicar_impuestos && (
              <div className="text-sm text-gray-600 self-end">
                Se aplica {config.impuesto_nombre} del {config.impuesto_porcentaje}{" "}
                % automáticamente.
              </div>
            )}
          </div>
        </section>

        {/* 5. Fechas y notas */}
        <section className="bg-white p-6 rounded-lg shadow space-y-4">
          <h3 className="text-xl font-bold">5. Fechas y notas</h3>
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Fecha de emisión
              </label>
              <input
                type="date"
                className={claseCampo}
                value={fechaEmision}
                onChange={(e) => cambiarEmision(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Válida hasta
              </label>
              <input
                type="date"
                className={claseCampo}
                value={fechaVencimiento}
                onChange={(e) => {
                  setFechaVencimiento(e.target.value);
                  setVencTocado(true);
                }}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Tiempo estimado de preparación
              </label>
              <input
                className={claseCampo}
                value={tiempoPrep}
                onChange={(e) => setTiempoPrep(e.target.value)}
                placeholder="Ej: 3 días"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Instrucciones
            </label>
            <textarea
              rows={2}
              className={claseCampo}
              value={instrucciones}
              onChange={(e) => setInstrucciones(e.target.value)}
              placeholder="Ej: dedicatoria, sabor, entrega a las 5 p. m."
            />
          </div>
          <div>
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
          <div>
            <label className="block text-sm font-medium mb-1">
              Condiciones comerciales
            </label>
            <textarea
              rows={4}
              className={claseCampo}
              value={condiciones}
              onChange={(e) => setCondiciones(e.target.value)}
            />
            <p className="text-xs text-gray-500 mt-1">
              Viene de Configuración y se guarda con esta cotización.
            </p>
          </div>
        </section>
      </div>

      {/* Resumen */}
      <aside className="lg:sticky lg:top-4 space-y-4">
        <div className="bg-white p-6 rounded-lg shadow space-y-2 text-sm">
          <h3 className="text-xl font-bold mb-2">Resumen</h3>
          <p className="flex justify-between">
            <span>Subtotal</span>
            <strong>{dinero(totales.subtotal)}</strong>
          </p>
          <p className="flex justify-between">
            <span>Descuento</span>
            <strong>- {dinero(totales.descuento)}</strong>
          </p>
          <p className="flex justify-between">
            <span>Entrega</span>
            <strong>{dinero(totales.entrega)}</strong>
          </p>
          {config.aplicar_impuestos && (
            <p className="flex justify-between">
              <span>{config.impuesto_nombre}</span>
              <strong>{dinero(totales.impuesto)}</strong>
            </p>
          )}
          <p className="flex justify-between border-t pt-2 text-lg">
            <span>Total</span>
            <strong>{dinero(totales.total)}</strong>
          </p>
          <p className="flex justify-between">
            <span>Anticipo ({aNumero(anticipo) ?? 0} %)</span>
            <strong>{dinero(totales.anticipo)}</strong>
          </p>
          <p className="flex justify-between">
            <span>Saldo pendiente</span>
            <strong>{dinero(totales.saldo)}</strong>
          </p>
        </div>

        <div className="bg-pink-50 border border-pink-200 p-4 rounded-lg space-y-1 text-sm">
          <h4 className="font-bold">Solo para ti (no sale en el PDF)</h4>
          <p className="flex justify-between">
            <span>Costo total</span>
            <strong>{dinero(totales.costoTotal)}</strong>
          </p>
          <p className="flex justify-between">
            <span>Ganancia bruta estimada</span>
            <strong className={ganancia.lt(0) ? "text-red-600" : ""}>
              {dinero(ganancia)}
            </strong>
          </p>
          <p className="flex justify-between">
            <span>Margen</span>
            <strong>
              {totales.margenPct
                ? totales.margenPct.toDecimalPlaces(1).toString() + " %"
                : "-"}
            </strong>
          </p>
          <p className="text-xs text-gray-500">
            La entrega cuenta como ingreso. Si te cuesta, agrégala también como
            adicional con su costo.
          </p>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={guardando}
            className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
          >
            {guardando ? "Guardando..." : "Guardar borrador"}
          </button>
          <button
            type="button"
            onClick={onCancelar}
            className="border px-4 py-2 rounded"
          >
            Cancelar
          </button>
        </div>
      </aside>
    </form>
  );
}
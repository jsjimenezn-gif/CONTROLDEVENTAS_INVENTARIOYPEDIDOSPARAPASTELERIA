import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Decimal from "decimal.js";
import {
  ChefHat,
  ClipboardCheck,
  Copy,
  History,
  Package,
  PackageMinus,
  PackagePlus,
  PackageX,
  Search,
  ShoppingBag,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import {
  Aviso,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageHeader,
  Spinner,
  StatCard,
} from "../components/ui";
import { useConfiguracion } from "../context/ConfiguracionContext";
import { useInsumos } from "../hooks/useInsumos";
import { useRecetas } from "../hooks/useRecetas";
import {
  ajustarStock,
  obtenerMovimientos,
  registrarCompra,
  registrarMerma,
  registrarProduccion,
} from "../services/inventarioService";
import { Insumo, UnidadCompra } from "../types/insumo";
import { MovimientoInventario, TipoMovimiento } from "../types/inventario";
import { aUnidadBase, unidadesCompatibles } from "../utils/conversiones";
import { aNumero, dinero } from "../utils/formato";
import {
  cantidadLegible,
  consumoProduccion,
  EstadoStock,
  estadoStock,
  listaDeCompras,
  nivelStockPct,
  valorInventario,
} from "../utils/inventario";

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

const ESTADO: Record<
  EstadoStock,
  { texto: string; tono: "exito" | "aviso" | "peligro" | "neutro" }
> = {
  ok: { texto: "En stock", tono: "exito" },
  bajo: { texto: "Stock bajo", tono: "aviso" },
  agotado: { texto: "Agotado", tono: "peligro" },
  sin_control: { texto: "Sin control", tono: "neutro" },
};

const TIPO: Record<
  TipoMovimiento,
  { texto: string; tono: "exito" | "aviso" | "peligro" | "info" | "marca" }
> = {
  inicial: { texto: "Stock inicial", tono: "info" },
  compra: { texto: "Compra", tono: "exito" },
  produccion: { texto: "Producción", tono: "marca" },
  merma: { texto: "Merma", tono: "peligro" },
  ajuste: { texto: "Ajuste", tono: "aviso" },
};

const MOTIVOS_MERMA = [
  "Vencido",
  "Dañado o roto",
  "Derrame",
  "Consumo interno o pruebas",
  "Otro",
];

type Pestana = "stock" | "produccion" | "movimientos";
type Accion = { tipo: "compra" | "merma" | "ajuste"; insumo: Insumo } | null;

const campo = "border rounded-lg px-3 py-2 w-full text-sm";
const etiqueta = "block text-sm font-medium text-slate-700 mb-1";

export default function Inventario() {
  const { config } = useConfiguracion();
  const { insumos, loading, error, recargar } = useInsumos();
  const [pestana, setPestana] = useState<Pestana>("stock");
  const [accion, setAccion] = useState<Accion>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [versionMov, setVersionMov] = useState(0);

  const controlados = insumos.filter((i) => i.stock_actual !== null);
  const valor = valorInventario(insumos);
  const bajos = insumos.filter((i) => estadoStock(i) === "bajo").length;
  const agotados = insumos.filter((i) => estadoStock(i) === "agotado").length;

  async function alTerminar(texto: string) {
    setAccion(null);
    setMensaje(texto);
    setVersionMov((v) => v + 1);
    await recargar();
  }

  if (loading) {
    return <Spinner texto="Cargando inventario..." />;
  }

  return (
    <div className="p-4 sm:p-6">
      <PageHeader
        titulo="Inventario"
        descripcion="Stock de insumos, compras, mermas, conteos y consumo por producción."
        acciones={
          <Link
            to="/insumos"
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
          >
            <Package size={16} />
            Gestionar insumos
          </Link>
        }
      />

      <div className="space-y-4 mb-6">
        {config && !config.control_inventario && (
          <Aviso tono="aviso">
            El control de inventario está desactivado en{" "}
            <Link to="/configuracion" className="underline font-medium">
              Configuración
            </Link>
            . Puedes usar esta sección igual; al activarlo verás las alertas en
            el inicio.
          </Aviso>
        )}
        {error && (
          <Aviso tono="peligro">No se pudo cargar el inventario: {error}</Aviso>
        )}
        {mensaje && (
          <Aviso tono="exito">
            <div className="flex justify-between gap-3">
              <span>{mensaje}</span>
              <button onClick={() => setMensaje(null)} aria-label="Cerrar">
                ✕
              </button>
            </div>
          </Aviso>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          titulo="Valor del inventario"
          valor={dinero(valor)}
          detalle="Al costo actual de cada insumo"
          icono={Wallet}
          tono="marca"
        />
        <StatCard
          titulo="Insumos controlados"
          valor={`${controlados.length} / ${insumos.length}`}
          detalle="Con stock registrado"
          icono={Package}
          tono="info"
        />
        <StatCard
          titulo="Stock bajo"
          valor={String(bajos)}
          detalle="En o bajo el mínimo"
          icono={TriangleAlert}
          tono="aviso"
        />
        <StatCard
          titulo="Agotados"
          valor={String(agotados)}
          detalle="Sin existencias"
          icono={PackageX}
          tono="peligro"
        />
      </div>

      <div className="flex gap-1 border-b border-slate-200 mb-6 overflow-x-auto">
        {(
          [
            ["stock", "Stock", Package],
            ["produccion", "Registrar producción", ChefHat],
            ["movimientos", "Movimientos", History],
          ] as const
        ).map(([id, texto, Icono]) => (
          <button
            key={id}
            onClick={() => setPestana(id)}
            className={
              "flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors " +
              (pestana === id
                ? "border-brand-600 text-brand-700"
                : "border-transparent text-slate-500 hover:text-slate-800")
            }
          >
            <Icono size={16} />
            {texto}
          </button>
        ))}
      </div>

      {pestana === "stock" && (
        <PestanaStock insumos={insumos} onAccion={setAccion} />
      )}
      {pestana === "produccion" && (
        <PestanaProduccion insumos={insumos} onListo={alTerminar} />
      )}
      {pestana === "movimientos" && (
        <PestanaMovimientos insumos={insumos} version={versionMov} />
      )}

      <ModalAccion
        accion={accion}
        onCerrar={() => setAccion(null)}
        onListo={alTerminar}
      />
    </div>
  );
}

/* ---------------- Stock ---------------- */

function PestanaStock({
  insumos,
  onAccion,
}: {
  insumos: Insumo[];
  onAccion: (a: Accion) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<"" | EstadoStock>("");
  const [copiado, setCopiado] = useState(false);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return insumos
      .filter(
        (i) =>
          (!q ||
            i.nombre.toLowerCase().includes(q) ||
            (i.categoria ?? "").toLowerCase().includes(q)) &&
          (!filtro || estadoStock(i) === filtro)
      )
      .sort((a, b) => {
        // Primero lo urgente
        const orden: Record<EstadoStock, number> = {
          agotado: 0,
          bajo: 1,
          ok: 2,
          sin_control: 3,
        };
        return (
          orden[estadoStock(a)] - orden[estadoStock(b)] ||
          a.nombre.localeCompare(b.nombre)
        );
      });
  }, [insumos, busqueda, filtro]);

  const compras = listaDeCompras(insumos);
  const totalCompras = compras.reduce(
    (acc, c) => acc.plus(c.costoEstimado),
    new Decimal(0)
  );

  async function copiarLista() {
    const texto =
      "Lista de compras\n" +
      compras
        .map((c) => `• ${c.nombre}: ${cantidadLegible(c.faltante, c.unidad)}`)
        .join("\n");
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      window.prompt("Copia la lista:", texto);
    }
  }

  return (
    <div className="grid lg:grid-cols-3 gap-6 items-start">
      <Card className="lg:col-span-2 overflow-hidden">
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className={campo + " pl-9"}
              placeholder="Buscar insumo o categoría"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <select
            className={campo + " sm:max-w-[180px]"}
            value={filtro}
            onChange={(e) => setFiltro(e.target.value as "" | EstadoStock)}
          >
            <option value="">Todos los estados</option>
            <option value="agotado">Agotados</option>
            <option value="bajo">Stock bajo</option>
            <option value="ok">En stock</option>
            <option value="sin_control">Sin control</option>
          </select>
        </div>

        {filtrados.length === 0 ? (
          <EmptyState
            icono={Package}
            titulo="No hay insumos para mostrar"
            texto="Registra insumos en la sección Insumos o cambia el filtro."
          />
        ) : (
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-2">Insumo</th>
                  <th className="px-4 py-2">Stock</th>
                  <th className="px-4 py-2 hidden md:table-cell">Valor</th>
                  <th className="px-4 py-2 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((i) => {
                  const e = estadoStock(i);
                  const pct = nivelStockPct(i);
                  return (
                    <tr
                      key={i.id}
                      className="border-b border-slate-50 hover:bg-slate-50/60"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {i.nombre}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge tono={ESTADO[e].tono}>{ESTADO[e].texto}</Badge>
                          {i.categoria && (
                            <span className="text-xs text-slate-400">
                              {i.categoria}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 min-w-[150px]">
                        {i.stock_actual === null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <>
                            <div className="tabular-nums font-medium">
                              {cantidadLegible(i.stock_actual, i.unidad_base)}
                            </div>
                            {pct !== null && (
                              <div className="h-1.5 bg-slate-100 rounded-full mt-1.5 w-28">
                                <div
                                  className={
                                    "h-1.5 rounded-full " +
                                    (e === "ok"
                                      ? "bg-emerald-500"
                                      : e === "bajo"
                                      ? "bg-amber-500"
                                      : "bg-red-500")
                                  }
                                  style={{ width: `${Math.max(pct, 4)}%` }}
                                />
                              </div>
                            )}
                            {i.stock_minimo !== null && (
                              <div className="text-xs text-slate-400 mt-1">
                                Mín.{" "}
                                {cantidadLegible(i.stock_minimo, i.unidad_base)}
                              </div>
                            )}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell tabular-nums text-slate-600">
                        {i.stock_actual
                          ? dinero(
                              new Decimal(i.stock_actual).times(
                                i.costo_unitario
                              )
                            )
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            tamano="sm"
                            variante="secundario"
                            icono={PackagePlus}
                            onClick={() => onAccion({ tipo: "compra", insumo: i })}
                            title="Registrar compra"
                          >
                            <span className="hidden sm:inline">Compra</span>
                          </Button>
                          <Button
                            tamano="sm"
                            variante="fantasma"
                            icono={PackageMinus}
                            onClick={() => onAccion({ tipo: "merma", insumo: i })}
                            disabled={!i.stock_actual}
                            title="Registrar merma"
                            aria-label="Registrar merma"
                          />
                          <Button
                            tamano="sm"
                            variante="fantasma"
                            icono={ClipboardCheck}
                            onClick={() => onAccion({ tipo: "ajuste", insumo: i })}
                            title="Conteo físico"
                            aria-label="Conteo físico"
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        titulo={
          <span className="flex items-center gap-2">
            <ShoppingBag size={18} className="text-brand-600" /> Lista de
            compras
          </span>
        }
        accion={
          compras.length > 0 && (
            <Button
              tamano="sm"
              variante="secundario"
              icono={Copy}
              onClick={copiarLista}
            >
              {copiado ? "¡Copiada!" : "Copiar"}
            </Button>
          )
        }
      >
        {compras.length === 0 ? (
          <p className="text-sm text-slate-500">
            Todo en orden. Aquí aparecerán los insumos que bajen de su stock
            mínimo, con la cantidad sugerida para reponer.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100 text-sm">
              {compras.map((c) => (
                <li key={c.id} className="py-2 flex justify-between gap-3">
                  <span>{c.nombre}</span>
                  <span className="text-right tabular-nums">
                    {cantidadLegible(c.faltante, c.unidad)}
                    <span className="block text-xs text-slate-400">
                      ≈ {dinero(c.costoEstimado)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-sm font-medium mt-3 pt-3 border-t border-slate-100 flex justify-between">
              <span>Costo estimado</span>
              <span>{dinero(totalCompras)}</span>
            </p>
            <p className="text-xs text-slate-400 mt-2">
              Sugerido para llegar al doble del stock mínimo.
            </p>
          </>
        )}
      </Card>
    </div>
  );
}

/* ---------------- Modales: compra, merma, ajuste ---------------- */

function ModalAccion({
  accion,
  onCerrar,
  onListo,
}: {
  accion: Accion;
  onCerrar: () => void;
  onListo: (mensaje: string) => void;
}) {
  const insumo = accion?.insumo;
  const unidades = insumo ? unidadesCompatibles(insumo.unidad_base) : [];

  const [cantidad, setCantidad] = useState("");
  const [unidad, setUnidad] = useState<UnidadCompra>("g");
  const [precio, setPrecio] = useState("");
  const [actualizarPrecio, setActualizarPrecio] = useState(true);
  const [texto, setTexto] = useState("");
  const [motivo, setMotivo] = useState(MOTIVOS_MERMA[0]);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!accion) {
      return;
    }
    const i = accion.insumo;
    setCantidad(
      accion.tipo === "ajuste" && i.stock_actual !== null
        ? String(i.stock_actual)
        : ""
    );
    setUnidad(
      accion.tipo === "compra" ? i.unidad_compra : (i.unidad_base as UnidadCompra)
    );
    setPrecio(accion.tipo === "compra" ? String(i.precio_compra) : "");
    setActualizarPrecio(true);
    setTexto("");
    setMotivo(MOTIVOS_MERMA[0]);
    setError(null);
  }, [accion]);

  if (!accion || !insumo) {
    return null;
  }

  const n = aNumero(cantidad);
  const base = n !== null ? aUnidadBase(n, unidad) : null;
  const ratioNeto =
    insumo.cantidad_neta !== null
      ? insumo.cantidad_neta / insumo.cantidad_comprada
      : 1;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!accion || !insumo) {
      return;
    }
    setError(null);
    if (n === null || n < 0 || (accion.tipo !== "ajuste" && n === 0)) {
      setError("Indica una cantidad válida.");
      return;
    }
    try {
      setGuardando(true);
      if (accion.tipo === "compra") {
        const p = aNumero(precio);
        if (p === null || p < 0) {
          setError("Indica el precio pagado.");
          setGuardando(false);
          return;
        }
        await registrarCompra({
          insumoId: insumo.id,
          cantidad: n,
          unidad,
          precioTotal: p,
          actualizarPrecio,
          referencia: texto,
        });
        onListo(`Compra de ${insumo.nombre} registrada.`);
      } else if (accion.tipo === "merma") {
        const m = motivo === "Otro" ? texto.trim() : `${motivo}${texto.trim() ? ": " + texto.trim() : ""}`;
        if (!m) {
          setError("Describe el motivo.");
          setGuardando(false);
          return;
        }
        await registrarMerma(insumo.id, base as number, m);
        onListo(`Merma de ${insumo.nombre} registrada.`);
      } else {
        await ajustarStock(insumo.id, base as number, texto);
        onListo(`Stock de ${insumo.nombre} actualizado.`);
      }
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  const titulos = {
    compra: "Registrar compra",
    merma: "Registrar merma",
    ajuste: "Conteo físico",
  };

  const actual = insumo.stock_actual ?? 0;
  const resultante =
    base === null
      ? null
      : accion.tipo === "compra"
      ? actual + base * ratioNeto
      : accion.tipo === "merma"
      ? actual - base
      : base;

  return (
    <Modal
      abierto
      titulo={`${titulos[accion.tipo]} · ${insumo.nombre}`}
      onCerrar={onCerrar}
    >
      <form onSubmit={guardar} className="space-y-4">
        <p className="text-sm text-slate-500">
          Stock actual:{" "}
          <strong className="text-slate-800">
            {insumo.stock_actual === null
              ? "sin control"
              : cantidadLegible(insumo.stock_actual, insumo.unidad_base)}
          </strong>
        </p>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className={etiqueta}>
              {accion.tipo === "compra"
                ? "Cantidad comprada"
                : accion.tipo === "merma"
                ? "Cantidad perdida"
                : "Cantidad contada"}
            </label>
            <input
              type="number"
              step="any"
              min="0"
              autoFocus
              className={campo}
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
            />
          </div>
          <div>
            <label className={etiqueta}>Unidad</label>
            <select
              className={campo}
              value={unidad}
              onChange={(e) => setUnidad(e.target.value as UnidadCompra)}
            >
              {unidades.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        {accion.tipo === "compra" && (
          <>
            <div>
              <label className={etiqueta}>Precio total pagado (S/)</label>
              <input
                type="number"
                step="any"
                min="0"
                className={campo}
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
              />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={actualizarPrecio}
                onChange={(e) => setActualizarPrecio(e.target.checked)}
              />
              <span>
                Actualizar el precio del insumo con esta compra
                <span className="block text-xs text-slate-500">
                  Recalcula el costo de las recetas que lo usan y queda en el
                  historial de precios.
                </span>
              </span>
            </label>
            <div>
              <label className={etiqueta}>Proveedor o comprobante</label>
              <input
                className={campo}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Opcional"
              />
            </div>
          </>
        )}

        {accion.tipo === "merma" && (
          <>
            <div>
              <label className={etiqueta}>Motivo</label>
              <select
                className={campo}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              >
                {MOTIVOS_MERMA.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={etiqueta}>
                {motivo === "Otro" ? "Describe el motivo *" : "Detalle"}
              </label>
              <input
                className={campo}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Opcional"
              />
            </div>
          </>
        )}

        {accion.tipo === "ajuste" && (
          <div>
            <label className={etiqueta}>Nota</label>
            <input
              className={campo}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Ej: Inventario de fin de mes"
            />
          </div>
        )}

        {resultante !== null && (
          <div
            className={
              "rounded-lg px-4 py-3 text-sm " +
              (resultante < 0
                ? "bg-red-50 text-red-700"
                : "bg-slate-50 text-slate-700")
            }
          >
            {resultante < 0
              ? "La cantidad supera el stock disponible."
              : `Quedarán ${cantidadLegible(resultante, insumo.unidad_base)}`}
            {accion.tipo === "compra" && ratioNeto < 1 && (
              <span className="block text-xs text-slate-500 mt-1">
                Se suma la parte aprovechable (
                {Math.round(ratioNeto * 100)} %), según la ficha del insumo.
              </span>
            )}
          </div>
        )}

        {error && <Aviso tono="peligro">{error}</Aviso>}

        <div className="flex justify-end gap-2 pt-2">
          <Button variante="secundario" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={guardando || (resultante !== null && resultante < 0)}
          >
            {guardando ? "Guardando..." : "Guardar"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- Producción ---------------- */

function PestanaProduccion({
  insumos,
  onListo,
}: {
  insumos: Insumo[];
  onListo: (mensaje: string) => void;
}) {
  const { recetas, loading } = useRecetas();
  const activas = recetas.filter((r) => r.estado === "activa");
  const [recetaId, setRecetaId] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [referencia, setReferencia] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const receta = activas.find((r) => r.id === recetaId);
  const n = aNumero(cantidad) ?? 0;
  const consumo = receta
    ? consumoProduccion(
        receta.receta_ingredientes,
        receta.rendimiento,
        n,
        insumos
      )
    : [];
  const faltan = consumo.filter((c) => !c.alcanza);
  const controlados = consumo.filter((c) => c.disponible !== null);
  const costo = consumo.reduce((acc, c) => acc.plus(c.costo), new Decimal(0));

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!receta || n <= 0) {
      setError("Elige una receta y la cantidad a producir.");
      return;
    }
    try {
      setGuardando(true);
      setError(null);
      await registrarProduccion(receta.id, n, referencia);
      setCantidad("");
      setReferencia("");
      onListo(
        `Producción registrada: ${n} ${receta.unidad_rendimiento} de ${receta.nombre}. Se descontaron ${controlados.length} insumo(s).`
      );
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  if (loading) {
    return <Spinner texto="Cargando recetas..." />;
  }

  return (
    <div className="grid lg:grid-cols-3 gap-6 items-start">
      <Card titulo="¿Qué preparaste?">
        <form onSubmit={guardar} className="space-y-4">
          <div>
            <label className={etiqueta}>Receta</label>
            <select
              className={campo}
              value={recetaId}
              onChange={(e) => setRecetaId(e.target.value)}
            >
              <option value="">Elige una receta</option>
              {activas.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={etiqueta}>
              Cantidad producida
              {receta ? ` (${receta.unidad_rendimiento})` : ""}
            </label>
            <input
              type="number"
              step="any"
              min="0"
              className={campo}
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
            />
            {receta && (
              <p className="text-xs text-slate-500 mt-1">
                La receta rinde {receta.rendimiento}{" "}
                {receta.unidad_rendimiento}.
                {[1, 2, 3].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="ml-2 text-brand-600 font-medium"
                    onClick={() => setCantidad(String(receta.rendimiento * m))}
                  >
                    x{m}
                  </button>
                ))}
              </p>
            )}
          </div>
          <div>
            <label className={etiqueta}>Referencia</label>
            <input
              className={campo}
              value={referencia}
              onChange={(e) => setReferencia(e.target.value)}
              placeholder="Opcional. Ej: Pedido VTA-2026-00012"
            />
          </div>
          {error && <Aviso tono="peligro">{error}</Aviso>}
          <Button
            type="submit"
            icono={ChefHat}
            className="w-full"
            disabled={
              guardando ||
              !receta ||
              n <= 0 ||
              faltan.length > 0 ||
              controlados.length === 0
            }
          >
            {guardando ? "Registrando..." : "Descontar del inventario"}
          </Button>
        </form>
      </Card>

      <Card className="lg:col-span-2" titulo="Consumo de insumos">
        {!receta || n <= 0 ? (
          <EmptyState
            icono={ChefHat}
            titulo="Elige una receta y una cantidad"
            texto="Verás cuánto se usará de cada insumo y si el stock alcanza antes de descontarlo."
          />
        ) : (
          <>
            {faltan.length > 0 && (
              <div className="mb-4">
                <Aviso tono="peligro">
                  No alcanza el stock de: {faltan.map((f) => f.nombre).join(", ")}.
                  Registra la compra o corrige el conteo.
                </Aviso>
              </div>
            )}
            {controlados.length === 0 && (
              <div className="mb-4">
                <Aviso tono="aviso">
                  Ningún ingrediente de esta receta tiene control de stock.
                </Aviso>
              </div>
            )}
            <div className="-mx-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-2">Insumo</th>
                    <th className="px-4 py-2">Se usará</th>
                    <th className="px-4 py-2">Disponible</th>
                    <th className="px-4 py-2">Quedará</th>
                  </tr>
                </thead>
                <tbody>
                  {consumo.map((c) => (
                    <tr key={c.insumoId} className="border-b border-slate-50">
                      <td className="px-4 py-2.5 font-medium">{c.nombre}</td>
                      <td className="px-4 py-2.5 tabular-nums">
                        {cantidadLegible(c.necesario, c.unidad)}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums">
                        {c.disponible === null ? (
                          <Badge>Sin control</Badge>
                        ) : (
                          cantidadLegible(c.disponible, c.unidad)
                        )}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums">
                        {c.disponible === null ? (
                          <span className="text-slate-400">—</span>
                        ) : c.alcanza ? (
                          cantidadLegible(
                            new Decimal(c.disponible).minus(c.necesario),
                            c.unidad
                          )
                        ) : (
                          <Badge tono="peligro">
                            Faltan{" "}
                            {cantidadLegible(
                              c.necesario.minus(c.disponible),
                              c.unidad
                            )}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-slate-600 mt-4 flex justify-between">
              <span>Costo de ingredientes</span>
              <strong>{dinero(costo)}</strong>
            </p>
          </>
        )}
      </Card>
    </div>
  );
}

/* ---------------- Movimientos (kardex) ---------------- */

function PestanaMovimientos({
  insumos,
  version,
}: {
  insumos: Insumo[];
  version: number;
}) {
  const [insumoId, setInsumoId] = useState("");
  const [tipo, setTipo] = useState<TipoMovimiento | "">("");
  const [movs, setMovs] = useState<MovimientoInventario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      setError(null);
      setMovs(await obtenerMovimientos({ insumoId, tipo }));
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setCargando(false);
    }
  }, [insumoId, tipo]);

  useEffect(() => {
    cargar();
  }, [cargar, version]);

  return (
    <Card>
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <select
          className={campo + " sm:max-w-xs"}
          value={insumoId}
          onChange={(e) => setInsumoId(e.target.value)}
        >
          <option value="">Todos los insumos</option>
          {insumos.map((i) => (
            <option key={i.id} value={i.id}>
              {i.nombre}
            </option>
          ))}
        </select>
        <select
          className={campo + " sm:max-w-[200px]"}
          value={tipo}
          onChange={(e) => setTipo(e.target.value as TipoMovimiento | "")}
        >
          <option value="">Todos los tipos</option>
          {(Object.keys(TIPO) as TipoMovimiento[]).map((t) => (
            <option key={t} value={t}>
              {TIPO[t].texto}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <Aviso tono="peligro">
          No se pudieron cargar los movimientos: {error}. ¿Ejecutaste la
          migración 011_inventario.sql?
        </Aviso>
      )}

      {cargando ? (
        <Spinner />
      ) : movs.length === 0 ? (
        <EmptyState
          icono={History}
          titulo="Sin movimientos todavía"
          texto="Las compras, mermas, conteos y producciones aparecerán aquí."
        />
      ) : (
        <div className="-mx-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-2">Fecha</th>
                <th className="px-4 py-2">Insumo</th>
                <th className="px-4 py-2">Tipo</th>
                <th className="px-4 py-2 text-right">Cantidad</th>
                <th className="px-4 py-2 text-right">Stock</th>
                <th className="px-4 py-2 hidden md:table-cell">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {movs.map((m) => {
                const u = m.insumos?.unidad_base ?? "unidad";
                return (
                  <tr key={m.id} className="border-b border-slate-50">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">
                      {new Date(m.creado_en).toLocaleString("es-PE", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      {m.insumos?.nombre ?? "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tono={TIPO[m.tipo].tono}>{TIPO[m.tipo].texto}</Badge>
                    </td>
                    <td
                      className={
                        "px-4 py-2.5 text-right tabular-nums whitespace-nowrap font-medium " +
                        (m.cantidad > 0 ? "text-emerald-600" : "text-red-600")
                      }
                    >
                      {m.cantidad > 0 ? "+" : "−"}
                      {cantidadLegible(Math.abs(m.cantidad), u)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {cantidadLegible(m.stock_nuevo, u)}
                    </td>
                    <td className="px-4 py-2.5 hidden md:table-cell text-slate-500">
                      {[m.referencia, m.motivo].filter(Boolean).join(" · ") ||
                        "—"}
                      {m.costo_total !== null && m.costo_total > 0 && (
                        <span className="block text-xs text-slate-400">
                          {dinero(m.costo_total)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

import { FormEvent, useState } from "react";
import Decimal from "decimal.js";
import { convertirCotizacionEnVenta } from "../services/ventaService";
import { Cotizacion } from "../types/cotizacion";
import { PagoDatos } from "../types/venta";
import { hoyISO } from "../utils/fechas";
import { aNumero, dinero } from "../utils/formato";

interface Props {
  cotizacion: Cotizacion;
  metodos: string[];
  onCerrar: () => void;
  onConvertida: (numeroCotizacion: string) => void;
}

const claseCampo = "border p-2 rounded w-full";

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

export default function ConvertirVentaModal({
  cotizacion,
  metodos,
  onCerrar,
  onConvertida,
}: Props) {
  const [fechaEntrega, setFechaEntrega] = useState("");
  const [registrarAnticipo, setRegistrarAnticipo] = useState(
    cotizacion.anticipo_monto > 0
  );
  const [monto, setMonto] = useState(String(cotizacion.anticipo_monto));
  const [metodo, setMetodo] = useState(metodos[0] ?? "");
  const [referencia, setReferencia] = useState("");
  const [fechaPago, setFechaPago] = useState(hoyISO());
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function convertir(e: FormEvent) {
    e.preventDefault();
    setError(null);

    let pago: PagoDatos | null = null;
    if (registrarAnticipo) {
      const m = aNumero(monto);
      if (m === null || m <= 0) {
        setError("El monto del anticipo debe ser mayor a 0.");
        return;
      }
      if (new Decimal(m).decimalPlaces() > 2) {
        setError("El monto no puede tener más de 2 decimales.");
        return;
      }
      if (new Decimal(m).gt(cotizacion.total)) {
        setError("El anticipo no puede superar el total de la venta.");
        return;
      }
      if (!metodo) {
        setError("Elige el método de pago.");
        return;
      }
      pago = {
        monto: m,
        metodo,
        referencia: referencia.trim() || null,
        fecha: fechaPago,
        concepto: "anticipo",
      };
    }

    try {
      setGuardando(true);
      await convertirCotizacionEnVenta(cotizacion.id, fechaEntrega || null, pago);
      onConvertida(cotizacion.numero);
    } catch (err) {
      setError("No se pudo convertir: " + mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center p-4 z-50">
      <form
        onSubmit={convertir}
        className="bg-white rounded-lg shadow max-w-lg w-full p-6 space-y-4 max-h-full overflow-auto"
      >
        <h2 className="text-xl font-bold">Convertir en venta</h2>
        <p className="text-sm text-gray-600">
          Cotización <strong>{cotizacion.numero}</strong> de{" "}
          <strong>{cotizacion.cliente_nombre}</strong>. Total{" "}
          <strong>{dinero(cotizacion.total)}</strong>, anticipo pactado{" "}
          <strong>{dinero(cotizacion.anticipo_monto)}</strong> (
          {cotizacion.anticipo_porcentaje} %).
        </p>

        <div>
          <label className="block text-sm font-medium mb-1">
            Fecha de entrega (opcional)
          </label>
          <input
            type="date"
            className={claseCampo}
            value={fechaEntrega}
            onChange={(e) => setFechaEntrega(e.target.value)}
          />
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={registrarAnticipo}
            onChange={(e) => setRegistrarAnticipo(e.target.checked)}
          />
          <span>Registrar el pago del anticipo ahora</span>
        </label>

        {registrarAnticipo && (
          <div className="grid sm:grid-cols-2 gap-3 border rounded p-4 bg-gray-50">
            <div>
              <label className="block text-sm font-medium mb-1">
                Monto (S/)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={claseCampo}
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Método de pago
              </label>
              <select
                className={claseCampo}
                value={metodo}
                onChange={(e) => setMetodo(e.target.value)}
              >
                {metodos.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Referencia (opcional)
              </label>
              <input
                className={claseCampo}
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                placeholder="N.º de operación"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Fecha del pago
              </label>
              <input
                type="date"
                className={claseCampo}
                value={fechaPago}
                onChange={(e) => setFechaPago(e.target.value)}
              />
            </div>
          </div>
        )}

        <p className="text-xs text-gray-500">
          Una vez convertida, los montos de la venta ya no se podrán modificar
          (si hay un error, se anula y se vuelve a crear).
        </p>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={guardando}
            className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
          >
            {guardando ? "Convirtiendo..." : "Convertir en venta"}
          </button>
          <button
            type="button"
            onClick={onCerrar}
            className="border px-4 py-2 rounded"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
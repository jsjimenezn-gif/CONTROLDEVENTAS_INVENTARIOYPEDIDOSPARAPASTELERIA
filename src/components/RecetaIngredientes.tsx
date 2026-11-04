import { useState } from "react";
import Decimal from "decimal.js";
import { Receta } from "../types/receta";
import { FACTOR_A_BASE } from "../utils/conversiones";
import { costoIngrediente } from "../utils/costos";
import { aNumero, cantidadFmt, costoFmt, dinero } from "../utils/formato";

interface Props {
  receta: Receta;
  onCerrar: () => void;
}

const ATAJOS = [0.5, 1, 2, 3, 5];

export default function RecetaIngredientes({ receta, onCerrar }: Props) {
  const [veces, setVeces] = useState("1");
  const valor = aNumero(veces);
  const factor = valor !== null && valor > 0 ? valor : 0;

  const lineas = [...receta.receta_ingredientes]
    .sort((a, b) => a.orden - b.orden)
    .map((ri) => {
      const costoUnitarioBase = ri.insumos ? ri.insumos.costo_unitario : 0;
      return {
        id: ri.id,
        nombre: ri.insumos ? ri.insumos.nombre : "(insumo no disponible)",
        cantidadBase: ri.cantidad,
        unidad: ri.unidad,
        precioPorUnidad: new Decimal(costoUnitarioBase).times(
          FACTOR_A_BASE[ri.unidad]
        ),
        cantidadTotal: new Decimal(ri.cantidad).times(factor),
        costoTotal: costoIngrediente(
          ri.cantidad,
          ri.unidad,
          costoUnitarioBase
        ).times(factor),
        sinPrecio: !ri.insumos || costoUnitarioBase <= 0,
      };
    });

  const costoIngredientes = lineas.reduce(
    (acc, l) => acc.plus(l.costoTotal),
    new Decimal(0)
  );
  const manoObra = new Decimal(receta.mano_obra).times(factor);
  const electricidad = new Decimal(receta.costo_electricidad).times(factor);
  const gas = new Decimal(receta.costo_gas).times(factor);
  const agua = new Decimal(receta.costo_agua).times(factor);
  const otros = new Decimal(receta.otros_indirectos).times(factor);
  const costoTotal = costoIngredientes
    .plus(manoObra)
    .plus(electricidad)
    .plus(gas)
    .plus(agua)
    .plus(otros);
  const rinde = new Decimal(receta.rendimiento).times(factor);
  const costoPorUnidad = rinde.gt(0) ? costoTotal.div(rinde) : null;
  const faltanPrecios = lineas.some((l) => l.sinPrecio);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow max-w-3xl w-full max-h-full overflow-auto p-6 space-y-4">
        <div className="flex justify-between items-start gap-4">
          <div>
            <h2 className="text-2xl font-bold">{receta.nombre}</h2>
            {receta.categoria && (
              <p className="text-sm text-gray-500">{receta.categoria}</p>
            )}
          </div>
          <button
            onClick={onCerrar}
            className="text-gray-500 text-xl px-2"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        <div className="bg-pink-50 border border-pink-200 rounded p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">Preparar la receta</span>
            {ATAJOS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setVeces(String(a))}
                className={
                  "px-3 py-1 rounded border " +
                  (factor === a
                    ? "bg-pink-600 text-white border-pink-600"
                    : "bg-white")
                }
              >
                {a === 0.5 ? "½" : "×" + a}
              </button>
            ))}
            <span>o</span>
            <input
              type="number"
              step="any"
              min="0"
              className="border p-1 rounded w-24"
              value={veces}
              onChange={(e) => setVeces(e.target.value)}
            />
            <span>veces</span>
          </div>
          {factor > 0 ? (
            <p className="text-sm text-gray-700">
              La receta rinde {receta.rendimiento} {receta.unidad_rendimiento}.
              Preparándola {cantidadFmt(factor)} vez/veces rinde{" "}
              <strong>
                {cantidadFmt(rinde)} {receta.unidad_rendimiento}
              </strong>
              .
            </p>
          ) : (
            <p className="text-sm text-red-600">
              Escribe un número mayor a 0.
            </p>
          )}
        </div>

        {faltanPrecios && (
          <p className="bg-yellow-50 border border-yellow-300 text-yellow-800 rounded p-3 text-sm">
            Hay ingredientes sin precio registrado o con un insumo no
            disponible. El costo es estimado: revisa los insumos.
          </p>
        )}

        <div className="overflow-x-auto border rounded">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="p-2">Ingrediente</th>
                <th className="p-2">Cantidad base</th>
                <th className="p-2">Unidad</th>
                <th className="p-2">Precio por unidad</th>
                <th className="p-2">Cantidad total</th>
                <th className="p-2">Costo</th>
              </tr>
            </thead>
            <tbody>
              {lineas.length === 0 && (
                <tr>
                  <td className="p-3 text-gray-500" colSpan={6}>
                    Esta receta aún no tiene ingredientes.
                  </td>
                </tr>
              )}
              {lineas.map((l) => (
                <tr key={l.id} className="border-t">
                  <td className="p-2">{l.nombre}</td>
                  <td className="p-2">{cantidadFmt(l.cantidadBase)}</td>
                  <td className="p-2">{l.unidad}</td>
                  <td className="p-2 whitespace-nowrap">
                    {costoFmt(l.precioPorUnidad.toNumber())} / {l.unidad}
                  </td>
                  <td className="p-2 font-medium">
                    {cantidadFmt(l.cantidadTotal)}
                  </td>
                  <td className="p-2 whitespace-nowrap">
                    {dinero(l.costoTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-1 text-sm">
          <p className="flex justify-between">
            <span>Costo de ingredientes</span>
            <strong>{dinero(costoIngredientes)}</strong>
          </p>
          {manoObra.gt(0) && (
            <p className="flex justify-between">
              <span>Mano de obra</span>
              <strong>{dinero(manoObra)}</strong>
            </p>
          )}
          {electricidad.gt(0) && (
            <p className="flex justify-between">
              <span>Electricidad</span>
              <strong>{dinero(electricidad)}</strong>
            </p>
          )}
          {gas.gt(0) && (
            <p className="flex justify-between">
              <span>Gas</span>
              <strong>{dinero(gas)}</strong>
            </p>
          )}
          {agua.gt(0) && (
            <p className="flex justify-between">
              <span>Agua</span>
              <strong>{dinero(agua)}</strong>
            </p>
          )}
          {otros.gt(0) && (
            <p className="flex justify-between">
              <span>Otros costos</span>
              <strong>{dinero(otros)}</strong>
            </p>
          )}
          <p className="flex justify-between border-t pt-2 text-base">
            <span>Costo total de la preparación</span>
            <strong>{dinero(costoTotal)}</strong>
          </p>
          <p className="flex justify-between">
            <span>Costo por {receta.unidad_rendimiento}</span>
            <strong>{costoPorUnidad ? dinero(costoPorUnidad) : "-"}</strong>
          </p>
        </div>

        <p className="text-xs text-gray-500">
          Para ver el precio de venta y la ganancia de un pedido, usa la
          Calculadora. Los adicionales (decoraciones, cajas, bases) se agregan
          en cada pedido y no forman parte de la receta.
        </p>

        <button onClick={onCerrar} className="border px-4 py-2 rounded">
          Cerrar
        </button>
      </div>
    </div>
  );
}
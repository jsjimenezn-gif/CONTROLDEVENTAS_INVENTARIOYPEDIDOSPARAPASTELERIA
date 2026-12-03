import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { useConfiguracion } from "../context/ConfiguracionContext";
import {
  guardarConfiguracion,
  subirLogo,
} from "../services/configuracionService";
import { Configuracion, ConfiguracionDatos } from "../types/configuracion";
import { aNumero } from "../utils/formato";
import { AvisoFlotante } from "../components/ui";

interface FormState {
  nombre_comercial: string;
  logo_url: string;
  telefono_whatsapp: string;
  tiktok: string;
  instagram: string;
  facebook: string;
  correo: string;
  direccion: string;
  validez_dias: string;
  metodos_pago: string;
  anticipo_porcentaje: string;
  condiciones_comerciales: string;
  aplicar_impuestos: boolean;
  impuesto_nombre: string;
  impuesto_porcentaje: string;
  control_inventario: boolean;
}

function desdeConfig(c: Configuracion): FormState {
  return {
    nombre_comercial: c.nombre_comercial,
    logo_url: c.logo_url ?? "",
    telefono_whatsapp: c.telefono_whatsapp ?? "",
    tiktok: c.tiktok ?? "",
    instagram: c.instagram ?? "",
    facebook: c.facebook ?? "",
    correo: c.correo ?? "",
    direccion: c.direccion ?? "",
    validez_dias: String(c.validez_dias),
    metodos_pago: c.metodos_pago.join(", "),
    anticipo_porcentaje: String(c.anticipo_porcentaje),
    condiciones_comerciales: c.condiciones_comerciales ?? "",
    aplicar_impuestos: c.aplicar_impuestos,
    impuesto_nombre: c.impuesto_nombre,
    impuesto_porcentaje: String(c.impuesto_porcentaje),
    control_inventario: c.control_inventario,
  };
}

const claseCampo = "border p-2 rounded w-full";
const TIPOS_LOGO = ["image/png", "image/jpeg", "image/webp"];

function mensajeDeError(err: unknown): string {
  return (err as { message?: string })?.message ?? "error desconocido";
}

export default function ConfiguracionEmpresa() {
  const { config, cargando, error: errorCarga, recargar } = useConfiguracion();

  const [form, setForm] = useState<FormState | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    if (config) {
      setForm(desdeConfig(config));
    }
  }, [config]);

  function cambiar(campo: keyof FormState, valor: string | boolean) {
    setForm((f) => (f ? ({ ...f, [campo]: valor } as FormState) : f));
  }

  async function elegirLogo(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) {
      return;
    }
    setErrorForm(null);
    setMensaje(null);

    if (!TIPOS_LOGO.includes(archivo.type)) {
      setErrorForm("El logo debe ser una imagen PNG, JPG o WebP.");
      return;
    }
    if (archivo.size > 2 * 1024 * 1024) {
      setErrorForm("El logo no puede pesar más de 2 MB.");
      return;
    }

    try {
      setSubiendo(true);
      const url = await subirLogo(archivo);
      cambiar("logo_url", url);
      setMensaje("Logo subido. Pulsa Guardar configuración para aplicarlo.");
    } catch (err) {
      setErrorForm("No se pudo subir el logo: " + mensajeDeError(err));
    } finally {
      setSubiendo(false);
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!form) {
      return;
    }
    setErrorForm(null);
    setMensaje(null);

    const validez = aNumero(form.validez_dias);
    const anticipo = aNumero(form.anticipo_porcentaje);
        const metodos = form.metodos_pago
      .split(",")
      .map((m) => m.trim())
      .filter((m) => m !== "");
    const porcentaje = aNumero(form.impuesto_porcentaje);
    const telefonoLimpio = form.telefono_whatsapp.replace(/\D/g, "");

    if (!form.nombre_comercial.trim()) {
      setErrorForm("Escribe el nombre comercial.");
      return;
    }
    if (form.telefono_whatsapp.trim() !== "" && telefonoLimpio.length < 7) {
      setErrorForm("El número de WhatsApp parece incompleto.");
      return;
    }
    if (metodos.length === 0) {
      setErrorForm("Escribe al menos un método de pago.");
      return;
    }
    if (anticipo === null || anticipo < 0 || anticipo > 100) {
      setErrorForm("El anticipo debe estar entre 0 y 100 %.");
      return;
    }
    if (validez === null || !Number.isInteger(validez) || validez < 1) {
      setErrorForm("Los días de validez deben ser un número entero mayor a 0.");
      return;
    }
    if (
      form.aplicar_impuestos &&
      (porcentaje === null || porcentaje < 0 || porcentaje >= 100)
    ) {
      setErrorForm("El porcentaje del impuesto debe estar entre 0 y menos de 100.");
      return;
    }

    const datos: ConfiguracionDatos = {
      nombre_comercial: form.nombre_comercial.trim(),
      logo_url: form.logo_url.trim() || null,
      telefono_whatsapp: form.telefono_whatsapp.trim() || null,
      tiktok: form.tiktok.trim() || null,
      instagram: form.instagram.trim() || null,
      facebook: form.facebook.trim() || null,
      correo: form.correo.trim() || null,
      direccion: form.direccion.trim() || null,
      aplicar_impuestos: form.aplicar_impuestos,
      impuesto_nombre: form.impuesto_nombre.trim() || "IGV",
      impuesto_porcentaje: porcentaje ?? 18,
      validez_dias: validez,
      anticipo_porcentaje: anticipo,
      metodos_pago: metodos,
      condiciones_comerciales: form.condiciones_comerciales.trim() || null,
      control_inventario: form.control_inventario,
    };

    try {
      setGuardando(true);
      await guardarConfiguracion(datos);
      await recargar();
      setMensaje("Configuración guardada correctamente.");
    } catch (err) {
      setErrorForm("No se pudo guardar: " + mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return <h2 className="p-6">Cargando configuración...</h2>;
  }

    if (config && !form) {
    return <h2 className="p-6">Cargando configuración...</h2>;
  }

  if (!config || !form) {
    return (
      <div className="p-6 space-y-3">
        <p className="text-red-600">No se pudo cargar la configuración.</p>
        {errorCarga && (
          <p className="text-sm text-gray-700">
            Detalle técnico: {errorCarga}
          </p>
        )}
        <button
          type="button"
          onClick={() => recargar()}
          className="border px-4 py-2 rounded"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">Configuración</h1>

      <AvisoFlotante mensaje={mensaje} onCerrar={() => setMensaje(null)} />

      <form onSubmit={guardar} className="space-y-6">
        <section className="bg-white p-6 rounded-lg shadow space-y-4">
          <h2 className="text-xl font-bold">Marca</h2>

          <div>
            <label className="block text-sm font-medium mb-1">
              Nombre comercial *
            </label>
            <input
              className={claseCampo}
              value={form.nombre_comercial}
              onChange={(e) => cambiar("nombre_comercial", e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Logo</label>
            <div className="flex items-center gap-4 flex-wrap">
              {form.logo_url ? (
                <img
                  src={form.logo_url}
                  alt="Logo"
                  className="h-20 w-20 object-contain border rounded bg-white"
                />
              ) : (
                <div className="h-20 w-20 border rounded flex items-center justify-center text-gray-400 text-sm">
                  Sin logo
                </div>
              )}
              <div className="space-y-2">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={elegirLogo}
                  disabled={subiendo}
                />
                {subiendo && (
                  <p className="text-sm text-gray-500">Subiendo logo...</p>
                )}
                {form.logo_url && (
                  <button
                    type="button"
                    onClick={() => cambiar("logo_url", "")}
                    className="text-red-600 text-sm"
                  >
                    Quitar logo
                  </button>
                )}
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              PNG, JPG o WebP de hasta 2 MB. Se verá en el menú y en las
              cotizaciones.
            </p>
          </div>
        </section>

        <section className="bg-white p-6 rounded-lg shadow space-y-4">
          <h2 className="text-xl font-bold">Contacto y redes sociales</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Número de WhatsApp
              </label>
              <input
                className={claseCampo}
                value={form.telefono_whatsapp}
                onChange={(e) => cambiar("telefono_whatsapp", e.target.value)}
                placeholder="+51 999 999 999"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">TikTok</label>
              <input
                className={claseCampo}
                value={form.tiktok}
                onChange={(e) => cambiar("tiktok", e.target.value)}
                placeholder="@tuusuario"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Instagram</label>
              <input
                className={claseCampo}
                value={form.instagram}
                onChange={(e) => cambiar("instagram", e.target.value)}
                placeholder="@tuusuario (opcional)"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Facebook</label>
              <input
                className={claseCampo}
                value={form.facebook}
                onChange={(e) => cambiar("facebook", e.target.value)}
                placeholder="Opcional"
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
              <label className="block text-sm font-medium mb-1">Dirección</label>
              <input
                className={claseCampo}
                value={form.direccion}
                onChange={(e) => cambiar("direccion", e.target.value)}
                placeholder="Opcional"
              />
            </div>
          </div>
        </section>

        <section className="bg-white p-6 rounded-lg shadow space-y-4">
          <h2 className="text-xl font-bold">Cotizaciones</h2>
            <div className="max-w-xs">
            <label className="block text-sm font-medium mb-1">
              Anticipo estándar (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="any"
              className={claseCampo}
              value={form.anticipo_porcentaje}
              onChange={(e) => cambiar("anticipo_porcentaje", e.target.value)}
            />
            <p className="text-xs text-gray-500 mt-1">
              Se rellena solo en cada cotización y se puede cambiar en cada
              pedido.
            </p>
          </div>
          <div className="max-w-xs">
            <label className="block text-sm font-medium mb-1">
              Días de validez de una cotización
            </label>
            <input
              type="number"
              min="1"
              step="1"
              className={claseCampo}
              value={form.validez_dias}
              onChange={(e) => cambiar("validez_dias", e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Condiciones comerciales
            </label>
            <textarea
              rows={5}
              className={claseCampo}
              value={form.condiciones_comerciales}
              onChange={(e) =>
                cambiar("condiciones_comerciales", e.target.value)
              }
              placeholder="Ej: El pedido se confirma con el anticipo. Cambios de fecha con 48 horas de anticipación..."
            />
            <p className="text-xs text-gray-500 mt-1">
              Este texto aparecerá al final de cada cotización.
            </p>
          </div>
        </section>

        <section className="bg-white p-6 rounded-lg shadow space-y-4">
          <h2 className="text-xl font-bold">Pagos, impuestos e inventario</h2>

          <div>
            <label className="block text-sm font-medium mb-1">
              Métodos de pago (separados por coma)
            </label>
            <input
              className={claseCampo}
              value={form.metodos_pago}
              onChange={(e) => cambiar("metodos_pago", e.target.value)}
              placeholder="Efectivo, Yape, Plin, Transferencia, Tarjeta"
            />
            <p className="text-xs text-gray-500 mt-1">
              Aparecerán al registrar pagos y anticipos.
            </p>
          </div>
          <p className="text-sm text-gray-500">
            La moneda del sistema es el sol peruano (S/).
          </p>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.aplicar_impuestos}
              onChange={(e) => cambiar("aplicar_impuestos", e.target.checked)}
            />
            <span>Mostrar impuestos en las cotizaciones</span>
          </label>

          {form.aplicar_impuestos && (
            <div className="grid sm:grid-cols-2 gap-4 max-w-md">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Nombre del impuesto
                </label>
                <input
                  className={claseCampo}
                  value={form.impuesto_nombre}
                  onChange={(e) => cambiar("impuesto_nombre", e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Porcentaje (%)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  className={claseCampo}
                  value={form.impuesto_porcentaje}
                  onChange={(e) =>
                    cambiar("impuesto_porcentaje", e.target.value)
                  }
                />
              </div>
            </div>
          )}

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.control_inventario}
              onChange={(e) => cambiar("control_inventario", e.target.checked)}
            />
            <span>
              Activar control de inventario (se usará en una etapa posterior)
            </span>
          </label>
        </section>

        {errorForm && <p className="text-sm text-red-600">{errorForm}</p>}

        <button
          type="submit"
          disabled={guardando || subiendo}
          className="bg-green-600 text-white px-6 py-2 rounded disabled:opacity-50"
        >
          {guardando ? "Guardando..." : "Guardar configuración"}
        </button>
      </form>
    </div>
  );
}
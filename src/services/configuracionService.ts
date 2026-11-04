import { supabase } from "../lib/supabase";
import { Configuracion, ConfiguracionDatos } from "../types/configuracion";

export async function obtenerConfiguracion(): Promise<Configuracion> {
  const { data, error } = await supabase
    .from("configuracion_empresa")
    .select("*")
    .eq("id", true)
    .single();

  if (error) {
    throw error;
  }

  return data as Configuracion;
}

export async function guardarConfiguracion(datos: ConfiguracionDatos) {
  const { error } = await supabase
    .from("configuracion_empresa")
    .update(datos)
    .eq("id", true);

  if (error) {
    throw error;
  }
}

// Sube el logo y devuelve su dirección pública
export async function subirLogo(archivo: File): Promise<string> {
  const extension = archivo.name.split(".").pop()?.toLowerCase() ?? "png";
  const ruta = `logo-${Date.now()}.${extension}`;

  const { error } = await supabase.storage
    .from("marca")
    .upload(ruta, archivo, { contentType: archivo.type, cacheControl: "3600" });

  if (error) {
    throw error;
  }

  return supabase.storage.from("marca").getPublicUrl(ruta).data.publicUrl;
}
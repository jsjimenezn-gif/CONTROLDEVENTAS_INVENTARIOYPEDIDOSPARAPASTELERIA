import { supabase } from "../lib/supabase";
import { Cliente, ClienteDatos } from "../types/cliente";

export async function obtenerClientes(): Promise<Cliente[]> {
  const { data, error } = await supabase
    .from("clientes")
    .select("*")
    .eq("activo", true)
    .order("nombre");

  if (error) {
    throw error;
  }

  return (data ?? []) as Cliente[];
}

// Devuelve el cliente creado (se usará también desde las cotizaciones)
export async function crearCliente(datos: ClienteDatos): Promise<Cliente> {
  const { data, error } = await supabase
    .from("clientes")
    .insert(datos)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as Cliente;
}

export async function actualizarCliente(id: string, datos: ClienteDatos) {
  const { error } = await supabase.from("clientes").update(datos).eq("id", id);
  if (error) {
    throw error;
  }
}

// No se borra de verdad: se oculta, para conservar su historial
export async function archivarCliente(id: string) {
  const { error } = await supabase
    .from("clientes")
    .update({ activo: false })
    .eq("id", id);
  if (error) {
    throw error;
  }
}
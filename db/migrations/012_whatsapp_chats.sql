-- 012: chats de WhatsApp dentro del panel
-- Ejecutar después de 011.
--
-- El servicio de la carpeta whatsapp/ (conexión NO oficial a WhatsApp) escribe aquí
-- los mensajes que llegan y envía los que el panel deja como 'pendiente'.
-- El servicio usa la clave service_role (se salta RLS); el panel usa la anon con sesión.

-- 1. Estado de la conexión (una sola fila)
create table public.wa_conexion (
  id boolean primary key default true check (id),
  estado text not null default 'desconectado'
    check (estado in ('desconectado', 'esperando_qr', 'conectado')),
  qr text,                 -- imagen del código QR (data URL) mientras se espera el escaneo
  numero text,             -- número vinculado
  actualizado_en timestamptz not null default now()
);
insert into public.wa_conexion (id) values (true);

-- 2. Chats (uno por contacto; los grupos no se guardan)
create table public.wa_chats (
  jid text primary key,    -- identificador de WhatsApp: 51999888777@s.whatsapp.net
  telefono text,           -- solo dígitos, con código de país
  nombre text,             -- nombre que el contacto tiene en su WhatsApp
  cliente_id uuid references public.clientes(id) on delete set null,
  ultimo_mensaje text,
  ultimo_en timestamptz,
  no_leidos integer not null default 0 check (no_leidos >= 0),
  creado_en timestamptz not null default now()
);
create index wa_chats_ultimo_idx on public.wa_chats (ultimo_en desc nulls last);

-- 3. Mensajes
create table public.wa_mensajes (
  id uuid primary key default gen_random_uuid(),
  wa_id text unique,       -- id del mensaje en WhatsApp (null mientras está pendiente)
  chat_jid text not null references public.wa_chats(jid) on delete cascade,
  de_mi boolean not null,
  texto text not null check (length(texto) between 1 and 4096),
  tipo text not null default 'texto',  -- texto, imagen, audio, documento...
  estado text not null default 'recibido'
    check (estado in ('recibido', 'pendiente', 'enviado', 'error')),
  error text,
  enviado_por uuid default auth.uid(),
  creado_en timestamptz not null default now()
);
create index wa_mensajes_chat_idx on public.wa_mensajes (chat_jid, creado_en);
create index wa_mensajes_pendientes_idx on public.wa_mensajes (creado_en)
  where estado = 'pendiente';

-- 4. Al crear un chat se vincula con el cliente que tiene ese teléfono
create or replace function public.wa_vincular_cliente()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if NEW.cliente_id is null and NEW.telefono is not null then
    select c.id into NEW.cliente_id
    from public.clientes c
    where c.activo
      and length(NEW.telefono) >= 7
      and right(regexp_replace(c.telefono, '\D', '', 'g'), 9) = right(NEW.telefono, 9)
    order by c.creado_en
    limit 1;
  end if;
  return NEW;
end;
$$;

create trigger trg_wa_chats_cliente
before insert or update of telefono on public.wa_chats
for each row execute function public.wa_vincular_cliente();

-- 5. Cada mensaje actualiza el resumen del chat
create or replace function public.wa_resumen_chat()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.wa_chats
  set ultimo_mensaje = left(NEW.texto, 200),
      ultimo_en = greatest(coalesce(ultimo_en, NEW.creado_en), NEW.creado_en),
      no_leidos = case when NEW.de_mi then 0 else no_leidos + 1 end
  where jid = NEW.chat_jid;
  return NEW;
end;
$$;

create trigger trg_wa_mensajes_resumen
after insert on public.wa_mensajes
for each row execute function public.wa_resumen_chat();

-- 6. Marcar un chat como leído desde el panel
create or replace function public.wa_marcar_leido(p_jid text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_miembro() then
    raise exception 'Sin permiso';
  end if;
  update public.wa_chats set no_leidos = 0 where jid = p_jid and no_leidos <> 0;
end;
$$;
revoke execute on function public.wa_marcar_leido(text) from public, anon;
grant execute on function public.wa_marcar_leido(text) to authenticated;

-- 7. Seguridad: los miembros leen todo y solo pueden dejar mensajes salientes pendientes
alter table public.wa_conexion enable row level security;
alter table public.wa_chats enable row level security;
alter table public.wa_mensajes enable row level security;

create policy "Miembros ven la conexion"
on public.wa_conexion for select to authenticated
using (public.es_miembro());

create policy "Miembros ven los chats"
on public.wa_chats for select to authenticated
using (public.es_miembro());

create policy "Miembros ven los mensajes"
on public.wa_mensajes for select to authenticated
using (public.es_miembro());

create policy "Miembros envian mensajes"
on public.wa_mensajes for insert to authenticated
with check (
  public.es_miembro()
  and de_mi
  and estado = 'pendiente'
  and wa_id is null
  and tipo = 'texto'
  and enviado_por = auth.uid()
);
-- Sin update/delete desde el panel: solo el servicio cambia el estado.

-- 8. Tiempo real: el panel ve llegar los mensajes sin recargar
alter publication supabase_realtime add table public.wa_conexion;
alter publication supabase_realtime add table public.wa_chats;
alter publication supabase_realtime add table public.wa_mensajes;

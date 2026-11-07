-- 005: anticipo estándar y catálogo de clientes
-- Ejecutar después de 004.

-- Anticipo estándar (editable)
alter table public.configuracion_empresa
  add column anticipo_porcentaje numeric(5,2) not null default 50
  check (anticipo_porcentaje >= 0 and anticipo_porcentaje <= 100);

-- Clientes
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text not null
    check (length(regexp_replace(telefono, '\D', '', 'g')) >= 7),
  correo text,
  direccion_entrega text,
  observaciones text,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index clientes_nombre_idx on public.clientes (nombre);

-- No permite dos clientes activos con el mismo teléfono
create unique index clientes_telefono_unico
  on public.clientes ((regexp_replace(telefono, '\D', '', 'g')))
  where activo;

create trigger trg_clientes_actualizado
before update on public.clientes
for each row execute function public.tocar_actualizado_en();

alter table public.clientes enable row level security;

create policy "Ver clientes con sesion"
on public.clientes for select to authenticated using (true);

create policy "Admin gestiona clientes"
on public.clientes for all to authenticated
using (public.es_admin()) with check (public.es_admin());

-- 003: catálogo de adicionales y precios por cantidad de cada receta
-- Ejecutar después de 002.

-- Catálogo de adicionales
create table public.adicionales (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  categoria text,
  costo_unitario numeric(14,4) not null default 0 check (costo_unitario >= 0),
  precio_cliente numeric(14,4) not null default 0 check (precio_cliente >= 0),
  observaciones text,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index adicionales_nombre_idx on public.adicionales (nombre);

create trigger trg_adicionales_actualizado
before update on public.adicionales
for each row execute function public.tocar_actualizado_en();

-- Precios por cantidad de cada receta (unidad, docena, mayor...)
create table public.receta_precios (
  id uuid primary key default gen_random_uuid(),
  receta_id uuid not null references public.recetas(id) on delete cascade,
  etiqueta text not null,
  cantidad_minima numeric(14,4) not null check (cantidad_minima > 0),
  precio_unitario numeric(14,4) not null check (precio_unitario >= 0),
  creado_en timestamptz not null default now(),
  unique (receta_id, cantidad_minima)
);

create index receta_precios_receta_idx on public.receta_precios (receta_id);

-- Seguridad (RLS)
alter table public.adicionales enable row level security;
alter table public.receta_precios enable row level security;

create policy "Ver adicionales con sesion"
on public.adicionales for select to authenticated using (true);

create policy "Admin gestiona adicionales"
on public.adicionales for all to authenticated
using (public.es_admin()) with check (public.es_admin());

create policy "Ver precios con sesion"
on public.receta_precios for select to authenticated using (true);

create policy "Admin gestiona precios"
on public.receta_precios for all to authenticated
using (public.es_admin()) with check (public.es_admin());

-- Guarda el precio por unidad y las escalas de una receta en una sola operación
create or replace function public.guardar_precios_receta(
  p_receta_id uuid,
  p_precio_unidad numeric,
  p_precios jsonb
)
returns void
language plpgsql
as $$
begin
  update public.recetas
  set precio_venta_unidad = p_precio_unidad
  where id = p_receta_id;

  if not found then
    raise exception 'La receta no existe o no tienes permiso para modificarla';
  end if;

  delete from public.receta_precios where receta_id = p_receta_id;

  insert into public.receta_precios (receta_id, etiqueta, cantidad_minima, precio_unitario)
  select
    p_receta_id,
    t.x->>'etiqueta',
    (t.x->>'cantidad_minima')::numeric,
    (t.x->>'precio_unitario')::numeric
  from jsonb_array_elements(coalesce(p_precios, '[]'::jsonb)) as t(x);
end;
$$;

revoke execute on function public.guardar_precios_receta(uuid, numeric, jsonb) from public;
grant execute on function public.guardar_precios_receta(uuid, numeric, jsonb) to authenticated;

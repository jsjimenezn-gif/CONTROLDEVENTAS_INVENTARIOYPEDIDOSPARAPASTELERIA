-- 002: recetas, ingredientes, presentaciones y guardado transaccional
-- Ejecutar después de 001.

-- 1. Función genérica para la fecha de actualización
create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
as $$
begin
  NEW.actualizado_en := now();
  return NEW;
end;
$$;

-- 2. Recetas
create table public.recetas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  categoria text,
  foto_url text,
  rendimiento numeric(14,4) not null default 1 check (rendimiento > 0),
  unidad_rendimiento text not null default 'unidad',
  mano_obra numeric(14,4) not null default 0 check (mano_obra >= 0),
  costo_electricidad numeric(14,4) not null default 0 check (costo_electricidad >= 0),
  costo_gas numeric(14,4) not null default 0 check (costo_gas >= 0),
  costo_agua numeric(14,4) not null default 0 check (costo_agua >= 0),
  otros_indirectos numeric(14,4) not null default 0 check (otros_indirectos >= 0),
  margen_objetivo numeric(5,2) not null default 40
    check (margen_objetivo >= 0 and margen_objetivo < 100),
  precio_venta_unidad numeric(14,4) check (precio_venta_unidad >= 0),
  estado text not null default 'borrador' check (estado in ('borrador', 'activa')),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index recetas_nombre_idx on public.recetas (nombre);
create index recetas_categoria_idx on public.recetas (categoria);

create trigger trg_recetas_actualizado
before update on public.recetas
for each row execute function public.tocar_actualizado_en();

-- 3. Ingredientes de cada receta
create table public.receta_ingredientes (
  id uuid primary key default gen_random_uuid(),
  receta_id uuid not null references public.recetas(id) on delete cascade,
  insumo_id uuid not null references public.insumos(id) on delete restrict,
  cantidad numeric(14,6) not null check (cantidad > 0),
  unidad text not null check (unidad in ('kg', 'g', 'l', 'ml', 'unidad')),
  orden integer not null default 0
);

create index receta_ingredientes_receta_idx on public.receta_ingredientes (receta_id);
create index receta_ingredientes_insumo_idx on public.receta_ingredientes (insumo_id);

-- 4. Presentaciones (tamaños) de una receta
create table public.receta_presentaciones (
  id uuid primary key default gen_random_uuid(),
  receta_id uuid not null references public.recetas(id) on delete cascade,
  nombre text not null,
  factor numeric(10,4) not null default 1 check (factor > 0),
  rendimiento numeric(14,4) check (rendimiento > 0),
  precio_venta numeric(14,4) check (precio_venta >= 0),
  creado_en timestamptz not null default now()
);

create index receta_presentaciones_receta_idx on public.receta_presentaciones (receta_id);

-- 5. Validar que la unidad del ingrediente sea compatible con el insumo
create or replace function public.validar_unidad_ingrediente()
returns trigger
language plpgsql
as $$
declare
  base_insumo text;
  base_ingrediente text;
begin
  select unidad_base into base_insumo
  from public.insumos
  where id = NEW.insumo_id;

  base_ingrediente := case
    when NEW.unidad in ('kg', 'g') then 'g'
    when NEW.unidad in ('l', 'ml') then 'ml'
    else 'unidad'
  end;

  if base_insumo is distinct from base_ingrediente then
    raise exception 'Unidad incompatible: el insumo se mide en % y el ingrediente en %',
      base_insumo, NEW.unidad;
  end if;

  return NEW;
end;
$$;

create trigger trg_validar_unidad_ingrediente
before insert or update on public.receta_ingredientes
for each row execute function public.validar_unidad_ingrediente();

-- 6. Guardar receta + ingredientes en una sola operación
create or replace function public.guardar_receta(
  p_id uuid,
  p_datos jsonb,
  p_ingredientes jsonb
)
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
begin
  v_id := coalesce(p_id, gen_random_uuid());

  insert into public.recetas (
    id, nombre, descripcion, categoria, rendimiento, unidad_rendimiento,
    mano_obra, costo_electricidad, costo_gas, costo_agua, otros_indirectos,
    margen_objetivo, precio_venta_unidad, estado
  )
  values (
    v_id,
    p_datos->>'nombre',
    nullif(p_datos->>'descripcion', ''),
    nullif(p_datos->>'categoria', ''),
    coalesce((p_datos->>'rendimiento')::numeric, 1),
    coalesce(nullif(p_datos->>'unidad_rendimiento', ''), 'unidad'),
    coalesce((p_datos->>'mano_obra')::numeric, 0),
    coalesce((p_datos->>'costo_electricidad')::numeric, 0),
    coalesce((p_datos->>'costo_gas')::numeric, 0),
    coalesce((p_datos->>'costo_agua')::numeric, 0),
    coalesce((p_datos->>'otros_indirectos')::numeric, 0),
    coalesce((p_datos->>'margen_objetivo')::numeric, 40),
    (p_datos->>'precio_venta_unidad')::numeric,
    coalesce(nullif(p_datos->>'estado', ''), 'borrador')
  )
  on conflict (id) do update set
    nombre = excluded.nombre,
    descripcion = excluded.descripcion,
    categoria = excluded.categoria,
    rendimiento = excluded.rendimiento,
    unidad_rendimiento = excluded.unidad_rendimiento,
    mano_obra = excluded.mano_obra,
    costo_electricidad = excluded.costo_electricidad,
    costo_gas = excluded.costo_gas,
    costo_agua = excluded.costo_agua,
    otros_indirectos = excluded.otros_indirectos,
    margen_objetivo = excluded.margen_objetivo,
    precio_venta_unidad = excluded.precio_venta_unidad,
    estado = excluded.estado;

  delete from public.receta_ingredientes where receta_id = v_id;

  insert into public.receta_ingredientes (receta_id, insumo_id, cantidad, unidad, orden)
  select
    v_id,
    (t.x->>'insumo_id')::uuid,
    (t.x->>'cantidad')::numeric,
    t.x->>'unidad',
    (t.ord - 1)::integer
  from jsonb_array_elements(coalesce(p_ingredientes, '[]'::jsonb))
       with ordinality as t(x, ord);

  return v_id;
end;
$$;

revoke execute on function public.guardar_receta(uuid, jsonb, jsonb) from public;
grant execute on function public.guardar_receta(uuid, jsonb, jsonb) to authenticated;

-- 7. Seguridad (RLS)
alter table public.recetas enable row level security;
alter table public.receta_ingredientes enable row level security;
alter table public.receta_presentaciones enable row level security;

create policy "Ver recetas con sesion"
on public.recetas for select to authenticated using (true);

create policy "Admin gestiona recetas"
on public.recetas for all to authenticated
using (public.es_admin()) with check (public.es_admin());

create policy "Ver ingredientes con sesion"
on public.receta_ingredientes for select to authenticated using (true);

create policy "Admin gestiona ingredientes"
on public.receta_ingredientes for all to authenticated
using (public.es_admin()) with check (public.es_admin());

create policy "Ver presentaciones con sesion"
on public.receta_presentaciones for select to authenticated using (true);

create policy "Admin gestiona presentaciones"
on public.receta_presentaciones for all to authenticated
using (public.es_admin()) with check (public.es_admin());

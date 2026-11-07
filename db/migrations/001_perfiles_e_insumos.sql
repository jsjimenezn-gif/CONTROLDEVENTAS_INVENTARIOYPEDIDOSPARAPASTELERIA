-- 001: perfiles y roles, insumos e historial de precios
-- Ejecutar en el SQL Editor de Supabase (una sola vez).

-- 1. Perfiles y roles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text,
  rol text not null default 'empleado' check (rol in ('admin', 'empleado')),
  creado_en timestamptz not null default now()
);

-- El usuario administrador debe existir antes (Authentication > Users).
-- Si se crea después, vuelve a ejecutar este INSERT.
insert into public.profiles (id, nombre, rol)
select id, email, 'admin' from auth.users
on conflict (id) do nothing;

create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and rol = 'admin'
  );
$$;

alter table public.profiles enable row level security;

create policy "Ver perfil propio o ser admin"
on public.profiles for select to authenticated
using (id = auth.uid() or public.es_admin());

create policy "Solo admin modifica perfiles"
on public.profiles for all to authenticated
using (public.es_admin())
with check (public.es_admin());

-- 2. Insumos
create table if not exists public.insumos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  categoria text,
  marca_proveedor text,
  precio_compra numeric(14,4) not null check (precio_compra >= 0),
  cantidad_comprada numeric(14,6) not null check (cantidad_comprada > 0),
  unidad_compra text not null check (unidad_compra in ('kg', 'g', 'l', 'ml', 'unidad')),
  cantidad_neta numeric(14,6) check (cantidad_neta > 0),
  unidad_base text generated always as (
    case
      when unidad_compra in ('kg', 'g') then 'g'
      when unidad_compra in ('l', 'ml') then 'ml'
      else 'unidad'
    end
  ) stored,
  costo_unitario numeric generated always as (
    precio_compra / (
      coalesce(cantidad_neta, cantidad_comprada)
      * case when unidad_compra in ('kg', 'l') then 1000 else 1 end
    )
  ) stored,
  stock_actual numeric(14,6) check (stock_actual >= 0),
  stock_minimo numeric(14,6) check (stock_minimo >= 0),
  observaciones text,
  activo boolean not null default true,
  precio_actualizado_en timestamptz not null default now(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index if not exists insumos_nombre_idx on public.insumos (nombre);
create index if not exists insumos_categoria_idx on public.insumos (categoria);

-- 3. Historial de precios
create table if not exists public.historial_precios_insumos (
  id uuid primary key default gen_random_uuid(),
  insumo_id uuid not null references public.insumos(id) on delete cascade,
  precio_compra numeric(14,4) not null,
  cantidad_comprada numeric(14,6) not null,
  unidad_compra text not null,
  cantidad_neta numeric(14,6),
  costo_unitario numeric not null,
  registrado_en timestamptz not null default now(),
  registrado_por uuid default auth.uid()
);

create index if not exists historial_insumo_idx
on public.historial_precios_insumos (insumo_id, registrado_en desc);

-- 4. Triggers
create or replace function public.insumos_antes_de_guardar()
returns trigger
language plpgsql
as $$
begin
  NEW.actualizado_en := now();
  if TG_OP = 'INSERT'
     or NEW.precio_compra is distinct from OLD.precio_compra
     or NEW.cantidad_comprada is distinct from OLD.cantidad_comprada
     or NEW.unidad_compra is distinct from OLD.unidad_compra
     or NEW.cantidad_neta is distinct from OLD.cantidad_neta then
    NEW.precio_actualizado_en := now();
  end if;
  return NEW;
end;
$$;

create trigger trg_insumos_antes
before insert or update on public.insumos
for each row execute function public.insumos_antes_de_guardar();

create or replace function public.insumos_guardar_historial()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if TG_OP = 'INSERT'
     or NEW.precio_compra is distinct from OLD.precio_compra
     or NEW.cantidad_comprada is distinct from OLD.cantidad_comprada
     or NEW.unidad_compra is distinct from OLD.unidad_compra
     or NEW.cantidad_neta is distinct from OLD.cantidad_neta then
    insert into public.historial_precios_insumos
      (insumo_id, precio_compra, cantidad_comprada, unidad_compra, cantidad_neta, costo_unitario)
    values
      (NEW.id, NEW.precio_compra, NEW.cantidad_comprada, NEW.unidad_compra, NEW.cantidad_neta, NEW.costo_unitario);
  end if;
  return NEW;
end;
$$;

create trigger trg_insumos_historial
after insert or update on public.insumos
for each row execute function public.insumos_guardar_historial();

-- 5. Seguridad (RLS)
alter table public.insumos enable row level security;
alter table public.historial_precios_insumos enable row level security;

create policy "Ver insumos con sesion"
on public.insumos for select to authenticated
using (true);

create policy "Admin gestiona insumos"
on public.insumos for all to authenticated
using (public.es_admin())
with check (public.es_admin());

create policy "Ver historial con sesion"
on public.historial_precios_insumos for select to authenticated
using (true);

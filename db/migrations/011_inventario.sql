-- 011: control de inventario (compras, producción, mermas y conteos)
-- Ejecutar después de 010.
--
-- El stock de cada insumo se guarda en su unidad base (g, ml o unidad) en
-- insumos.stock_actual. Un insumo con stock_actual NULL no tiene control de stock.
-- Cada cambio de stock deja un movimiento: el kardex del insumo.

-- 1. Movimientos (kardex)
create table public.movimientos_inventario (
  id uuid primary key default gen_random_uuid(),
  insumo_id uuid not null references public.insumos(id) on delete restrict,
  tipo text not null
    check (tipo in ('inicial', 'compra', 'produccion', 'merma', 'ajuste')),
  cantidad numeric(14,6) not null check (cantidad <> 0), -- + entra, - sale (unidad base)
  stock_anterior numeric(14,6) not null,
  stock_nuevo numeric(14,6) not null check (stock_nuevo >= 0),
  costo_total numeric(14,4),          -- compras: lo pagado; salidas: valor al costo del momento
  receta_id uuid references public.recetas(id) on delete set null,
  produccion_id uuid,                 -- agrupa los consumos de una misma producción
  referencia text,
  motivo text,
  creado_por uuid default auth.uid(),
  creado_en timestamptz not null default now()
);

create index movimientos_insumo_idx
  on public.movimientos_inventario (insumo_id, creado_en desc);
create index movimientos_fecha_idx
  on public.movimientos_inventario (creado_en desc);
create index movimientos_produccion_idx
  on public.movimientos_inventario (produccion_id)
  where produccion_id is not null;

alter table public.movimientos_inventario enable row level security;

create policy "Miembros ven movimientos"
on public.movimientos_inventario for select to authenticated
using (public.es_miembro());

create policy "Admin registra movimientos"
on public.movimientos_inventario for insert to authenticated
with check (public.es_admin());
-- Sin políticas de update/delete: los movimientos no se modifican ni se borran.

-- 2. Factor de conversión a unidad base
create or replace function public.factor_unidad(p_unidad text)
returns numeric
language sql
immutable
as $$
  select case when p_unidad in ('kg', 'l') then 1000 else 1 end::numeric;
$$;

create or replace function public.unidad_base_de(p_unidad text)
returns text
language sql
immutable
as $$
  select case
    when p_unidad in ('kg', 'g') then 'g'
    when p_unidad in ('l', 'ml') then 'ml'
    else 'unidad'
  end;
$$;

-- 3. Mueve el stock de un insumo y registra el movimiento (uso interno de las funciones)
create or replace function public.mover_stock_insumo(
  p_insumo_id uuid,
  p_delta numeric,
  p_tipo text,
  p_costo_total numeric default null,
  p_receta_id uuid default null,
  p_produccion_id uuid default null,
  p_referencia text default null,
  p_motivo text default null
)
returns numeric
language plpgsql
as $$
declare
  v_nombre text;
  v_base text;
  v_anterior numeric;
  v_nuevo numeric;
  v_delta numeric := round(p_delta, 6);
begin
  if v_delta = 0 then
    raise exception 'La cantidad del movimiento no puede ser 0';
  end if;

  select nombre, unidad_base, coalesce(stock_actual, 0)
    into v_nombre, v_base, v_anterior
  from public.insumos
  where id = p_insumo_id and activo
  for update;

  if not found then
    raise exception 'El insumo no existe o está archivado';
  end if;

  v_nuevo := v_anterior + v_delta;
  if v_nuevo < 0 then
    raise exception 'Stock insuficiente de %: hay % %, se necesitan % %',
      v_nombre, round(v_anterior, 2), v_base, round(-v_delta, 2), v_base;
  end if;

  -- Marca el cambio como hecho desde inventario para que el trigger no lo duplique
  perform set_config('app.movimiento_inventario', '1', true);
  update public.insumos set stock_actual = v_nuevo where id = p_insumo_id;
  perform set_config('app.movimiento_inventario', '', true);

  insert into public.movimientos_inventario
    (insumo_id, tipo, cantidad, stock_anterior, stock_nuevo, costo_total,
     receta_id, produccion_id, referencia, motivo)
  values
    (p_insumo_id, p_tipo, v_delta, v_anterior, v_nuevo, p_costo_total,
     p_receta_id, p_produccion_id, nullif(trim(p_referencia), ''),
     nullif(trim(p_motivo), ''));

  return v_nuevo;
end;
$$;

-- 4. Si el stock se cambia a mano desde Insumos, también queda registrado
create or replace function public.insumos_registrar_cambio_stock()
returns trigger
language plpgsql
as $$
declare
  v_anterior numeric;
begin
  if coalesce(current_setting('app.movimiento_inventario', true), '') = '1' then
    return NEW;
  end if;
  if NEW.stock_actual is null then
    return NEW; -- se desactivó el control de stock de este insumo
  end if;

  v_anterior := case when TG_OP = 'INSERT' then 0 else coalesce(OLD.stock_actual, 0) end;
  if NEW.stock_actual = v_anterior then
    return NEW;
  end if;

  insert into public.movimientos_inventario
    (insumo_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo)
  values (
    NEW.id,
    case when TG_OP = 'INSERT' or OLD.stock_actual is null then 'inicial' else 'ajuste' end,
    NEW.stock_actual - v_anterior,
    v_anterior,
    NEW.stock_actual,
    'Editado desde la ficha del insumo'
  );
  return NEW;
end;
$$;

create trigger trg_insumos_cambio_stock
after insert or update of stock_actual on public.insumos
for each row execute function public.insumos_registrar_cambio_stock();

-- 5. Compra: suma stock y, si se pide, actualiza el precio del insumo
create or replace function public.registrar_compra_insumo(
  p_insumo_id uuid,
  p_cantidad numeric,
  p_unidad text,
  p_precio_total numeric,
  p_actualizar_precio boolean default true,
  p_referencia text default null
)
returns numeric
language plpgsql
as $$
declare
  i public.insumos%rowtype;
  v_ratio_neto numeric;
  v_delta numeric;
begin
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad comprada debe ser mayor a 0';
  end if;
  if p_precio_total is null or p_precio_total < 0 then
    raise exception 'El precio pagado no puede ser negativo';
  end if;

  select * into i from public.insumos where id = p_insumo_id and activo;
  if not found then
    raise exception 'El insumo no existe o está archivado';
  end if;
  if public.unidad_base_de(p_unidad) <> i.unidad_base then
    raise exception 'La unidad % no es compatible con %, que se mide en %',
      p_unidad, i.nombre, i.unidad_base;
  end if;

  -- Se suma la parte aprovechable, igual que en el costo del insumo
  v_ratio_neto := coalesce(i.cantidad_neta / i.cantidad_comprada, 1);
  v_delta := p_cantidad * public.factor_unidad(p_unidad) * v_ratio_neto;

  if p_actualizar_precio and p_precio_total > 0 then
    update public.insumos
    set precio_compra = p_precio_total,
        cantidad_comprada = p_cantidad,
        unidad_compra = p_unidad,
        cantidad_neta = case
          when i.cantidad_neta is null then null
          else p_cantidad * v_ratio_neto
        end
    where id = p_insumo_id;
  end if;

  return public.mover_stock_insumo(
    p_insumo_id, v_delta, 'compra', p_precio_total, null, null, p_referencia, null
  );
end;
$$;

-- 6. Merma o salida (producto vencido, roto, consumo interno...)
create or replace function public.registrar_merma_insumo(
  p_insumo_id uuid,
  p_cantidad_base numeric,
  p_motivo text
)
returns numeric
language plpgsql
as $$
declare
  v_costo numeric;
begin
  if p_cantidad_base is null or p_cantidad_base <= 0 then
    raise exception 'La cantidad debe ser mayor a 0';
  end if;
  if nullif(trim(coalesce(p_motivo, '')), '') is null then
    raise exception 'Indica el motivo de la merma';
  end if;

  select costo_unitario * p_cantidad_base into v_costo
  from public.insumos where id = p_insumo_id;

  return public.mover_stock_insumo(
    p_insumo_id, -p_cantidad_base, 'merma', v_costo, null, null, null, p_motivo
  );
end;
$$;

-- 7. Conteo físico: deja el stock en lo que realmente hay
create or replace function public.ajustar_stock_insumo(
  p_insumo_id uuid,
  p_stock_contado numeric,
  p_motivo text default null
)
returns numeric
language plpgsql
as $$
declare
  v_actual numeric;
  v_costo numeric;
  v_sin_control boolean;
begin
  if p_stock_contado is null or p_stock_contado < 0 then
    raise exception 'El stock contado no puede ser negativo';
  end if;

  select coalesce(stock_actual, 0), costo_unitario, stock_actual is null
    into v_actual, v_costo, v_sin_control
  from public.insumos where id = p_insumo_id and activo;
  if not found then
    raise exception 'El insumo no existe o está archivado';
  end if;

  if p_stock_contado = v_actual then
    if v_sin_control then
      -- Activa el control de stock en 0, sin movimiento
      perform set_config('app.movimiento_inventario', '1', true);
      update public.insumos set stock_actual = 0 where id = p_insumo_id;
      perform set_config('app.movimiento_inventario', '', true);
    end if;
    return v_actual;
  end if;

  return public.mover_stock_insumo(
    p_insumo_id,
    p_stock_contado - v_actual,
    'ajuste',
    abs(p_stock_contado - v_actual) * v_costo,
    null, null, null,
    coalesce(nullif(trim(p_motivo), ''), 'Conteo físico')
  );
end;
$$;

-- 8. Producción: descuenta los ingredientes de una receta (todo o nada)
create or replace function public.registrar_produccion(
  p_receta_id uuid,
  p_cantidad numeric,
  p_referencia text default null
)
returns uuid
language plpgsql
as $$
declare
  r public.recetas%rowtype;
  v_factor numeric;
  v_produccion uuid := gen_random_uuid();
  v_ref text;
  l record;
  v_movidos integer := 0;
begin
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad a producir debe ser mayor a 0';
  end if;

  select * into r from public.recetas where id = p_receta_id and activo;
  if not found then
    raise exception 'La receta no existe o está archivada';
  end if;

  v_factor := p_cantidad / r.rendimiento;
  v_ref := coalesce(
    nullif(trim(p_referencia), ''),
    'Producción: ' || r.nombre || ' x ' || trim(to_char(p_cantidad, 'FM999999990.###'))
  );

  -- Ordenado por insumo para evitar bloqueos cruzados
  for l in
    select ri.insumo_id,
           sum(ri.cantidad * public.factor_unidad(ri.unidad)) * v_factor as consumo,
           max(i.costo_unitario) as costo_unitario
    from public.receta_ingredientes ri
    join public.insumos i on i.id = ri.insumo_id
    where ri.receta_id = p_receta_id
      and i.stock_actual is not null
    group by ri.insumo_id
    order by ri.insumo_id
  loop
    if l.consumo > 0 then
      perform public.mover_stock_insumo(
        l.insumo_id, -l.consumo, 'produccion', l.consumo * l.costo_unitario,
        p_receta_id, v_produccion, v_ref, null
      );
      v_movidos := v_movidos + 1;
    end if;
  end loop;

  if v_movidos = 0 then
    raise exception 'Ningún ingrediente de "%" tiene control de stock. Indica el stock de sus insumos primero.', r.nombre;
  end if;

  return v_produccion;
end;
$$;

-- 9. Permisos: solo usuarios con sesión (las reglas RLS hacen el resto)
revoke execute on function public.mover_stock_insumo(uuid, numeric, text, numeric, uuid, uuid, text, text) from public, anon;
revoke execute on function public.registrar_compra_insumo(uuid, numeric, text, numeric, boolean, text) from public, anon;
revoke execute on function public.registrar_merma_insumo(uuid, numeric, text) from public, anon;
revoke execute on function public.ajustar_stock_insumo(uuid, numeric, text) from public, anon;
revoke execute on function public.registrar_produccion(uuid, numeric, text) from public, anon;
grant execute on function public.mover_stock_insumo(uuid, numeric, text, numeric, uuid, uuid, text, text) to authenticated;
grant execute on function public.registrar_compra_insumo(uuid, numeric, text, numeric, boolean, text) to authenticated;
grant execute on function public.registrar_merma_insumo(uuid, numeric, text) to authenticated;
grant execute on function public.ajustar_stock_insumo(uuid, numeric, text) to authenticated;
grant execute on function public.registrar_produccion(uuid, numeric, text) to authenticated;

-- 10. Activa el control de inventario en la configuración
update public.configuracion_empresa set control_inventario = true where id;

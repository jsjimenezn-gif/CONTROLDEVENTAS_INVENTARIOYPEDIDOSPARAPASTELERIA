-- 006: cotizaciones con copia histórica de precios y costos
-- Ejecutar después de 005.

-- Numeración
create sequence public.cotizacion_numero_seq start 1;

-- Cotizaciones
create table public.cotizaciones (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default (
    'COT-' || to_char(now(), 'YYYY') || '-' ||
    lpad(nextval('public.cotizacion_numero_seq')::text, 5, '0')
  ),
  cliente_id uuid not null references public.clientes(id) on delete restrict,
  cliente_nombre text not null,
  cliente_telefono text not null,
  estado text not null default 'borrador'
    check (estado in ('borrador', 'enviada', 'aceptada', 'rechazada', 'vencida')),
  fecha_emision date not null default current_date,
  fecha_vencimiento date not null,
  tiempo_preparacion text,
  instrucciones text,
  observaciones text,
  condiciones text,
  subtotal numeric(14,2) not null default 0,
  descuento_tipo text not null default 'monto'
    check (descuento_tipo in ('monto', 'porcentaje')),
  descuento_valor numeric(14,4) not null default 0 check (descuento_valor >= 0),
  descuento_monto numeric(14,2) not null default 0,
  costo_entrega numeric(14,2) not null default 0 check (costo_entrega >= 0),
  impuesto_nombre text,
  impuesto_porcentaje numeric(5,2) not null default 0,
  impuesto_monto numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  anticipo_porcentaje numeric(5,2) not null default 50
    check (anticipo_porcentaje >= 0 and anticipo_porcentaje <= 100),
  anticipo_monto numeric(14,2) not null default 0,
  saldo numeric(14,2) not null default 0,
  costo_total numeric(14,4) not null default 0,
  creado_por uuid default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  check (fecha_vencimiento >= fecha_emision)
);

create index cotizaciones_cliente_idx on public.cotizaciones (cliente_id);
create index cotizaciones_estado_idx on public.cotizaciones (estado);
create index cotizaciones_emision_idx on public.cotizaciones (fecha_emision desc);

create trigger trg_cotizaciones_actualizado
before update on public.cotizaciones
for each row execute function public.tocar_actualizado_en();

-- Productos de la cotización (copia histórica)
create table public.cotizacion_items (
  id uuid primary key default gen_random_uuid(),
  cotizacion_id uuid not null references public.cotizaciones(id) on delete cascade,
  receta_id uuid references public.recetas(id) on delete set null,
  descripcion text not null,
  unidad text,
  cantidad numeric(14,4) not null check (cantidad > 0),
  precio_unitario numeric(14,2) not null check (precio_unitario >= 0),
  costo_unitario numeric(14,4) not null default 0 check (costo_unitario >= 0),
  origen_precio text,
  total_linea numeric(14,2) not null default 0,
  orden integer not null default 0
);

create index cotizacion_items_cot_idx on public.cotizacion_items (cotizacion_id);

-- Adicionales de la cotización (copia histórica)
create table public.cotizacion_adicionales (
  id uuid primary key default gen_random_uuid(),
  cotizacion_id uuid not null references public.cotizaciones(id) on delete cascade,
  adicional_id uuid references public.adicionales(id) on delete set null,
  nombre text not null,
  cantidad numeric(14,4) not null check (cantidad > 0),
  costo_unitario numeric(14,4) not null default 0 check (costo_unitario >= 0),
  precio_unitario numeric(14,2) not null default 0 check (precio_unitario >= 0),
  total_linea numeric(14,2) not null default 0,
  orden integer not null default 0
);

create index cotizacion_adic_cot_idx on public.cotizacion_adicionales (cotizacion_id);

-- Solo se permiten ciertos cambios de estado
create or replace function public.validar_cambio_estado_cotizacion()
returns trigger
language plpgsql
as $$
begin
  if NEW.estado is distinct from OLD.estado then
    if not (
      (OLD.estado = 'borrador' and NEW.estado = 'enviada')
      or (OLD.estado = 'enviada' and NEW.estado in ('aceptada', 'rechazada', 'vencida'))
    ) then
      raise exception 'Cambio de estado no permitido: de % a %', OLD.estado, NEW.estado;
    end if;
  end if;
  return NEW;
end;
$$;

create trigger trg_cotizaciones_estado
before update on public.cotizaciones
for each row execute function public.validar_cambio_estado_cotizacion();

-- Guardar cotización completa en una sola operación (calcula los totales)
create or replace function public.guardar_cotizacion(
  p_id uuid,
  p_datos jsonb,
  p_items jsonb,
  p_adicionales jsonb
)
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
  v_estado text;
  v_cliente public.clientes%rowtype;
  v_adicionales jsonb := coalesce(p_adicionales, '[]'::jsonb);
  v_subtotal numeric(14,2);
  v_costo numeric(14,4);
  v_desc_tipo text;
  v_desc_valor numeric;
  v_desc numeric(14,2);
  v_entrega numeric(14,2);
  v_imp_pct numeric;
  v_imp numeric(14,2);
  v_total numeric(14,2);
  v_ant_pct numeric;
  v_ant numeric(14,2);
  v_emision date;
  v_venc date;
begin
  if p_id is not null then
    select estado into v_estado from public.cotizaciones where id = p_id;
    if not found then
      raise exception 'La cotización no existe o no tienes permiso para verla';
    end if;
    if v_estado <> 'borrador' then
      raise exception 'Solo se pueden editar cotizaciones en borrador. Duplica la cotización para hacer cambios.';
    end if;
  end if;

  select * into v_cliente
  from public.clientes
  where id = (p_datos->>'cliente_id')::uuid;
  if not found then
    raise exception 'Selecciona un cliente válido';
  end if;

  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then
    raise exception 'Agrega al menos un producto a la cotización';
  end if;

  v_emision := coalesce((p_datos->>'fecha_emision')::date, current_date);
  v_venc := (p_datos->>'fecha_vencimiento')::date;
  if v_venc is null or v_venc < v_emision then
    raise exception 'La fecha de vencimiento no puede ser anterior a la de emisión';
  end if;

  select
    coalesce(sum(round((t.x->>'cantidad')::numeric * (t.x->>'precio_unitario')::numeric, 2)), 0),
    coalesce(sum((t.x->>'cantidad')::numeric * coalesce((t.x->>'costo_unitario')::numeric, 0)), 0)
  into v_subtotal, v_costo
  from jsonb_array_elements(p_items) as t(x);

  v_subtotal := v_subtotal + coalesce((
    select sum(round((t.x->>'cantidad')::numeric * (t.x->>'precio_unitario')::numeric, 2))
    from jsonb_array_elements(v_adicionales) as t(x)
  ), 0);

  v_costo := v_costo + coalesce((
    select sum((t.x->>'cantidad')::numeric * coalesce((t.x->>'costo_unitario')::numeric, 0))
    from jsonb_array_elements(v_adicionales) as t(x)
  ), 0);

  v_desc_tipo := coalesce(nullif(p_datos->>'descuento_tipo', ''), 'monto');
  v_desc_valor := coalesce((p_datos->>'descuento_valor')::numeric, 0);
  if v_desc_tipo = 'porcentaje' then
    if v_desc_valor > 100 then
      raise exception 'El descuento no puede superar el 100 %%';
    end if;
    v_desc := round(v_subtotal * v_desc_valor / 100, 2);
  else
    v_desc := round(v_desc_valor, 2);
  end if;
  if v_desc > v_subtotal then
    raise exception 'El descuento no puede ser mayor al subtotal';
  end if;

  v_entrega := round(coalesce((p_datos->>'costo_entrega')::numeric, 0), 2);
  v_imp_pct := coalesce((p_datos->>'impuesto_porcentaje')::numeric, 0);
  v_imp := round((v_subtotal - v_desc + v_entrega) * v_imp_pct / 100, 2);
  v_total := v_subtotal - v_desc + v_entrega + v_imp;
  v_ant_pct := coalesce((p_datos->>'anticipo_porcentaje')::numeric, 50);
  v_ant := round(v_total * v_ant_pct / 100, 2);

  if p_id is null then
    insert into public.cotizaciones (
      cliente_id, cliente_nombre, cliente_telefono,
      fecha_emision, fecha_vencimiento, tiempo_preparacion,
      instrucciones, observaciones, condiciones,
      subtotal, descuento_tipo, descuento_valor, descuento_monto,
      costo_entrega, impuesto_nombre, impuesto_porcentaje, impuesto_monto,
      total, anticipo_porcentaje, anticipo_monto, saldo, costo_total
    )
    values (
      v_cliente.id, v_cliente.nombre, v_cliente.telefono,
      v_emision, v_venc, nullif(p_datos->>'tiempo_preparacion', ''),
      nullif(p_datos->>'instrucciones', ''),
      nullif(p_datos->>'observaciones', ''),
      nullif(p_datos->>'condiciones', ''),
      v_subtotal, v_desc_tipo, v_desc_valor, v_desc,
      v_entrega, nullif(p_datos->>'impuesto_nombre', ''), v_imp_pct, v_imp,
      v_total, v_ant_pct, v_ant, v_total - v_ant, v_costo
    )
    returning id into v_id;
  else
    v_id := p_id;
    update public.cotizaciones set
      cliente_id = v_cliente.id,
      cliente_nombre = v_cliente.nombre,
      cliente_telefono = v_cliente.telefono,
      fecha_emision = v_emision,
      fecha_vencimiento = v_venc,
      tiempo_preparacion = nullif(p_datos->>'tiempo_preparacion', ''),
      instrucciones = nullif(p_datos->>'instrucciones', ''),
      observaciones = nullif(p_datos->>'observaciones', ''),
      condiciones = nullif(p_datos->>'condiciones', ''),
      subtotal = v_subtotal,
      descuento_tipo = v_desc_tipo,
      descuento_valor = v_desc_valor,
      descuento_monto = v_desc,
      costo_entrega = v_entrega,
      impuesto_nombre = nullif(p_datos->>'impuesto_nombre', ''),
      impuesto_porcentaje = v_imp_pct,
      impuesto_monto = v_imp,
      total = v_total,
      anticipo_porcentaje = v_ant_pct,
      anticipo_monto = v_ant,
      saldo = v_total - v_ant,
      costo_total = v_costo
    where id = v_id;

    delete from public.cotizacion_items where cotizacion_id = v_id;
    delete from public.cotizacion_adicionales where cotizacion_id = v_id;
  end if;

  insert into public.cotizacion_items (
    cotizacion_id, receta_id, descripcion, unidad, cantidad,
    precio_unitario, costo_unitario, origen_precio, total_linea, orden
  )
  select
    v_id,
    nullif(t.x->>'receta_id', '')::uuid,
    t.x->>'descripcion',
    t.x->>'unidad',
    (t.x->>'cantidad')::numeric,
    (t.x->>'precio_unitario')::numeric,
    coalesce((t.x->>'costo_unitario')::numeric, 0),
    t.x->>'origen_precio',
    round((t.x->>'cantidad')::numeric * (t.x->>'precio_unitario')::numeric, 2),
    (t.ord - 1)::integer
  from jsonb_array_elements(p_items) with ordinality as t(x, ord);

  insert into public.cotizacion_adicionales (
    cotizacion_id, adicional_id, nombre, cantidad,
    costo_unitario, precio_unitario, total_linea, orden
  )
  select
    v_id,
    nullif(t.x->>'adicional_id', '')::uuid,
    t.x->>'nombre',
    (t.x->>'cantidad')::numeric,
    coalesce((t.x->>'costo_unitario')::numeric, 0),
    (t.x->>'precio_unitario')::numeric,
    round((t.x->>'cantidad')::numeric * (t.x->>'precio_unitario')::numeric, 2),
    (t.ord - 1)::integer
  from jsonb_array_elements(v_adicionales) with ordinality as t(x, ord);

  return v_id;
end;
$$;

revoke execute on function public.guardar_cotizacion(uuid, jsonb, jsonb, jsonb) from public;
grant execute on function public.guardar_cotizacion(uuid, jsonb, jsonb, jsonb) to authenticated;

-- Marca como vencidas las enviadas cuya fecha ya pasó
create or replace function public.marcar_cotizaciones_vencidas()
returns void
language sql
as $$
  update public.cotizaciones
  set estado = 'vencida'
  where estado = 'enviada' and fecha_vencimiento < current_date;
$$;

revoke execute on function public.marcar_cotizaciones_vencidas() from public;
grant execute on function public.marcar_cotizaciones_vencidas() to authenticated;

-- Seguridad (RLS)
alter table public.cotizaciones enable row level security;
alter table public.cotizacion_items enable row level security;
alter table public.cotizacion_adicionales enable row level security;

create policy "Ver cotizaciones con sesion"
on public.cotizaciones for select to authenticated using (true);
create policy "Admin gestiona cotizaciones"
on public.cotizaciones for all to authenticated
using (public.es_admin()) with check (public.es_admin());

create policy "Ver items con sesion"
on public.cotizacion_items for select to authenticated using (true);
create policy "Admin gestiona items"
on public.cotizacion_items for all to authenticated
using (public.es_admin()) with check (public.es_admin());

create policy "Ver adicionales de cotizacion con sesion"
on public.cotizacion_adicionales for select to authenticated using (true);
create policy "Admin gestiona adicionales de cotizacion"
on public.cotizacion_adicionales for all to authenticated
using (public.es_admin()) with check (public.es_admin());

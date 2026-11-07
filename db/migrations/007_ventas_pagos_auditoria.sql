-- 007: ventas, pagos, auditoría y métodos de pago
-- Ejecutar después de 006.

-- Métodos de pago configurables
alter table public.configuracion_empresa
  add column metodos_pago text[] not null
  default array['Efectivo', 'Yape', 'Plin', 'Transferencia', 'Tarjeta'];

-- Registro de modificaciones importantes
create table public.auditoria (
  id uuid primary key default gen_random_uuid(),
  tabla text not null,
  registro_id uuid not null,
  accion text not null,
  detalle jsonb,
  usuario_id uuid default auth.uid(),
  creado_en timestamptz not null default now()
);

create index auditoria_registro_idx
  on public.auditoria (registro_id, creado_en desc);

-- Ventas
create sequence public.venta_numero_seq start 1;

create table public.ventas (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default (
    'VTA-' || to_char(now(), 'YYYY') || '-' ||
    lpad(nextval('public.venta_numero_seq')::text, 5, '0')
  ),
  cotizacion_id uuid references public.cotizaciones(id) on delete restrict,
  cliente_id uuid not null references public.clientes(id) on delete restrict,
  cliente_nombre text not null,
  cliente_telefono text not null,
  fecha_venta date not null default current_date,
  fecha_entrega date,
  estado_pedido text not null default 'pendiente'
    check (estado_pedido in ('pendiente', 'en_preparacion', 'entregado')),
  estado_venta text not null default 'activa'
    check (estado_venta in ('activa', 'anulada')),
  anulada_motivo text,
  anulada_en timestamptz,
  anulada_por uuid,
  subtotal numeric(14,2) not null default 0,
  descuento_tipo text not null default 'monto'
    check (descuento_tipo in ('monto', 'porcentaje')),
  descuento_valor numeric(14,4) not null default 0,
  descuento_monto numeric(14,2) not null default 0,
  costo_entrega numeric(14,2) not null default 0,
  impuesto_nombre text,
  impuesto_porcentaje numeric(5,2) not null default 0,
  impuesto_monto numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  costo_total numeric(14,4) not null default 0,
  anticipo_pactado numeric(14,2) not null default 0,
  total_pagado numeric(14,2) not null default 0,
  saldo numeric(14,2) not null default 0,
  estado_pago text not null default 'pendiente'
    check (estado_pago in ('pendiente', 'parcial', 'pagado')),
  observaciones text,
  creado_por uuid default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index ventas_cliente_idx on public.ventas (cliente_id);
create index ventas_fecha_idx on public.ventas (fecha_venta desc);
create index ventas_estado_pago_idx on public.ventas (estado_pago);

-- Una cotización solo puede tener una venta activa
create unique index ventas_cotizacion_unica
  on public.ventas (cotizacion_id)
  where estado_venta = 'activa' and cotizacion_id is not null;

create table public.venta_items (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references public.ventas(id) on delete cascade,
  receta_id uuid references public.recetas(id) on delete set null,
  descripcion text not null,
  unidad text,
  cantidad numeric(14,4) not null check (cantidad > 0),
  precio_unitario numeric(14,2) not null check (precio_unitario >= 0),
  costo_unitario numeric(14,4) not null default 0,
  origen_precio text,
  modalidad text not null default 'unidad'
    check (modalidad in ('unidad', 'mayorista', 'personalizado')),
  total_linea numeric(14,2) not null default 0,
  orden integer not null default 0
);

create index venta_items_venta_idx on public.venta_items (venta_id);
create index venta_items_modalidad_idx on public.venta_items (modalidad);

create table public.venta_adicionales (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references public.ventas(id) on delete cascade,
  adicional_id uuid references public.adicionales(id) on delete set null,
  nombre text not null,
  cantidad numeric(14,4) not null check (cantidad > 0),
  costo_unitario numeric(14,4) not null default 0,
  precio_unitario numeric(14,2) not null default 0,
  total_linea numeric(14,2) not null default 0,
  orden integer not null default 0
);

create index venta_adicionales_venta_idx on public.venta_adicionales (venta_id);

-- Pagos (no se borran: se anulan)
create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references public.ventas(id) on delete restrict,
  fecha date not null default current_date,
  monto numeric(14,2) not null check (monto > 0),
  metodo text not null,
  referencia text,
  concepto text not null default 'abono'
    check (concepto in ('anticipo', 'abono', 'saldo')),
  anulado boolean not null default false,
  anulado_motivo text,
  anulado_en timestamptz,
  anulado_por uuid,
  creado_por uuid default auth.uid(),
  creado_en timestamptz not null default now()
);

create index pagos_venta_idx on public.pagos (venta_id);

-- Recalcula pagado, saldo y estado de pago de una venta
create or replace function public.recalcular_pagos_venta(p_venta_id uuid)
returns void
language plpgsql
as $$
declare
  v_total numeric(14,2);
  v_pagado numeric(14,2);
begin
  select total into v_total from public.ventas where id = p_venta_id;

  select coalesce(sum(monto), 0) into v_pagado
  from public.pagos
  where venta_id = p_venta_id and not anulado;

  update public.ventas
  set total_pagado = v_pagado,
      saldo = v_total - v_pagado,
      estado_pago = case
        when v_pagado >= v_total then 'pagado'
        when v_pagado > 0 then 'parcial'
        else 'pendiente'
      end
  where id = p_venta_id;
end;
$$;

create or replace function public.trg_recalcular_pagos()
returns trigger
language plpgsql
as $$
begin
  perform public.recalcular_pagos_venta(NEW.venta_id);
  return NEW;
end;
$$;

create trigger trg_pagos_recalcular
after insert or update on public.pagos
for each row execute function public.trg_recalcular_pagos();

-- Protege los pagos: solo se pueden anular
create or replace function public.proteger_pago()
returns trigger
language plpgsql
as $$
begin
  if NEW.venta_id is distinct from OLD.venta_id
     or NEW.fecha is distinct from OLD.fecha
     or NEW.monto is distinct from OLD.monto
     or NEW.metodo is distinct from OLD.metodo
     or NEW.referencia is distinct from OLD.referencia
     or NEW.concepto is distinct from OLD.concepto then
    raise exception 'Un pago no se puede modificar. Anúlalo y regístralo de nuevo.';
  end if;
  if OLD.anulado and not NEW.anulado then
    raise exception 'Un pago anulado no se puede reactivar';
  end if;
  return NEW;
end;
$$;

create trigger trg_pagos_proteger
before update on public.pagos
for each row execute function public.proteger_pago();

-- Protege los montos de la venta
create or replace function public.proteger_venta()
returns trigger
language plpgsql
as $$
begin
  if NEW.numero is distinct from OLD.numero
     or NEW.cotizacion_id is distinct from OLD.cotizacion_id
     or NEW.cliente_id is distinct from OLD.cliente_id
     or NEW.cliente_nombre is distinct from OLD.cliente_nombre
     or NEW.cliente_telefono is distinct from OLD.cliente_telefono
     or NEW.fecha_venta is distinct from OLD.fecha_venta
     or NEW.subtotal is distinct from OLD.subtotal
     or NEW.descuento_tipo is distinct from OLD.descuento_tipo
     or NEW.descuento_valor is distinct from OLD.descuento_valor
     or NEW.descuento_monto is distinct from OLD.descuento_monto
     or NEW.costo_entrega is distinct from OLD.costo_entrega
     or NEW.impuesto_nombre is distinct from OLD.impuesto_nombre
     or NEW.impuesto_porcentaje is distinct from OLD.impuesto_porcentaje
     or NEW.impuesto_monto is distinct from OLD.impuesto_monto
     or NEW.total is distinct from OLD.total
     or NEW.costo_total is distinct from OLD.costo_total
     or NEW.anticipo_pactado is distinct from OLD.anticipo_pactado then
    raise exception 'Los datos comerciales y los montos de una venta no se pueden modificar. Anula la venta y créala de nuevo.';
  end if;
  if OLD.estado_venta = 'anulada' and NEW.estado_venta <> 'anulada' then
    raise exception 'Una venta anulada no se puede reactivar';
  end if;
  NEW.actualizado_en := now();
  return NEW;
end;
$$;

create trigger trg_ventas_proteger
before update on public.ventas
for each row execute function public.proteger_venta();

-- Registra en la auditoría los cambios importantes de una venta
create or replace function public.auditar_cambios_venta()
returns trigger
language plpgsql
as $$
declare
  cambios jsonb := '{}'::jsonb;
begin
  if NEW.estado_venta is distinct from OLD.estado_venta then
    cambios := cambios || jsonb_build_object('estado_venta', jsonb_build_object(
      'antes', OLD.estado_venta, 'despues', NEW.estado_venta, 'motivo', NEW.anulada_motivo));
  end if;
  if NEW.estado_pedido is distinct from OLD.estado_pedido then
    cambios := cambios || jsonb_build_object('estado_pedido', jsonb_build_object(
      'antes', OLD.estado_pedido, 'despues', NEW.estado_pedido));
  end if;
  if NEW.fecha_entrega is distinct from OLD.fecha_entrega then
    cambios := cambios || jsonb_build_object('fecha_entrega', jsonb_build_object(
      'antes', OLD.fecha_entrega, 'despues', NEW.fecha_entrega));
  end if;
  if NEW.observaciones is distinct from OLD.observaciones then
    cambios := cambios || jsonb_build_object('observaciones', jsonb_build_object(
      'antes', OLD.observaciones, 'despues', NEW.observaciones));
  end if;

  if cambios <> '{}'::jsonb then
    insert into public.auditoria (tabla, registro_id, accion, detalle)
    values ('ventas', NEW.id, 'modificacion', cambios);
  end if;
  return NEW;
end;
$$;

create trigger trg_ventas_auditar
after update on public.ventas
for each row execute function public.auditar_cambios_venta();

-- Convierte una cotización aceptada en venta (con anticipo opcional)
create or replace function public.convertir_cotizacion_en_venta(
  p_cotizacion_id uuid,
  p_fecha_entrega date default null,
  p_pago jsonb default null
)
returns uuid
language plpgsql
as $$
declare
  c public.cotizaciones%rowtype;
  v_id uuid;
  v_numero text;
  v_pago_id uuid;
  v_monto numeric(14,2);
  v_metodo text;
begin
  select * into c from public.cotizaciones where id = p_cotizacion_id for update;
  if not found then
    raise exception 'La cotización no existe o no tienes permiso para verla';
  end if;
  if c.estado <> 'aceptada' then
    raise exception 'Solo se puede convertir una cotización aceptada (estado actual: %)', c.estado;
  end if;
  if exists (
    select 1 from public.ventas
    where cotizacion_id = c.id and estado_venta = 'activa'
  ) then
    raise exception 'Esta cotización ya fue convertida en venta';
  end if;

  v_monto := round(coalesce((p_pago->>'monto')::numeric, 0), 2);
  v_metodo := nullif(trim(coalesce(p_pago->>'metodo', '')), '');
  if v_monto > 0 then
    if v_metodo is null then
      raise exception 'Indica el método de pago del anticipo';
    end if;
    if v_monto > c.total then
      raise exception 'El pago no puede superar el total de la venta';
    end if;
  end if;

  insert into public.ventas (
    cotizacion_id, cliente_id, cliente_nombre, cliente_telefono, fecha_entrega,
    subtotal, descuento_tipo, descuento_valor, descuento_monto, costo_entrega,
    impuesto_nombre, impuesto_porcentaje, impuesto_monto, total, costo_total,
    anticipo_pactado, total_pagado, saldo, estado_pago, observaciones
  )
  values (
    c.id, c.cliente_id, c.cliente_nombre, c.cliente_telefono, p_fecha_entrega,
    c.subtotal, c.descuento_tipo, c.descuento_valor, c.descuento_monto, c.costo_entrega,
    c.impuesto_nombre, c.impuesto_porcentaje, c.impuesto_monto, c.total, c.costo_total,
    c.anticipo_monto, 0, c.total,
    case when c.total <= 0 then 'pagado' else 'pendiente' end,
    c.observaciones
  )
  returning id, numero into v_id, v_numero;

  insert into public.venta_items (
    venta_id, receta_id, descripcion, unidad, cantidad, precio_unitario,
    costo_unitario, origen_precio, modalidad, total_linea, orden
  )
  select
    v_id, receta_id, descripcion, unidad, cantidad, precio_unitario,
    costo_unitario, origen_precio,
    case
      when origen_precio = 'Personalizado' then 'personalizado'
      when origen_precio is null or origen_precio = 'Por unidad' then 'unidad'
      else 'mayorista'
    end,
    total_linea, orden
  from public.cotizacion_items
  where cotizacion_id = c.id;

  insert into public.venta_adicionales (
    venta_id, adicional_id, nombre, cantidad, costo_unitario,
    precio_unitario, total_linea, orden
  )
  select
    v_id, adicional_id, nombre, cantidad, costo_unitario,
    precio_unitario, total_linea, orden
  from public.cotizacion_adicionales
  where cotizacion_id = c.id;

  insert into public.auditoria (tabla, registro_id, accion, detalle)
  values ('ventas', v_id, 'creacion', jsonb_build_object(
    'venta', v_numero, 'cotizacion', c.numero, 'total', c.total));

  if v_monto > 0 then
    insert into public.pagos (venta_id, fecha, monto, metodo, referencia, concepto)
    values (
      v_id,
      coalesce((p_pago->>'fecha')::date, current_date),
      v_monto,
      v_metodo,
      nullif(p_pago->>'referencia', ''),
      coalesce(nullif(p_pago->>'concepto', ''), 'anticipo')
    )
    returning id into v_pago_id;

    insert into public.auditoria (tabla, registro_id, accion, detalle)
    values ('pagos', v_pago_id, 'registro', jsonb_build_object(
      'venta_id', v_id, 'monto', v_monto, 'metodo', v_metodo));
  end if;

  return v_id;
end;
$$;

-- Registra un pago sobre una venta
create or replace function public.registrar_pago(
  p_venta_id uuid,
  p_datos jsonb
)
returns uuid
language plpgsql
as $$
declare
  v public.ventas%rowtype;
  v_monto numeric(14,2);
  v_metodo text;
  v_id uuid;
begin
  select * into v from public.ventas where id = p_venta_id for update;
  if not found then
    raise exception 'La venta no existe o no tienes permiso para verla';
  end if;
  if v.estado_venta <> 'activa' then
    raise exception 'No se pueden registrar pagos en una venta anulada';
  end if;

  v_monto := round((p_datos->>'monto')::numeric, 2);
  if v_monto is null or v_monto <= 0 then
    raise exception 'El monto del pago debe ser mayor a 0';
  end if;
  if v_monto > v.saldo then
    raise exception 'El pago (%) supera el saldo pendiente (%)', v_monto, v.saldo;
  end if;

  v_metodo := nullif(trim(coalesce(p_datos->>'metodo', '')), '');
  if v_metodo is null then
    raise exception 'Indica el método de pago';
  end if;

  insert into public.pagos (venta_id, fecha, monto, metodo, referencia, concepto)
  values (
    p_venta_id,
    coalesce((p_datos->>'fecha')::date, current_date),
    v_monto,
    v_metodo,
    nullif(p_datos->>'referencia', ''),
    coalesce(nullif(p_datos->>'concepto', ''), 'abono')
  )
  returning id into v_id;

  insert into public.auditoria (tabla, registro_id, accion, detalle)
  values ('pagos', v_id, 'registro', jsonb_build_object(
    'venta_id', p_venta_id, 'monto', v_monto, 'metodo', v_metodo));

  return v_id;
end;
$$;

-- Anula un pago (con motivo)
create or replace function public.anular_pago(p_pago_id uuid, p_motivo text)
returns void
language plpgsql
as $$
declare
  p public.pagos%rowtype;
  v_motivo text := nullif(trim(coalesce(p_motivo, '')), '');
begin
  select * into p from public.pagos where id = p_pago_id for update;
  if not found then
    raise exception 'El pago no existe o no tienes permiso para verlo';
  end if;
  if p.anulado then
    raise exception 'El pago ya está anulado';
  end if;
  if v_motivo is null then
    raise exception 'Escribe el motivo de la anulación';
  end if;

  update public.pagos
  set anulado = true,
      anulado_motivo = v_motivo,
      anulado_en = now(),
      anulado_por = auth.uid()
  where id = p_pago_id;

  insert into public.auditoria (tabla, registro_id, accion, detalle)
  values ('pagos', p_pago_id, 'anulacion', jsonb_build_object(
    'venta_id', p.venta_id, 'monto', p.monto, 'motivo', v_motivo));
end;
$$;

-- Anula una venta (solo si no tiene pagos activos)
create or replace function public.anular_venta(p_venta_id uuid, p_motivo text)
returns void
language plpgsql
as $$
declare
  v public.ventas%rowtype;
  v_motivo text := nullif(trim(coalesce(p_motivo, '')), '');
begin
  select * into v from public.ventas where id = p_venta_id for update;
  if not found then
    raise exception 'La venta no existe o no tienes permiso para verla';
  end if;
  if v.estado_venta = 'anulada' then
    raise exception 'La venta ya está anulada';
  end if;
  if v_motivo is null then
    raise exception 'Escribe el motivo de la anulación';
  end if;
  if exists (
    select 1 from public.pagos where venta_id = v.id and not anulado
  ) then
    raise exception 'Primero anula los pagos registrados de esta venta';
  end if;

  update public.ventas
  set estado_venta = 'anulada',
      anulada_motivo = v_motivo,
      anulada_en = now(),
      anulada_por = auth.uid()
  where id = v.id;
end;
$$;

revoke execute on function public.convertir_cotizacion_en_venta(uuid, date, jsonb) from public;
grant execute on function public.convertir_cotizacion_en_venta(uuid, date, jsonb) to authenticated;
revoke execute on function public.registrar_pago(uuid, jsonb) from public;
grant execute on function public.registrar_pago(uuid, jsonb) to authenticated;
revoke execute on function public.anular_pago(uuid, text) from public;
grant execute on function public.anular_pago(uuid, text) to authenticated;
revoke execute on function public.anular_venta(uuid, text) from public;
grant execute on function public.anular_venta(uuid, text) to authenticated;

-- Seguridad (RLS): sin permisos de borrado para nadie
alter table public.auditoria enable row level security;
alter table public.ventas enable row level security;
alter table public.venta_items enable row level security;
alter table public.venta_adicionales enable row level security;
alter table public.pagos enable row level security;

create policy "Admin ve auditoria"
on public.auditoria for select to authenticated using (public.es_admin());
create policy "Admin registra auditoria"
on public.auditoria for insert to authenticated with check (public.es_admin());

create policy "Ver ventas con sesion"
on public.ventas for select to authenticated using (true);
create policy "Admin crea ventas"
on public.ventas for insert to authenticated with check (public.es_admin());
create policy "Admin actualiza ventas"
on public.ventas for update to authenticated
using (public.es_admin()) with check (public.es_admin());

create policy "Ver items de venta con sesion"
on public.venta_items for select to authenticated using (true);
create policy "Admin crea items de venta"
on public.venta_items for insert to authenticated with check (public.es_admin());

create policy "Ver adicionales de venta con sesion"
on public.venta_adicionales for select to authenticated using (true);
create policy "Admin crea adicionales de venta"
on public.venta_adicionales for insert to authenticated with check (public.es_admin());

create policy "Ver pagos con sesion"
on public.pagos for select to authenticated using (true);
create policy "Admin crea pagos"
on public.pagos for insert to authenticated with check (public.es_admin());
create policy "Admin actualiza pagos"
on public.pagos for update to authenticated
using (public.es_admin()) with check (public.es_admin());

-- 008: gastos (no se borran: se anulan con motivo)
-- Ejecutar después de 007.

create table public.gastos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default current_date,
  categoria text not null,
  descripcion text not null,
  monto numeric(14,2) not null check (monto > 0),
  metodo text,
  proveedor text,
  observaciones text,
  anulado boolean not null default false,
  anulado_motivo text,
  anulado_en timestamptz,
  creado_por uuid default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index gastos_fecha_idx on public.gastos (fecha desc);
create index gastos_categoria_idx on public.gastos (categoria);

-- Un gasto anulado no se puede reactivar
create or replace function public.gasto_antes_de_actualizar()
returns trigger
language plpgsql
as $$
begin
  if OLD.anulado and not NEW.anulado then
    raise exception 'Un gasto anulado no se puede reactivar';
  end if;
  NEW.actualizado_en := now();
  return NEW;
end;
$$;

create trigger trg_gastos_antes
before update on public.gastos
for each row execute function public.gasto_antes_de_actualizar();

-- Registra en la auditoría los cambios importantes
create or replace function public.gasto_auditar()
returns trigger
language plpgsql
as $$
declare
  cambios jsonb := '{}'::jsonb;
begin
  if NEW.monto is distinct from OLD.monto then
    cambios := cambios || jsonb_build_object('monto',
      jsonb_build_object('antes', OLD.monto, 'despues', NEW.monto));
  end if;
  if NEW.fecha is distinct from OLD.fecha then
    cambios := cambios || jsonb_build_object('fecha',
      jsonb_build_object('antes', OLD.fecha, 'despues', NEW.fecha));
  end if;
  if NEW.categoria is distinct from OLD.categoria then
    cambios := cambios || jsonb_build_object('categoria',
      jsonb_build_object('antes', OLD.categoria, 'despues', NEW.categoria));
  end if;
  if NEW.descripcion is distinct from OLD.descripcion then
    cambios := cambios || jsonb_build_object('descripcion',
      jsonb_build_object('antes', OLD.descripcion, 'despues', NEW.descripcion));
  end if;
  if NEW.anulado is distinct from OLD.anulado then
    cambios := cambios || jsonb_build_object('anulado',
      jsonb_build_object('antes', OLD.anulado, 'despues', NEW.anulado,
                         'motivo', NEW.anulado_motivo));
  end if;

  if cambios <> '{}'::jsonb then
    insert into public.auditoria (tabla, registro_id, accion, detalle)
    values ('gastos', NEW.id, 'modificacion', cambios);
  end if;
  return NEW;
end;
$$;

create trigger trg_gastos_auditar
after update on public.gastos
for each row execute function public.gasto_auditar();

-- Seguridad: solo el administrador; nadie puede borrar
alter table public.gastos enable row level security;

create policy "Admin ve gastos"
on public.gastos for select to authenticated using (public.es_admin());
create policy "Admin crea gastos"
on public.gastos for insert to authenticated with check (public.es_admin());
create policy "Admin actualiza gastos"
on public.gastos for update to authenticated
using (public.es_admin()) with check (public.es_admin());

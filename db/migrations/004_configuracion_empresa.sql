-- 004: configuración de la empresa (una sola fila) y bucket del logo
-- Ejecutar después de 003.

create table public.configuracion_empresa (
  id boolean primary key default true check (id),
  nombre_comercial text not null default 'DELIMILI',
  logo_url text,
  telefono_whatsapp text,
  tiktok text,
  instagram text,
  facebook text,
  correo text,
  direccion text,
  moneda_codigo text not null default 'PEN',
  moneda_simbolo text not null default 'S/',
  aplicar_impuestos boolean not null default false,
  impuesto_nombre text not null default 'IGV',
  impuesto_porcentaje numeric(5,2) not null default 18
    check (impuesto_porcentaje >= 0 and impuesto_porcentaje < 100),
  validez_dias integer not null default 7 check (validez_dias > 0),
  condiciones_comerciales text,
  control_inventario boolean not null default false,
  actualizado_en timestamptz not null default now()
);

create trigger trg_configuracion_actualizado
before update on public.configuracion_empresa
for each row execute function public.tocar_actualizado_en();

insert into public.configuracion_empresa (id, nombre_comercial)
values (true, 'DELIMILI');

alter table public.configuracion_empresa enable row level security;

create policy "Ver configuracion con sesion"
on public.configuracion_empresa for select to authenticated using (true);

create policy "Admin modifica configuracion"
on public.configuracion_empresa for update to authenticated
using (public.es_admin()) with check (public.es_admin());

-- Almacenamiento público del logo (máx. 2 MB; PNG, JPG o WebP)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marca', 'marca', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "Admin sube archivos de marca"
on storage.objects for insert to authenticated
with check (bucket_id = 'marca' and public.es_admin());

create policy "Admin actualiza archivos de marca"
on storage.objects for update to authenticated
using (bucket_id = 'marca' and public.es_admin());

create policy "Admin borra archivos de marca"
on storage.objects for delete to authenticated
using (bucket_id = 'marca' and public.es_admin());

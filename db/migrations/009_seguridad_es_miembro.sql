-- 009: solo los usuarios con perfil pueden leer datos
-- Ejecutar después de 008. Si ya lo ejecutaste en tu proyecto, no repetirlo.

create or replace function public.es_miembro()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

-- Reemplaza todas las reglas de lectura abiertas (using true) por es_miembro()
do $$
declare
  p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and cmd = 'SELECT'
      and qual = 'true'
      and 'authenticated' = any(roles)
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    execute format(
      'create policy %I on %I.%I for select to authenticated using (public.es_miembro())',
      p.policyname, p.schemaname, p.tablename
    );
  end loop;
end
$$;

-- Kebab San Roque · panel de gestión: base de datos, permisos y fotos.
-- Se pega entero en Supabase → SQL Editor → Run (se puede repetir sin romper nada).
-- Seguridad real (no depende de que el enlace sea secreto):
--   · solo leen y escriben la carta los correos de la tabla `admins`
--   · y solo con sesión de DOS PASOS (aal2: contraseña + código de la app autenticadora)
--   · la web pública solo puede LEER la carta.

-- 1. Correos autorizados (nadie los puede leer ni cambiar desde fuera: solo desde aquí, el SQL Editor)
create table if not exists public.admins (
  email text primary key check (email = lower(email))
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- ⚠️ Cambiar por el correo del dueño (y los que hagan falta). Para quitar a alguien: delete from public.admins where email = '...';
insert into public.admins (email) values ('correo-del-dueno@ejemplo.com') on conflict do nothing;

-- ¿La sesión actual es de un correo autorizado y ha pasado los dos pasos?
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admins a where a.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function public.es_admin() from public;
grant execute on function public.es_admin() to anon, authenticated;

-- 2. La carta: una sola fila con todo (secciones, platos, extras, etiquetas y horario)
create table if not exists public.carta (
  id int primary key default 1 check (id = 1),
  datos jsonb not null check (jsonb_typeof(datos -> 'secciones') = 'array' and pg_column_size(datos) < 400000),
  actualizado timestamptz not null default now(),
  autor text
);
alter table public.carta enable row level security;
drop policy if exists "carta: lee cualquiera" on public.carta;
drop policy if exists "carta: crea admin" on public.carta;
drop policy if exists "carta: cambia admin" on public.carta;
create policy "carta: lee cualquiera" on public.carta for select using (true);
create policy "carta: crea admin" on public.carta for insert to authenticated with check (public.es_admin());
create policy "carta: cambia admin" on public.carta for update to authenticated using (public.es_admin()) with check (public.es_admin());
-- (no hay política de borrar: la carta no se puede borrar desde fuera)
-- Permisos explícitos (los proyectos nuevos de Supabase pueden no darlos solos). El público solo ve la carta y la hora del
-- último cambio: la columna `autor` (el correo con el que se entra al panel) no se enseña con la clave pública.
revoke all on public.carta from anon, authenticated;
grant select (id, datos, actualizado) on public.carta to anon;
grant select, insert, update on public.carta to authenticated;

-- 3. Historial: cada guardado deja la versión anterior (para deshacer)
create table if not exists public.carta_historial (
  n bigserial primary key,
  datos jsonb not null,
  guardado timestamptz not null default now(),
  autor text
);
alter table public.carta_historial enable row level security;
drop policy if exists "historial: lee admin" on public.carta_historial;
create policy "historial: lee admin" on public.carta_historial for select to authenticated using (public.es_admin());
revoke all on public.carta_historial from anon, authenticated;
grant select on public.carta_historial to authenticated;

create or replace function public.carta_al_guardar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    insert into public.carta_historial (datos, guardado, autor) values (old.datos, old.actualizado, old.autor);
    delete from public.carta_historial where n not in (select n from public.carta_historial order by n desc limit 60);
  end if;
  new.actualizado := now();
  new.autor := lower(coalesce(auth.jwt() ->> 'email', 'sql'));
  return new;
end $$;
drop trigger if exists carta_al_guardar on public.carta;
create trigger carta_al_guardar before insert or update on public.carta for each row execute function public.carta_al_guardar();

-- 4. Fotos: carpeta pública de solo lectura; subir, cambiar y borrar, solo admin con dos pasos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];

drop policy if exists "fotos: sube admin" on storage.objects;
drop policy if exists "fotos: cambia admin" on storage.objects;
drop policy if exists "fotos: borra admin" on storage.objects;
create policy "fotos: sube admin" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and public.es_admin());
create policy "fotos: cambia admin" on storage.objects for update to authenticated using (bucket_id = 'fotos' and public.es_admin());
create policy "fotos: borra admin" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.es_admin());

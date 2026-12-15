-- Ecookies: endurecimento de RLS, administrador e Storage.
-- Execute no SQL Editor do Supabase APÓS criar e confirmar o usuário janis.romance@gmail.com.
-- ATENÇÃO: a seção Storage remove TODAS as políticas de storage.objects deste projeto
-- e recria somente as políticas do bucket produtos. Se outros apps/buckets usam este
-- mesmo projeto Supabase, revise essas políticas antes de executar.
-- Tudo roda em transação: se houver erro, o PostgreSQL desfaz as alterações.

begin;

-- 1) Garantir que o administrador seja identificado pelo UUID do usuário, não pelo e-mail do JWT.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on table private.admins from public, anon, authenticated;

alter table private.admins enable row level security;

do $$
declare
  admin_uuid uuid;
begin
  select id into admin_uuid
  from auth.users
  where lower(email) = lower('janis.romance@gmail.com')
    and email_confirmed_at is not null;

  if admin_uuid is null then
    raise exception 'Administrador janis.romance@gmail.com não encontrado ou e-mail não confirmado. Nada foi alterado.';
  end if;

  -- Mantém somente a conta administradora indicada acima.
  delete from private.admins where user_id <> admin_uuid;
  insert into private.admins(user_id) values (admin_uuid)
  on conflict (user_id) do nothing;
end $$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.admins a
    where a.user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;

-- 2) site_content: remove políticas anteriores e recria apenas leitura pública + escrita admin.
alter table public.site_content enable row level security;
revoke all on table public.site_content from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on table public.site_content to anon, authenticated;
grant insert, update, delete on table public.site_content to authenticated;

do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'site_content'
  loop
    execute format('drop policy %I on public.site_content', p.policyname);
  end loop;
end $$;

create policy "ecookies_public_read" on public.site_content
  for select to anon, authenticated using (true);
create policy "ecookies_admin_insert" on public.site_content
  for insert to authenticated with check (public.is_admin());
create policy "ecookies_admin_update" on public.site_content
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "ecookies_admin_delete" on public.site_content
  for delete to authenticated using (public.is_admin());

alter table public.site_content drop constraint if exists site_content_tamanho;
alter table public.site_content add constraint site_content_tamanho
  check (pg_column_size(value) <= 500000);

-- 3) Storage: garantir bucket público para leitura por URL e restringir operações de API.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos','produtos',true,3145728,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Remove qualquer política antiga, inclusive políticas permissivas genéricas.
-- Este bloco afeta todos os buckets do projeto; veja o aviso no topo do arquivo.
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

create policy "ecookies_admin_list_products" on storage.objects
  for select to authenticated
  using (bucket_id = 'produtos' and public.is_admin());
create policy "ecookies_admin_upload_products" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'produtos' and public.is_admin());
create policy "ecookies_admin_update_products" on storage.objects
  for update to authenticated
  using (bucket_id = 'produtos' and public.is_admin())
  with check (bucket_id = 'produtos' and public.is_admin());
create policy "ecookies_admin_delete_products" on storage.objects
  for delete to authenticated
  using (bucket_id = 'produtos' and public.is_admin());

commit;

-- 4) Conferência: rode estes SELECTs após a execução e verifique os resultados.
select schemaname, tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where (schemaname = 'public' and tablename = 'site_content')
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

-- Deve retornar zero linhas: nenhuma tabela no schema public sem RLS.
select relname
from pg_class
where relnamespace = 'public'::regnamespace
  and relkind = 'r'
  and not relrowsecurity;

-- Deve retornar somente o e-mail do administrador pretendido.
select u.email, u.id
from private.admins a
join auth.users u on u.id = a.user_id;

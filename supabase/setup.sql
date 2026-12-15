-- Ecookies: inicialização do banco. Execute este arquivo uma vez.
-- Depois crie/confirme o usuário administrador no Supabase Auth e execute
-- supabase/correcao-seguranca.sql. Este arquivo NÃO libera escrita pela API.

begin;

create table if not exists public.site_content (
  key text primary key check (key in ('site','categories','products','mini')),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- A tabela já nasce fechada: sem RLS, o Supabase deixaria anon/authenticated gravarem nela.
alter table public.site_content enable row level security;
revoke all on table public.site_content from public, anon, authenticated;

-- O bucket é público apenas para exibir imagens por URL.
-- Upload, alteração e listagem serão limitados no SQL de correção.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos','produtos',true,3145728,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

commit;

-- Ecookies: execute em Supabase > SQL Editor > New query.
create or replace function public.is_admin() returns boolean language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email','')) = lower('janis.romance@gmail.com')
$$;

create table if not exists public.site_content (
  key text primary key check (key in ('site','categories','products','mini')),
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
create policy "leitura publica" on public.site_content for select to anon, authenticated using (true);
create policy "admin insere" on public.site_content for insert to authenticated with check (public.is_admin());
create policy "admin atualiza" on public.site_content for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin apaga" on public.site_content for delete to authenticated using (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos','produtos',true,3145728,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "fotos publicas" on storage.objects for select using (bucket_id = 'produtos');
create policy "admin envia fotos" on storage.objects for insert to authenticated with check (bucket_id = 'produtos' and public.is_admin());
create policy "admin altera fotos" on storage.objects for update to authenticated using (bucket_id = 'produtos' and public.is_admin());
create policy "admin remove fotos" on storage.objects for delete to authenticated using (bucket_id = 'produtos' and public.is_admin());

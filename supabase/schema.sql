-- Atelier Forma — estrutura do banco de dados no Supabase
-- Cole tudo isto em: Supabase → SQL Editor → New query → Run

create table if not exists public.items (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null,
  kind       text        not null,
  date       date,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists items_user_kind_idx on public.items (user_id, kind);

-- Segurança: cada pessoa só enxerga e altera os próprios dados
alter table public.items enable row level security;

drop policy if exists "ler os próprios dados" on public.items;
create policy "ler os próprios dados" on public.items
  for select using (auth.uid() = user_id);

drop policy if exists "criar os próprios dados" on public.items;
create policy "criar os próprios dados" on public.items
  for insert with check (auth.uid() = user_id);

drop policy if exists "alterar os próprios dados" on public.items;
create policy "alterar os próprios dados" on public.items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "apagar os próprios dados" on public.items;
create policy "apagar os próprios dados" on public.items
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------
-- Fotos de evolução: bucket privado; cada pessoa só acessa a própria pasta
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;

drop policy if exists "fotos: ver as próprias" on storage.objects;
create policy "fotos: ver as próprias" on storage.objects
  for select using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "fotos: enviar as próprias" on storage.objects;
create policy "fotos: enviar as próprias" on storage.objects
  for insert with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "fotos: alterar as próprias" on storage.objects;
create policy "fotos: alterar as próprias" on storage.objects
  for update using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "fotos: apagar as próprias" on storage.objects;
create policy "fotos: apagar as próprias" on storage.objects
  for delete using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------
-- Sincronização entre aparelhos (v2.2): nunca sobrescrever um dado mais novo por um mais antigo.
-- Cada item leva a hora da última edição em updated_at. Se um aparelho que ficou offline enviar
-- uma versão mais antiga do mesmo item, a atualização é ignorada e a versão mais nova é mantida.
-- Seguro para rodar de novo e não altera os dados já existentes.
create or replace function public.items_keep_newest()
returns trigger language plpgsql as $$
begin
  if new.updated_at < old.updated_at then
    return null; -- mantém a versão que já está no banco (mais nova)
  end if;
  new.user_id := old.user_id; -- o dono de um item nunca muda
  return new;
end $$;

drop trigger if exists items_keep_newest on public.items;
create trigger items_keep_newest before update on public.items
  for each row execute function public.items_keep_newest();

-- ---------------------------------------------------------------
-- v2.2.1: relógio do servidor e proteção contra hora errada do aparelho
-- O app pergunta a hora do servidor para carimbar as edições; e o banco não aceita
-- carimbos "no futuro" (um celular com relógio adiantado não trava as edições dos outros).
create or replace function public.server_now() returns timestamptz language sql stable as $$ select now() $$;
grant execute on function public.server_now() to authenticated, anon;

create or replace function public.items_clamp_time()
returns trigger language plpgsql as $$
begin
  if new.updated_at is null or new.updated_at > now() + interval '2 minutes' then
    new.updated_at := now();
  end if;
  return new;
end $$;

drop trigger if exists items_clamp_time on public.items;
create trigger items_clamp_time before insert or update on public.items
  for each row execute function public.items_clamp_time();
-- (os gatilhos rodam em ordem alfabética: items_clamp_time antes de items_keep_newest)
-- Exclusões: o app grava um registro marcado como apagado (data._deleted = true) com a hora da exclusão,
-- assim uma versão antiga vinda de um aparelho offline não recria o que foi apagado.

// Regras de acesso (RLS), fotos, sincronização e exclusões testadas num PostgreSQL real em memória (PGlite).
// Reproduz as partes do Supabase usadas pelo schema (auth.uid(), papel "authenticated", storage). Não usa internet.
// Testa as regras de acesso (RLS) e a proteção contra sobrescrita num Postgres real (PGlite),
// reproduzindo as partes do Supabase usadas pelo schema: auth.uid(), papel "authenticated" e storage.
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
const db = new PGlite();
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222';
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  insert into auth.users values ('${A}'), ('${B}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role authenticated nologin; create role anon nologin;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id serial primary key, bucket_id text, name text, owner uuid default auth.uid());
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
`);
await db.exec(fs.readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8'));
await db.exec(`grant usage on schema public, storage, auth to authenticated, anon;
  grant select, insert, update, delete on public.items to authenticated;
  grant select, insert, update, delete on storage.objects to authenticated; grant usage on sequence storage.objects_id_seq to authenticated;
  grant execute on function auth.uid() to authenticated, anon;`);
const as = async (uid, sql) => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid || ''}', false); set role ${uid ? 'authenticated' : 'anon'};`);
  try { const r = await db.query(sql); return { rows: r.rows, n: r.affectedRows }; } catch (e) { return { error: e.message.split('\n')[0] }; } finally { await db.exec('reset role'); }
};
let fails = 0; const check = (c, m) => { console.log((c ? 'OK    ' : 'FALHA ') + m); if (!c) fails++; };
// A cria seus dados
check(!(await as(A, `insert into public.items (id, kind, data, updated_at) values ('profile','profile','{"name":"A","saude":"gestante"}','2026-11-30T10:00:00Z'), ('measure:1','measure','{"weight":60}','2026-11-30T10:00:00Z')`)).error, 'A grava os próprios dados');
check((await as(B, `select * from public.items`)).rows.length === 0, 'B não vê nenhum dado de A');
check((await as(B, `update public.items set data='{"hack":1}' where user_id='${A}'`)).n === 0, 'B não consegue alterar dados de A');
check((await as(B, `delete from public.items where user_id='${A}'`)).n === 0, 'B não consegue apagar dados de A');
check(!!(await as(B, `insert into public.items (user_id, id, kind, data) values ('${A}','x','profile','{}')`)).error, 'B não consegue gravar em nome de A');
check(!!(await as(B, `insert into public.items (user_id, id, kind, data) values ('${A}','profile','profile','{}') on conflict (user_id,id) do update set data = excluded.data`)).error, 'B não consegue sobrescrever A via upsert');
{ const r = await as(null, `select * from public.items`); check(!!r.error || r.rows.length === 0, 'Sem login (anônimo) não vê nada'); }
check((await as(A, `select * from public.items`)).rows.length === 2, 'A continua vendo seus 2 itens');
// Sobrescrita por versão antiga (aparelho que ficou offline)
await as(A, `insert into public.items (id, kind, data, updated_at) values ('profile','profile','{"name":"A nova"}','2026-11-30T12:00:00Z') on conflict (user_id,id) do update set data = excluded.data, updated_at = excluded.updated_at`);
await as(A, `insert into public.items (id, kind, data, updated_at) values ('profile','profile','{"name":"A velha"}','2026-11-30T11:00:00Z') on conflict (user_id,id) do update set data = excluded.data, updated_at = excluded.updated_at`);
const prof = (await as(A, `select data from public.items where id='profile'`)).rows[0].data;
check(prof.name === 'A nova', `versão mais antiga não sobrescreve a mais nova (ficou "${prof.name}")`);
check(!!(await as(A, `update public.items set user_id='${B}' where id='measure:1'`)).error || (await as(B, `select * from public.items`)).rows.length === 0, 'A não consegue "doar" um item para B');
// Exclusão com "lápide": versão antiga de aparelho offline não recria o registro apagado
await as(A, `insert into public.items (id, kind, data, updated_at) values ('cardio:9','cardio','{"id":"9","minutes":30}','2026-11-30T10:00:00Z')`);
await as(A, `insert into public.items (id, kind, data, updated_at) values ('cardio:9','cardio','{"id":"9","_deleted":true}','2026-11-30T12:00:00Z') on conflict (user_id,id) do update set data = excluded.data, updated_at = excluded.updated_at`);
await as(A, `insert into public.items (id, kind, data, updated_at) values ('cardio:9','cardio','{"id":"9","minutes":99}','2026-11-30T11:00:00Z') on conflict (user_id,id) do update set data = excluded.data, updated_at = excluded.updated_at`);
check((await as(A, `select data from public.items where id='cardio:9'`)).rows[0].data._deleted === true, 'registro apagado não é recriado por versão antiga');
// Relógio adiantado: carimbo no futuro vira "agora"
await as(A, `insert into public.items (id, kind, data, updated_at) values ('settings','settings','{}','2999-01-01T00:00:00Z')`);
const ts = (await as(A, `select updated_at from public.items where id='settings'`)).rows[0].updated_at;
check(new Date(ts).getFullYear() < 2999, 'carimbo no futuro é corrigido para a hora do servidor');
check(!(await as(A, `select public.server_now()`)).error, 'app consegue ler a hora do servidor');
// Fotos (storage)
check(!(await as(A, `insert into storage.objects (bucket_id, name) values ('fotos', '${A}/f1.jpg')`)).error, 'A envia foto para a própria pasta');
check(!!(await as(B, `insert into storage.objects (bucket_id, name) values ('fotos', '${A}/intrusa.jpg')`)).error, 'B não envia foto para a pasta de A');
check((await as(B, `select * from storage.objects`)).rows.length === 0, 'B não vê as fotos de A');
check((await as(B, `delete from storage.objects where name like '${A}/%'`)).n === 0, 'B não apaga as fotos de A');
check((await as(A, `select * from storage.objects`)).rows.length === 1, 'A vê a própria foto');
// Apagar todos os meus dados (A) não afeta B
await as(B, `insert into public.items (id, kind, data) values ('profile','profile','{"name":"B"}')`);
await as(A, `delete from public.items where user_id='${A}'`);
check((await as(B, `select * from public.items`)).rows.length === 1, 'Apagar a conta de A não mexe nos dados de B');
console.log(fails ? `\n${fails} FALHAS` : '\nRLS e sincronização: tudo certo');

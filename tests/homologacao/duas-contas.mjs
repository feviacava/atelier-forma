// TESTE REAL EM HOMOLOGAÇÃO — duas contas de teste num projeto Supabase separado (nunca o de produção).
// Requisitos: schema.sql aplicado, função delete-account publicada, "Confirm email" desligado no projeto de teste.
// Uso:
//   cd tests && npm install
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_ANON_KEY=sb_publishable_... node homologacao/duas-contas.mjs
// O script cria duas contas fictícias, roda os cenários e, no fim, EXCLUI as duas contas (limpeza).
import { createClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_ANON_KEY;
if (!URL || !KEY) { console.error('Defina SUPABASE_URL e SUPABASE_ANON_KEY do projeto de HOMOLOGAÇÃO.'); process.exit(2); }
const stamp = Date.now().toString(36);
const PASS = process.env.TEST_PASSWORD || `Teste-${stamp}-af!`;
const mk = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const A = mk(), B = mk();
const results = []; const check = (ok, s, d = '') => { results.push({ ok: !!ok, s, d }); console.log(`${ok ? '✓' : '✗'} ${s}${d ? ' — ' + d : ''}`); };
const now = (min = 0) => new Date(Date.now() + min * 60000).toISOString();
const photo = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]); // JPEG mínimo (fictício)

async function signup(c, who) {
  const email = `af-teste-${who}-${stamp}@exemplo-teste.com`;
  const { data, error } = await c.auth.signUp({ email, password: PASS, options: { data: { name: `Teste ${who}` } } });
  if (error) throw new Error(`cadastro ${who}: ${error.message}`);
  if (!data.session) throw new Error('O projeto de teste exige confirmação de e-mail. Desligue "Confirm email" em Authentication → Providers → Email.');
  return { email, id: data.user.id };
}
const put = (c, uid, id, kind, data, updated_at = now()) => c.from('items').upsert({ user_id: uid, id, kind, data, updated_at }, { onConflict: 'user_id,id' });

try {
  // ---------- Conta A ----------
  const ua = await signup(A, 'a'); check(true, 'Conta A: cadastro', ua.email);
  check(!(await put(A, ua.id, 'profile', 'profile', { name: 'Teste A', limits: ['joelho'] })).error, 'Conta A: perfil salvo');
  check(!(await put(A, ua.id, 'program', 'program', { name: 'Plano A', days: [{ id: 'd1', exercises: [{ exId: 'hip_thrust_bb' }] }] })).error, 'Conta A: treino gerado salvo');
  check(!(await put(A, ua.id, 'session:s1', 'session', { id: 's1', date: '2026-11-30', entries: [{ exId: 'hip_thrust_bb', sets: [{ kg: 60, reps: '10', done: true }] }] })).error, 'Conta A: registro de cargas');
  check(!(await put(A, ua.id, 'change:c1', 'change', { id: 'c1', what: 'Substituição em A', from: 'Elevação pélvica com barra', to: 'Elevação pélvica na máquina' })).error, 'Conta A: alteração de exercício registrada');
  check(!(await put(A, ua.id, 'measure:m1', 'measure', { id: 'm1', date: '2026-11-30', weight: 60 })).error, 'Conta A: medida registrada');
  check(!(await put(A, ua.id, 'settings', 'settings', { favorites: ['hip_thrust_bb'] })).error, 'Conta A: favorito salvo');
  check(!(await A.storage.from('fotos').upload(`${ua.id}/p1.jpg`, photo, { contentType: 'image/jpeg', upsert: true })).error, 'Conta A: foto enviada');
  check(!(await put(A, ua.id, 'photo:p1', 'photo', { id: 'p1', date: '2026-11-30', pose: 'frente' })).error, 'Conta A: ficha da foto salva');
  const hA = await A.from('items').select('id').eq('kind', 'session');
  check(hA.data?.length === 1, 'Conta A: histórico próprio visível', `${hA.data?.length} treino(s)`);

  // ---------- Conta B ----------
  const ub = await signup(B, 'b'); check(true, 'Conta B: cadastro independente', ub.email);
  check(!(await put(B, ub.id, 'profile', 'profile', { name: 'Teste B' })).error, 'Conta B: perfil salvo');
  check(!(await put(B, ub.id, 'program', 'program', { name: 'Plano B', days: [{ id: 'x', exercises: [{ exId: 'lat_pulldown_front' }] }] })).error, 'Conta B: outro treino');
  check(!(await put(B, ub.id, 'session:s9', 'session', { id: 's9', date: '2026-11-30', entries: [{ exId: 'lat_pulldown_front', sets: [{ kg: 35, reps: '12', done: true }] }] })).error, 'Conta B: registro de cargas');
  await B.storage.from('fotos').upload(`${ub.id}/pb.jpg`, photo, { contentType: 'image/jpeg', upsert: true });

  // ---------- Acessos indevidos (todos devem ser negados) ----------
  const seeB = await A.from('items').select('*').eq('user_id', ub.id);
  check((seeB.data || []).length === 0, 'A NÃO vê dados de B');
  const allA = await A.from('items').select('user_id');
  check((allA.data || []).every((r) => r.user_id === ua.id), 'A só recebe linhas da própria conta');
  const upd = await A.from('items').update({ data: { name: 'invadido' } }).eq('user_id', ub.id).select();
  check(!upd.error ? (upd.data || []).length === 0 : true, 'A NÃO altera dados de B');
  const del = await A.from('items').delete().eq('user_id', ub.id).select();
  check(!del.error ? (del.data || []).length === 0 : true, 'A NÃO exclui dados de B');
  check(!!(await A.from('items').insert({ user_id: ub.id, id: 'intruso', kind: 'profile', data: {} })).error, 'A NÃO grava em nome de B');
  const bStill = await B.from('items').select('id');
  check((bStill.data || []).length === 3 && !(bStill.data || []).some((r) => r.id === 'intruso'), 'Dados de B intactos depois das tentativas', `${bStill.data?.length} itens`);
  const listB = await A.storage.from('fotos').list(ub.id);
  check((listB.data || []).length === 0, 'A NÃO lista fotos de B');
  check(!!(await A.storage.from('fotos').download(`${ub.id}/pb.jpg`)).error, 'A NÃO baixa foto de B');
  const sig = await A.storage.from('fotos').createSignedUrl(`${ub.id}/pb.jpg`, 60);
  check(!!sig.error || !sig.data?.signedUrl, 'A NÃO gera link para foto de B');
  check(!!(await A.storage.from('fotos').upload(`${ub.id}/intrusa.jpg`, photo, { contentType: 'image/jpeg' })).error, 'A NÃO envia foto para a pasta de B');
  const favB = await B.from('items').select('data').eq('id', 'settings');
  check((favB.data || []).length === 0, 'Favoritos/preferências de A não aparecem para B');
  const anon = mk(); const an = await anon.from('items').select('*');
  check(!!an.error || (an.data || []).length === 0, 'Sem login não vê nada');

  // ---------- Sincronização ----------
  await put(A, ua.id, 'measure:m1', 'measure', { id: 'm1', weight: 61 }, now(0));
  await put(A, ua.id, 'measure:m1', 'measure', { id: 'm1', weight: 59 }, now(-60)); // aparelho que ficou offline
  const m1 = await A.from('items').select('data').eq('id', 'measure:m1').single();
  check(m1.data?.data?.weight === 61, 'Versão antiga (aparelho offline) não sobrescreve a mais nova', `peso ${m1.data?.data?.weight}`);
  await put(A, ua.id, 'session:s1', 'session', { id: 's1', _deleted: true }, now(0));
  await put(A, ua.id, 'session:s1', 'session', { id: 's1', date: '2026-11-30', entries: [] }, now(-60));
  const s1 = await A.from('items').select('data').eq('id', 'session:s1').single();
  check(s1.data?.data?._deleted === true, 'Registro excluído não é recriado por versão antiga');
  await put(A, ua.id, 'cfg', 'settings', { x: 1 }, '2999-01-01T00:00:00Z');
  const cfg = await A.from('items').select('updated_at').eq('id', 'cfg').single();
  check(new Date(cfg.data?.updated_at).getFullYear() < 2999, 'Relógio adiantado é corrigido pelo servidor');
  check(!(await A.rpc('server_now')).error, 'Hora do servidor disponível para o app');

  // ---------- Exclusão de foto ----------
  check(!(await A.storage.from('fotos').remove([`${ua.id}/p1.jpg`])).error, 'Conta A: foto excluída do armazenamento');
  const left = await A.storage.from('fotos').list(ua.id);
  check((left.data || []).length === 0, 'Nenhum arquivo de A ficou no armazenamento');

  // ---------- Exclusão das contas (também é a limpeza do teste) ----------
  for (const [c, u, who] of [[A, ua, 'A'], [B, ub, 'B']]) {
    const r = await c.functions.invoke('delete-account', { method: 'POST' });
    check(!r.error && r.data?.ok, `Conta ${who}: exclusão completa pela função do servidor`, r.error?.message || '');
    const again = await mk().auth.signInWithPassword({ email: u.email, password: PASS });
    check(!!again.error, `Conta ${who}: login não funciona mais depois da exclusão`);
  }
} catch (e) {
  check(false, 'Execução interrompida', e.message);
}
const fails = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - fails}/${results.length} cenários ok${fails ? ` — ${fails} falha(s)` : ''}`);
process.exitCode = fails ? 1 : 0;

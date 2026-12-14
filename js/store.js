// Camada de dados: login + sincronização com o Supabase, com cache local e fila offline.
// Sem Supabase configurado, funciona em modo local (apenas neste aparelho).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { logError } from './errors.js';

const SINGLETONS = ['profile', 'program', 'programOriginal', 'settings', 'draft', 'exNotes'];
const COLLECTIONS = { session: 'sessions', cardio: 'cardio', measure: 'measures', change: 'changes', custom: 'customExercises', photo: 'photos' };

let sb = null; // cliente supabase
let user = null; // { id, email, name }
let mode = 'local';
let state = emptyState();
let listeners = [];
let recoveryPending = false;
export const consumeRecovery = () => { const r = recoveryPending; recoveryPending = false; return r; };

function emptyState() {
  return { profile: null, program: null, programOriginal: null, settings: { sound: true, vibrate: true, autoRest: true }, draft: null, exNotes: {}, sessions: [], cardio: [], measures: [], changes: [], customExercises: [], photos: [] };
}

const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const cacheKey = () => `af:data:${user?.id || 'local'}`;
const queueKey = () => `af:queue:${user?.id || 'local'}`;

export const isCloud = () => mode === 'cloud' || mode === 'cloud-offline';
export const getUser = () => user;
export const getState = () => state;
export function onChange(fn) { listeners.push(fn); return () => { listeners = listeners.filter((f) => f !== fn); }; }
const emit = (why) => listeners.forEach((f) => f(why));

let attempts = 0;
// Diferença entre o relógio do aparelho e o do servidor: evita que um celular com hora errada
// "ganhe" ou "perca" conflitos de sincronização
let clockOffset = 0;
async function syncClock() {
  try { const t0 = Date.now(); const { data, error } = await sb.rpc('server_now'); if (!error && data) clockOffset = new Date(data).getTime() - (t0 + Date.now()) / 2; } catch { /* sem a função no banco: usa o relógio do aparelho */ }
}
const nowISO = () => new Date(Date.now() + clockOffset).toISOString();
async function connect() {
  // o navegador guarda uma importação que falhou; nas novas tentativas o endereço muda um pouco
  const url = 'https://esm.sh/@supabase/supabase-js@2' + (attempts++ ? `?retry=${attempts}` : '');
  const mod = await import(url);
  sb = mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') { recoveryPending = true; emit('recovery'); }
    if (event === 'SIGNED_OUT') { user = null; state = emptyState(); emit('auth'); }
  });
}
// Se o app abriu sem internet, tenta conectar de novo quando a conexão voltar
async function reconnect() {
  if (mode !== 'cloud-offline') return;
  try { await connect(); const { data } = await sb.auth.getSession(); if (data.session) setUser(data.session.user); mode = 'cloud'; await flushQueue(); } catch { /* segue offline */ }
}
if (typeof window !== 'undefined') window.addEventListener('online', reconnect);

// Segurança: a chave secreta dá acesso a TODOS os dados; se for colada por engano, o app se recusa a usar
function isSecretKey(k) {
  if (/^sb_secret_/.test(k)) return true;
  try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch { return false; }
}
export async function initStore() {
  if (SUPABASE_ANON_KEY && isSecretKey(SUPABASE_ANON_KEY)) {
    document.body.innerHTML = '<div style="padding:32px;font:16px system-ui;color:#3A1118"><b>Configuração errada.</b><p>Foi colada a chave <b>secreta</b> do Supabase em js/config.js. Troque pela chave <b>publicável</b> (sb_publishable_... ou anon public) e, por segurança, gere uma nova chave secreta no Supabase.</p></div>';
    throw new Error('Chave secreta do Supabase no app');
  }
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    // link de "esqueci minha senha": o aviso do Supabase pode chegar antes do app escutar
    if (/type=recovery/.test(location.hash + location.search)) recoveryPending = true;
    try {
      await connect();
      mode = 'cloud';
      const { data } = await sb.auth.getSession();
      if (data.session) setUser(data.session.user);
    } catch (e) {
      console.warn('Supabase indisponível, usando cache local', e);
      mode = 'cloud-offline';
      const last = lsGet('af:lastUser', null);
      if (last) user = last;
    }
  } else {
    mode = 'local';
    user = { id: 'local', email: '', name: '' };
  }
  return { mode, user };
}

function setUser(u) {
  user = { id: u.id, email: u.email, name: u.user_metadata?.name || '' };
  lsSet('af:lastUser', user);
}

// ---------------- Autenticação ----------------
export async function signUp(email, password, name) {
  needConn();
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: location.origin + location.pathname } });
  if (error) throw translateError(error);
  if (data.session) setUser(data.session.user);
  return { needsConfirm: !data.session };
}
export async function signIn(email, password) {
  needConn();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw translateError(error);
  setUser(data.user);
}
// Código de acesso por e-mail: cria a conta no primeiro acesso, sem precisar de senha
export async function sendEmailCode(email, name) {
  needConn();
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, data: name ? { name } : undefined, emailRedirectTo: location.origin + location.pathname } });
  if (error) throw translateError(error);
}
export async function verifyEmailCode(email, token) {
  needConn();
  const { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw new Error('Código inválido ou vencido. Peça um novo código.');
  setUser(data.user || data.session?.user);
}
export async function signOut() {
  clearTimeout(draftTimer);
  if (sb) await sb.auth.signOut();
  // Aparelho compartilhado: não deixa os dados da conta guardados depois de sair (só se nada ficou pendente)
  try { if (!lsGet(queueKey(), []).length) { localStorage.removeItem(cacheKey()); localStorage.removeItem(queueKey()); } } catch { /* */ }
  user = mode === 'local' ? { id: 'local' } : null;
  state = emptyState();
  emit('auth');
}
// Apaga tudo o que está salvo neste aparelho e volta para o cadastro (sem recarregar a página)
export function wipeLocal() {
  clearTimeout(draftTimer);
  try { Object.keys(localStorage).filter((k) => k.startsWith('af:')).forEach((k) => localStorage.removeItem(k)); } catch { /* sem armazenamento */ }
  wipePhotosLocal();
  state = emptyState();
  emit('auth');
}
// Apaga TODOS os dados da conta na nuvem (treinos, medidas, fotos). O login continua existindo.
// Apaga as fotos da pessoa no armazenamento (em lotes). Se falhar, PARA e avisa: os registros
// que permitem achar as fotos não são apagados antes, para nada ficar abandonado sem controle.
async function removeAllPhotos() {
  for (let guard = 0; guard < 100; guard++) {
    const { data: files, error } = await sb.storage.from('fotos').list(user.id, { limit: 1000 });
    if (error) throw new Error('Não foi possível listar as suas fotos para apagar. Tente de novo com internet.');
    if (!files?.length) return;
    const { error: e2 } = await sb.storage.from('fotos').remove(files.map((f) => `${user.id}/${f.name}`));
    if (e2) throw new Error('Não foi possível apagar as suas fotos agora. Nada foi apagado; tente de novo com internet.');
  }
}
// Apaga TODOS os dados da conta na nuvem (fotos primeiro, depois treinos, medidas, plano). O login continua existindo.
export async function wipeAccountData() {
  if (mode !== 'cloud' || !sb) throw new Error('Sem conexão com a internet. Conecte-se para apagar os dados da conta.');
  await removeAllPhotos();
  const { error } = await sb.from('items').delete().eq('user_id', user.id);
  if (error) throw translateError(error);
  wipeLocal();
}
// Exclui a conta de login também. Isso exige a chave administrativa, que fica só no servidor
// (função "delete-account" do Supabase; nunca no app). Sem a função instalada, apaga os dados e avisa.
export async function deleteAccount() {
  if (mode !== 'cloud' || !sb) throw new Error('Sem conexão com a internet. Conecte-se para excluir a conta.');
  await removeAllPhotos();
  const { data, error } = await sb.functions.invoke('delete-account', { method: 'POST' });
  if (!error && data?.ok) { lsClearAccount(); await sb.auth.signOut().catch(() => {}); user = null; state = emptyState(); emit('auth'); return { full: true }; }
  // função não instalada ou falhou: apaga os dados (a conta de login continua) e informa
  const { error: e2 } = await sb.from('items').delete().eq('user_id', user.id);
  if (e2) throw translateError(e2);
  logError('excluir conta', error?.message || 'função delete-account indisponível');
  lsClearAccount(); await sb.auth.signOut().catch(() => {}); user = null; state = emptyState(); emit('auth');
  return { full: false };
}
function lsClearAccount() { try { localStorage.removeItem(cacheKey()); localStorage.removeItem(queueKey()); } catch { /* */ } }
export async function resetPassword(email) {
  needConn();
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) throw translateError(error);
}
export async function updatePassword(password) {
  needConn();
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw translateError(error);
}
function needConn() { if (!sb) throw new Error('Sem conexão com a internet. Conecte-se para entrar.'); }
function translateError(e) {
  const m = (e.message || '').toLowerCase();
  if (m.includes('invalid login')) return new Error('E-mail ou senha incorretos.');
  if (m.includes('already registered')) return new Error('Esse e-mail já tem cadastro. Entre com a sua senha.');
  if (m.includes('password should be')) return new Error('A senha precisa ter pelo menos 6 caracteres.');
  if (m.includes('email not confirmed')) return new Error('Confirme o seu e-mail pelo link que enviamos antes de entrar.');
  if (m.includes('email rate limit')) return new Error('O limite de e-mails por hora foi atingido. Entre com e-mail e senha, ou tente o código de novo daqui a 1 hora.');
  if (m.includes('security purposes')) return new Error('Espere 1 minuto antes de pedir outro código.');
  if (m.includes('expired') || m.includes('invalid') && m.includes('token')) return new Error('Código vencido ou incorreto. Use o código do e-mail mais recente.');
  if (m.includes('rate limit')) return new Error('Muitas tentativas seguidas. Espere alguns minutos e tente de novo.');
  if (m.includes('signups not allowed')) return new Error('Cadastro de novas contas está desativado no Supabase.');
  if (m.includes('fetch') || m.includes('load failed') || m.includes('networkerror')) return new Error('Não foi possível falar com o servidor. Confira a internet; se ela estiver funcionando, o servidor pode estar em manutenção. Tente de novo em alguns minutos.');
  if (m.includes('sending') || m.includes('smtp') || m.includes('email address not authorized')) return new Error('Não foi possível enviar o e-mail agora. Entre com e-mail e senha.');
  return new Error(e.message || 'Algo deu errado. Tente de novo.');
}

// ---------------- Carregamento ----------------
export async function loadData() {
  state = { ...emptyState(), ...lsGet(cacheKey(), {}) };
  if (mode === 'cloud' && user) {
    await syncClock();
    await flushQueue();
    try {
      const rows = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from('items').select('id,kind,data').range(from, from + 999);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 1000) break;
      }
      const fresh = emptyState();
      for (const r of rows) {
        if (r.data?._deleted) continue; // registro apagado
        if (SINGLETONS.includes(r.kind)) fresh[r.kind] = r.data;
        else if (COLLECTIONS[r.kind]) fresh[COLLECTIONS[r.kind]].push(r.data);
      }
      // mantém o rascunho local se for mais recente
      const localDraft = state.draft;
      if (localDraft && (!fresh.draft || (localDraft.updatedAt || '') > (fresh.draft.updatedAt || ''))) fresh.draft = localDraft;
      fresh.settings = { ...emptyState().settings, ...(fresh.settings || {}) };
      // o que não conseguiu subir ainda (sem internet, erro) continua valendo por cima do servidor
      applyQueue(fresh, lsGet(queueKey(), []));
      state = fresh;
      sortAll();
      lsSet(cacheKey(), state);
    } catch (e) {
      console.warn('Sem conexão, usando dados salvos no aparelho', e); logError('carregar dados', e?.message || e);
    }
  }
  sortAll();
  return state;
}

function sortAll() {
  const byDate = (a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || '');
  state.sessions.sort(byDate); state.cardio.sort(byDate); state.measures.sort(byDate); state.photos.sort(byDate);
  state.changes.sort((a, b) => (a.at || '').localeCompare(b.at || ''));
}

// ---------------- Escrita ----------------
// A hora da edição viaja junto com o item (e não a hora do envio): é o que decide qual versão é a mais nova
const stamp = (obj) => { if (obj && typeof obj === 'object') obj._ts = nowISO(); return obj; };
function rowFor(kind, obj) {
  const id = SINGLETONS.includes(kind) ? kind : `${kind}:${obj.id}`;
  return { id, kind, date: obj?.date || null, data: obj, updated_at: obj?._ts || new Date().toISOString() };
}
// Reaplica por cima dos dados do servidor o que ainda está na fila (editado offline e não enviado)
function applyQueue(target, q) {
  for (const op of q) {
    if (op.type === 'put' && op.row.data?._deleted) {
      const { kind, data } = op.row;
      if (SINGLETONS.includes(kind)) target[kind] = null; else if (COLLECTIONS[kind]) target[COLLECTIONS[kind]] = target[COLLECTIONS[kind]].filter((x) => x.id !== data.id);
    } else if (op.type === 'put') {
      const { kind, data } = op.row;
      if (SINGLETONS.includes(kind)) { if (!target[kind] || (data._ts || '') >= (target[kind]._ts || '')) target[kind] = data; }
      else if (COLLECTIONS[kind]) { const list = target[COLLECTIONS[kind]]; const i = list.findIndex((x) => x.id === data.id); if (i < 0) list.push(data); else if ((data._ts || '') >= (list[i]._ts || '')) list[i] = data; }
    } else {
      const [kind, id] = op.id.includes(':') ? op.id.split(/:(.+)/) : [op.id, null];
      if (!id) target[kind] = null; else if (COLLECTIONS[kind]) target[COLLECTIONS[kind]] = target[COLLECTIONS[kind]].filter((x) => x.id !== id);
    }
  }
}

function persistLocal() {
  if (!lsSet(cacheKey(), state)) { console.warn('Armazenamento local cheio'); logError('armazenamento', 'localStorage cheio ou bloqueado'); emit('storage-full'); }
}

async function pushOp(op) {
  if (mode === 'local' || !user) return;
  let q = lsGet(queueKey(), []);
  const key = op.type === 'put' ? op.row.id : op.id;
  // não remove o primeiro item (pode estar sendo enviado agora)
  q = q.filter((x, i) => i === 0 || (x.type === 'put' ? x.row.id : x.id) !== key);
  q.push(op);
  lsSet(queueKey(), q);
  await flushQueue();
}

let flushing = false;
export async function flushQueue() {
  if (mode !== 'cloud' || !user || flushing) return;
  flushing = true;
  try {
    // relê a fila a cada passo: alterações feitas durante o envio entram no final e não se perdem
    for (let guard = 0; guard < 5000; guard++) {
      const q = lsGet(queueKey(), []);
      if (!q.length) break;
      const op = q[0];
      let error;
      if (op.type === 'put') ({ error } = await sb.from('items').upsert({ ...op.row, user_id: user.id }, { onConflict: 'user_id,id' }));
      else ({ error } = await sb.from('items').delete().eq('id', op.id));
      if (error) { console.warn('Sincronização pendente', error.message); logError('sincronização', error.message); break; }
      const now = lsGet(queueKey(), []);
      if (now.length && JSON.stringify(now[0]) === JSON.stringify(op)) now.shift();
      lsSet(queueKey(), now);
    }
    emit('sync');
  } catch (e) {
    console.warn('Offline: alterações ficam na fila', e);
  } finally {
    flushing = false;
  }
}
export const pendingCount = () => lsGet(queueKey(), []).length;
if (typeof window !== 'undefined') window.addEventListener('online', () => flushQueue());

// Salva um item único (perfil, programa, ajustes, rascunho...)
export function setSingle(kind, obj, { silent } = {}) {
  stamp(obj);
  state[kind] = obj;
  persistLocal();
  if (obj === null) pushOp({ type: 'put', row: rowFor(kind, { _deleted: true, _ts: nowISO() }) });
  else pushOp({ type: 'put', row: rowFor(kind, obj) });
  if (!silent) emit(kind);
}

// Insere ou atualiza um item de coleção (sessão, cardio, medida, mudança, exercício próprio)
export function upsert(kind, obj, { silent } = {}) {
  stamp(obj);
  const list = state[COLLECTIONS[kind]];
  const i = list.findIndex((x) => x.id === obj.id);
  if (i >= 0) list[i] = obj; else list.push(obj);
  sortAll();
  persistLocal();
  pushOp({ type: 'put', row: rowFor(kind, obj) });
  if (!silent) emit(kind);
}

export function remove(kind, id) {
  const key = COLLECTIONS[kind];
  state[key] = state[key].filter((x) => x.id !== id);
  persistLocal();
  // a exclusão vai como um registro "apagado" com a hora: versões antigas vindas de outro aparelho não o recriam
  pushOp({ type: 'put', row: rowFor(kind, { id, _deleted: true, _ts: nowISO() }) });
  emit(kind);
}

// Rascunho do treino: salva no aparelho a cada toque e na nuvem com atraso
let draftTimer = null;
export function saveDraft(draft) {
  if (draft) { draft.updatedAt = nowISO(); draft._ts = draft.updatedAt; }
  state.draft = draft;
  persistLocal();
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    if (draft) pushOp({ type: 'put', row: rowFor('draft', draft) }); else pushOp({ type: 'put', row: rowFor('draft', { _deleted: true, _ts: nowISO() }) });
  }, 2500);
}

// ---------------- Fotos (arquivo da imagem fora do banco) ----------------
// Nuvem: Supabase Storage, pasta própria de cada pessoa no bucket privado "fotos".
// Modo local: IndexedDB do aparelho (cabe muito mais que o localStorage).
const IDB = 'af-photos';
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(IDB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('blobs');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbDo(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => { const tx = db.transaction('blobs', mode); const st = tx.objectStore('blobs'); const req = fn(st); tx.oncomplete = () => res(req?.result); tx.onerror = () => rej(tx.error); });
}
const photoPath = (id) => `${user.id}/${id}.jpg`;
export async function savePhotoBlob(id, blob) {
  if (mode === 'cloud') {
    const { error } = await sb.storage.from('fotos').upload(photoPath(id), blob, { contentType: 'image/jpeg', upsert: true });
    if (error) throw new Error('Não foi possível enviar a foto. Confira a conexão e tente de novo.');
  } else {
    await idbDo('readwrite', (st) => st.put(blob, id));
  }
}
const urlCache = new Map();
export async function photoURL(id) {
  const hit = urlCache.get(id);
  if (hit && (mode !== 'cloud' || Date.now() - hit.at < 50 * 60 * 1000)) return hit.url;
  let url = null;
  if (mode === 'cloud') {
    const { data } = await sb.storage.from('fotos').createSignedUrl(photoPath(id), 3600);
    url = data?.signedUrl || null;
  } else {
    const blob = await idbDo('readonly', (st) => st.get(id));
    url = blob ? URL.createObjectURL(blob) : null;
  }
  if (url) urlCache.set(id, { url, at: Date.now() });
  return url;
}
export async function deletePhoto(id) {
  // Só apaga o registro depois de o arquivo ter sido apagado de verdade
  if (mode === 'cloud') {
    const { error } = await sb.storage.from('fotos').remove([photoPath(id)]);
    if (error) throw new Error('Não foi possível excluir a foto agora. Ela continua guardada; tente de novo com internet.');
  } else if (mode === 'cloud-offline') {
    throw new Error('Sem internet: para excluir a foto do armazenamento, conecte-se e tente de novo.');
  } else {
    await idbDo('readwrite', (st) => st.delete(id));
  }
  urlCache.delete(id);
  remove('photo', id);
}
export async function wipePhotosLocal() { try { await idbDo('readwrite', (st) => st.clear()); } catch { /* */ } }

// ---------------- Backup ----------------
export function exportBackup() {
  const { draft, photos, ...rest } = state;
  return { app: 'atelier-forma', version: 2, exportedAt: new Date().toISOString(), data: rest };
}

export async function importBackup(json) {
  if (!json || json.app !== 'atelier-forma' || !json.data) throw new Error('Arquivo não reconhecido como backup do Atelier Forma.');
  const d = json.data;
  for (const k of ['profile', 'program', 'programOriginal', 'settings', 'exNotes']) if (d[k]) setSingle(k, d[k], { silent: true });
  for (const [kind, key] of Object.entries(COLLECTIONS)) if (kind !== 'photo') for (const item of d[key] || []) upsert(kind, item, { silent: true });
  emit('import');
}

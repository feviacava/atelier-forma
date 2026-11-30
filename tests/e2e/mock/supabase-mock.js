// Simulação do Supabase para testes (dados no sessionStorage da página)
const K = 'mock-supabase';
const load = () => JSON.parse(sessionStorage.getItem(K) || '{"users":{},"items":[],"files":{},"session":null}');
const save = (d) => sessionStorage.setItem(K, JSON.stringify(d));
const err = (message) => ({ message });
const offline = () => window.__mockOffline === true;
export function createClient() {
  const listeners = [];
  const auth = {
    async getSession() { const d = load(); return { data: { session: d.session } }; },
    async signUp({ email, password, options }) {
      const d = load(); if (d.users[email]) return { data: {}, error: err('User already registered') };
      const user = { id: 'u-' + Math.random().toString(36).slice(2, 8), email, user_metadata: options?.data || {} };
      d.users[email] = { password, user }; d.session = { user }; save(d); return { data: { session: d.session, user }, error: null };
    },
    async signInWithPassword({ email, password }) {
      const d = load(); const u = d.users[email]; if (!u || u.password !== password) return { data: {}, error: err('Invalid login credentials') };
      d.session = { user: u.user }; save(d); return { data: { user: u.user, session: d.session }, error: null };
    },
    async signOut() { const d = load(); d.session = null; save(d); listeners.forEach((f) => f('SIGNED_OUT', null)); return { error: null }; },
    async resetPasswordForEmail() { return { error: null }; },
    async signInWithOtp({ email, options }) {
      const d = load(); if (!d.users[email]) d.users[email] = { password: null, user: { id: 'u-' + Math.random().toString(36).slice(2, 8), email, user_metadata: options?.data || {} } };
      d.codes = { ...(d.codes || {}), [email]: '123456' }; save(d); return { error: null };
    },
    async verifyOtp({ email, token }) {
      const d = load(); if (!d.codes || d.codes[email] !== token) return { data: {}, error: err('Token has expired or is invalid') };
      d.session = { user: d.users[email].user }; delete d.codes[email]; save(d); return { data: { user: d.users[email].user, session: d.session }, error: null };
    },
    async updateUser() { return { error: null }; },
    onAuthStateChange(fn) { listeners.push(fn); return { data: { subscription: { unsubscribe() {} } } }; },
  };
  const uidNow = () => load().session?.user?.id;
  function from() {
    return {
      select() { return { async range(a, b) { if (offline()) return { data: null, error: err('Failed to fetch') }; const rows = load().items.filter((r) => r.user_id === uidNow()); return { data: rows.slice(a, b + 1), error: null }; } }; },
      async upsert(row) {
        if (offline()) return { error: err('Failed to fetch') };
        if (row.user_id !== uidNow()) return { error: err('RLS') };
        if (!row.updated_at || new Date(row.updated_at).getTime() > Date.now() + 120000) row = { ...row, updated_at: new Date().toISOString() };
        const d = load(); const i = d.items.findIndex((r) => r.user_id === row.user_id && r.id === row.id);
        if (i >= 0) { if ((row.updated_at || '') >= (d.items[i].updated_at || '')) d.items[i] = row; } else d.items.push(row); save(d); return { error: null };
      },
      delete() { return { async eq(f, id) { if (offline()) return { error: err('Failed to fetch') }; const d = load(); d.items = d.items.filter((r) => !(r.user_id === uidNow() && (f === 'user_id' ? r.user_id === id : r.id === id))); save(d); return { error: null }; } }; },
    };
  }
  const storage = { from() { return {
    async upload(path, blob) { if (offline()) return { error: err('offline') }; if (!path.startsWith(uidNow() + '/')) return { error: err('RLS') }; const url = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }); const d = load(); d.files[path] = url; save(d); return { error: null }; },
    async createSignedUrl(path) { const d = load(); if (!path.startsWith(uidNow() + '/')) return { data: null }; return { data: d.files[path] ? { signedUrl: d.files[path] } : null }; },
    async list(folder) { const d = load(); return { data: Object.keys(d.files).filter((k) => k.startsWith(folder + '/')).map((k) => ({ name: k.slice(folder.length + 1) })), error: null }; },
    async remove(paths) { if (offline() || window.__mockStorageFail) return { data: null, error: err('storage indisponível') }; const d = load(); paths.forEach((p) => delete d.files[p]); save(d); return { data: paths.map((name) => ({ name })), error: null }; },
  }; } };
  const functions = { async invoke(name) {
    if (window.__mockNoFunction || name !== 'delete-account') return { data: null, error: err('Function not found') };
    const d = load(); const uid = uidNow(); if (!uid) return { data: null, error: err('sem login') };
    d.items = d.items.filter((r) => r.user_id !== uid); Object.keys(d.files).forEach((k) => { if (k.startsWith(uid + '/')) delete d.files[k]; });
    for (const [e, u] of Object.entries(d.users)) if (u.user.id === uid) delete d.users[e];
    save(d); return { data: { ok: true }, error: null };
  } };
  async function rpc(name) { if (name === 'server_now') return { data: new Date(Date.now() + (window.__mockServerSkewMs || 0)).toISOString(), error: null }; return { data: null, error: err('rpc') }; }
  return { auth, from, storage, functions, rpc };
}

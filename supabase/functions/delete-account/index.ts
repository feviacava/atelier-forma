// Supabase Edge Function: exclui a conta de quem está logado (fotos, dados e login).
// A chave administrativa (SUPABASE_SERVICE_ROLE_KEY) existe só aqui no servidor; o app nunca a vê.
// A função só age sobre a pessoa dona do token enviado: não aceita id de outra conta.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'método não permitido' });
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'sem login' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: { user }, error: authError } = await admin.auth.getUser(token);
  if (authError || !user) return json(401, { error: 'login inválido' });

  // 1) fotos (em lotes). Se falhar, para aqui: nada mais é apagado e o app avisa.
  for (let i = 0; i < 100; i++) {
    const { data: files, error } = await admin.storage.from('fotos').list(user.id, { limit: 1000 });
    if (error) return json(500, { error: 'falha ao listar fotos' });
    if (!files?.length) break;
    const { error: rmError } = await admin.storage.from('fotos').remove(files.map((f) => `${user.id}/${f.name}`));
    if (rmError) return json(500, { error: 'falha ao apagar fotos' });
  }
  // 2) dados (treinos, medidas, plano, ajustes...)
  const { error: itemsError } = await admin.from('items').delete().eq('user_id', user.id);
  if (itemsError) return json(500, { error: 'falha ao apagar dados' });
  // 3) a conta de login
  const { error: delError } = await admin.auth.admin.deleteUser(user.id);
  if (delError) return json(500, { error: 'falha ao excluir login' });
  return json(200, { ok: true });
});

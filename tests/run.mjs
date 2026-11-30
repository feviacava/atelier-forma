// Roda os testes automatizados (não precisam de internet nem de Supabase)
import { readdirSync } from 'fs';
import { spawnSync } from 'child_process';
const files = [...readdirSync(new URL('./unit', import.meta.url)).filter((f) => f.endsWith('.test.mjs')).map((f) => `unit/${f}`), 'banco/rls.test.mjs'];
let fail = 0;
for (const f of files) { const r = spawnSync(process.execPath, [f], { cwd: new URL('.', import.meta.url).pathname, stdio: 'inherit' }); if (r.status) fail++; }
console.log(fail ? `\n${fail} arquivo(s) com falha` : '\nTodos os testes automatizados passaram.');
process.exitCode = fail ? 1 : 0;

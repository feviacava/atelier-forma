// Pequeno ajudante de testes: registra cenários e resultados legíveis
export function suite(name) {
  const res = []; let fails = 0;
  const check = (ok, scenario, detail = '') => { res.push({ ok: !!ok, scenario, detail }); if (!ok) fails++; };
  const done = () => { console.log(`\n## ${name}`); for (const r of res) console.log(`${r.ok ? '  ✓' : '  ✗'} ${r.scenario}${r.detail ? ' — ' + r.detail : ''}`); console.log(`  ${res.length - fails}/${res.length} ok`); return fails; };
  return { check, done };
}
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const Y = new Date().getFullYear();

// Progressão: regras de aumento de carga e 12 semanas com dias variados (sem misturar dias)
import { suite } from './_util.mjs';
const L = await import('../../js/logic.js');
const S = await import('../../js/store.js');
const T = await import('../../js/data/templates.js');
const { check, done } = suite('Progressão de cargas');
const st = S.getState();
const sess = (date, exId, sets, extra = {}) => ({ id: date + exId, date, dayId: 'A', entries: [{ exId, sets: sets.map(([kg, reps]) => ({ kg, reps: String(reps), done: true })), ...extra }] });
const set = (arr) => { st.sessions.length = 0; st.sessions.push(...arr); };
const it = (exId, reps = '8–12', sets = 3) => ({ exId, sets, reps });
set([sess('2026-11-20', 'hip_thrust_bb', [[60, 12], [60, 12], [60, 12]])]); check(L.progression(it('hip_thrust_bb')).kg === 65, 'Todas as séries no topo da faixa → sugere +5 kg (barra, inferiores)');
set([sess('2026-11-20', 'hip_thrust_bb', [[60, 12], [60, 11], [60, 12]])]); check(L.progression(it('hip_thrust_bb')).kind === 'keep', 'Uma série abaixo do topo → mantém');
set([sess('2026-11-20', 'hip_thrust_bb', [[60, 12], [60, 12], [60, 12]], { rir: 0 })]); check(L.progression(it('hip_thrust_bb')).kind === 'keep', 'RIR 0 (até a falha) → mantém');
set([sess('2026-11-20', 'hip_thrust_bb', [[60, 12], [60, 12], [60, 12]], { flag: 'dor' })]); check(L.progression(it('hip_thrust_bb')).kind === 'keep', 'Marcou dor → mantém');
set([sess('2026-11-20', 'hip_thrust_bb', [[60, 12], [50, 12], [50, 12]])]); check(L.progression(it('hip_thrust_bb')).kind === 'keep', 'Séries mais leves → igualar antes de subir');
set([sess('2026-11-20', 'db_lateral_raise', [[6, 15], [6, 15], [6, 15]])]); check(L.progression(it('db_lateral_raise', '12–15')).kg === 7, 'Halter leve (6 kg) → sobe só 1 kg');
// Mesmo exercício em dois dias com faixas diferentes: cada dia compara com o seu
st.sessions.length = 0;
st.sessions.push({ id: 'a', date: '2026-11-10', dayId: 'D1', entries: [{ exId: 'leg_extension', reps: '6–10', sets: [{ kg: 50, reps: '10', done: true }] }] });
st.sessions.push({ id: 'b', date: '2026-11-12', dayId: 'D2', entries: [{ exId: 'leg_extension', reps: '12–15', sets: [{ kg: 30, reps: '15', done: true }] }] });
check(L.lastFor({ exId: 'leg_extension', reps: '6–10' }, 'D1').dayId === 'D1' && L.lastFor({ exId: 'leg_extension', reps: '12–15' }, 'D2').dayId === 'D2', 'Mesmo exercício em dias diferentes não mistura as comparações');
// 12 semanas simuladas
st.sessions.length = 0;
const prof = { goals: ['massa'], level: 'intermediario', days: 6, split: 'grupos', equipment: 'academia', sessionMin: 60 };
const prog = T.suggestProgram(prof); const first = {}, last = {};
for (let wk = 0; wk < 12; wk++) prog.days.forEach((d, di) => {
  const date = L.addDays('2026-01-05', wk * 7 + di);
  const entries = d.exercises.map((x) => { const pr = L.progression(x, d.id); let kg = Number(L.prefillSets(x, d.id)[0].kg) || 20; if (pr.kind === 'up' && pr.kg) kg = pr.kg; const top = Math.max(...String(x.reps).match(/\d+/g).map(Number)); const key = x.exId + d.id; first[key] ??= kg; last[key] = kg; return { exId: x.exId, reps: x.reps, rir: 2, sets: Array.from({ length: x.sets }, () => ({ kg, reps: String(top), done: true })) }; });
  st.sessions.push({ id: `${wk}-${di}`, date, dayId: d.id, entries });
});
const keys = Object.keys(first).filter((k) => !/push_up|reverse_crunch|plank|dead_bug|side_plank/.test(k));
check(keys.every((k) => last[k] > first[k]), `12 semanas, 6 dias com variação: todos os ${keys.length} exercícios com carga subiram de forma gradual`);
process.exitCode = done();

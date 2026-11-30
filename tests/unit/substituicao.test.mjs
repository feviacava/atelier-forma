// Substituições: todas existem, têm tipo coerente, e trocar mantém histórico e registra a mudança
import { suite } from './_util.mjs';
const { EXERCISES, EXERCISE_LIST } = await import('../../js/data/exercises.js');
const S = await import('../../js/store.js');
const P = await import('../../js/program.js');
const T = await import('../../js/data/templates.js');
const { check, done } = suite('Substituição de exercícios');
let missing = 0, badEq = 0;
for (const ex of EXERCISE_LIST) for (const s of ex.subs || []) {
  if (!EXERCISES[s.id]) missing++;
  else if (s.t === 'eq' && EXERCISES[s.id].pattern !== ex.pattern && EXERCISES[s.id].group !== ex.group) badEq++;
}
check(missing === 0, 'Toda substituição aponta para um exercício que existe', `${missing} faltando`);
check(badEq === 0, 'Substituição "equivalente" tem o mesmo padrão de movimento ou o mesmo grupo', `${badEq} incoerentes`);
check(EXERCISE_LIST.every((ex) => (ex.subs || []).length >= 2), 'Todo exercício tem pelo menos 2 alternativas');
const st = S.getState();
st.profile = { goals: ['massa'] }; st.program = T.suggestProgram({ goals: ['massa'], level: 'intermediario', days: 4, split: 'supinf', equipment: 'academia', sessionMin: 60 }); st.changes.length = 0;
const d = st.program.days[0]; const item = d.exercises[0]; const old = item.exId; const alt = EXERCISES[old].subs[0].id;
P.swapExercise(d.id, item.uid, alt);
const after = S.getState().program.days[0].exercises[0];
check(after.exId === alt && after.origExId === old, 'Trocar mantém o original guardado (dá para voltar)');
check(S.getState().changes.some((c) => /Substituição/.test(c.what)), 'A troca aparece no histórico de alterações');
P.restoreOriginal(d.id, item.uid);
check(S.getState().program.days[0].exercises[0].exId === old, 'Restaurar volta ao exercício original');
process.exitCode = done();

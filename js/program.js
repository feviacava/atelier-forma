// Alterações no plano de treino, sempre com registro no histórico de mudanças
import { getState, setSingle } from './store.js';
import { getEx, logChange } from './logic.js';
import { uid } from './data/templates.js';
import { parseReps } from './data/exercises.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

export function updateProgram(mutate) {
  const prog = clone(getState().program);
  const res = mutate(prog);
  prog.updatedAt = new Date().toISOString();
  setSingle('program', prog);
  return res;
}

const exName = (id) => getEx(id)?.name || id;
const findItem = (prog, dayId, itemUid) => { const d = prog.days.find((x) => x.id === dayId); return { d, it: d?.exercises.find((x) => x.uid === itemUid) }; };

export function swapExercise(dayId, itemUid, newExId) {
  updateProgram((p) => {
    const { d, it } = findItem(p, dayId, itemUid); if (!it) return;
    const old = it.exId;
    const ne = getEx(newExId);
    const wasTimed = parseReps(it.reps).timed, isTimed = parseReps(ne?.reps).timed;
    if (wasTimed !== isTimed) it.reps = ne.reps;
    it.exId = newExId;
    logChange(`Substituição em ${d.name}`, exName(old), exName(newExId));
  });
}
export function restoreOriginal(dayId, itemUid) {
  updateProgram((p) => {
    const { d, it } = findItem(p, dayId, itemUid); if (!it) return;
    logChange(`Exercício original restaurado em ${d.name}`, exName(it.exId), exName(it.origExId));
    it.exId = it.origExId;
  });
}
export function addExercise(dayId, exId) {
  const ex = getEx(exId);
  updateProgram((p) => {
    const d = p.days.find((x) => x.id === dayId);
    d.exercises.push({ uid: uid(), exId, origExId: exId, sets: ex.sets || 3, reps: ex.reps || '10–12', rest: ex.rest || 60, note: '' });
    logChange(`Exercício adicionado em ${d.name}`, '', ex.name);
  });
}
export function removeExercise(dayId, itemUid) {
  updateProgram((p) => {
    const d = p.days.find((x) => x.id === dayId);
    const it = d.exercises.find((x) => x.uid === itemUid);
    d.exercises = d.exercises.filter((x) => x.uid !== itemUid);
    logChange(`Exercício removido de ${d.name}`, exName(it?.exId), '');
  });
}
export function moveExercise(dayId, itemUid, dir) {
  updateProgram((p) => {
    const d = p.days.find((x) => x.id === dayId);
    const i = d.exercises.findIndex((x) => x.uid === itemUid), j = i + dir;
    if (i < 0 || j < 0 || j >= d.exercises.length) return;
    [d.exercises[i], d.exercises[j]] = [d.exercises[j], d.exercises[i]];
    logChange(`Ordem alterada em ${d.name}`, exName(d.exercises[j].exId), `posição ${j + 1}`);
  });
}
export function editPrescription(dayId, itemUid, { sets, reps, rest, note }) {
  updateProgram((p) => {
    const { d, it } = findItem(p, dayId, itemUid); if (!it) return;
    const name = exName(it.exId);
    if (sets !== undefined && Number(sets) !== Number(it.sets)) { logChange(`Séries de ${name} (${d.name})`, it.sets, sets); it.sets = Number(sets); }
    if (reps !== undefined && reps !== it.reps) { logChange(`Repetições de ${name} (${d.name})`, it.reps, reps); it.reps = reps; }
    if (rest !== undefined && Number(rest) !== Number(it.rest)) { logChange(`Descanso de ${name} (${d.name})`, `${it.rest}s`, `${rest}s`); it.rest = Number(rest); }
    if (note !== undefined && note !== it.note) { it.note = note; }
  });
}
export function editDay(dayId, { name, focus }) {
  updateProgram((p) => {
    const d = p.days.find((x) => x.id === dayId);
    if (name !== undefined && name !== d.name) { logChange('Nome do treino', d.name, name); d.name = name; }
    if (focus !== undefined) d.focus = focus;
  });
}
export function addDay() {
  return updateProgram((p) => {
    const d = { id: uid(), name: `Treino ${String.fromCharCode(65 + p.days.length)}`, focus: '', exercises: [] };
    p.days.push(d);
    logChange('Novo dia de treino', '', d.name);
    return d.id;
  });
}
// Agenda com um treino novo: em branco (montar sozinha) ou a partir de um modelo
export function addDayFrom(day, weekday) {
  return updateProgram((p) => {
    const letter = String.fromCharCode(65 + p.days.length);
    const d = day || { id: uid(), name: `Treino ${letter}`, focus: '', exercises: [] };
    p.days.push(d);
    logChange('Novo dia de treino', '', d.name);
    if (weekday !== undefined) p.schedule[weekday] = d.id;
    return d.id;
  });
}
export function deleteDay(dayId) {
  updateProgram((p) => {
    const d = p.days.find((x) => x.id === dayId);
    p.days = p.days.filter((x) => x.id !== dayId);
    for (const k of Object.keys(p.schedule)) if (p.schedule[k] === dayId) p.schedule[k] = 'rest';
    logChange('Dia de treino excluído', d?.name, '');
  });
}
export function restoreDay(dayId) {
  const orig = getState().programOriginal;
  const od = orig?.days.find((x) => x.id === dayId);
  if (!od) return false;
  updateProgram((p) => {
    const i = p.days.findIndex((x) => x.id === dayId);
    logChange('Treino restaurado ao original', p.days[i].name, od.name);
    p.days[i] = clone(od);
  });
  return true;
}
export function restoreWholeProgram() {
  const orig = getState().programOriginal;
  if (!orig) return false;
  logChange('Plano inteiro restaurado ao original', getState().program?.name, orig.name);
  setSingle('program', clone(orig));
  return true;
}
export function setSchedule(weekday, value) {
  updateProgram((p) => {
    const label = (v) => (v === 'rest' ? 'Descanso' : v === 'cardio' ? 'Cardio' : p.days.find((d) => d.id === v)?.name || v);
    const WD = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    logChange(`Agenda de ${WD[weekday]}`, label(p.schedule[weekday]), label(value));
    p.schedule[weekday] = value;
  });
}

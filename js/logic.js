// Regras do app: datas, histórico de cargas, sugestão de progressão e estatísticas
import { EXERCISES, parseReps, REGION_OF_GROUP } from './data/exercises.js';
import { getState, upsert } from './store.js';
import { uid } from './data/templates.js';

// ---------------- Datas ----------------
const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => isoDate(new Date());
// Datas futuras não valem (o iPhone ignora o limite do calendário): volta para hoje
export const pastOrToday = (v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && v <= todayISO() ? v : todayISO());
export const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return isoDate(d); };
export const weekStart = (s) => { const d = parseISO(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return isoDate(d); };
const WD = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const fmtShort = (s) => { const d = parseISO(s); return `${WD[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
export const fmtDate = (s) => { const d = parseISO(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
export const fmtNum = (n, dec = 1) => (n === null || n === undefined || Number.isNaN(n) ? '—' : Number(n).toLocaleString('pt-BR', { maximumFractionDigits: dec }));
// Descanso por extenso: 30 segundos, 1 minuto, 1 min e 30 s, 2 minutos
export const fmtRest = (sec) => { sec = Number(sec) || 0; if (!sec) return '—'; if (sec < 60) return `${sec} segundos`; const m = Math.floor(sec / 60), r = sec % 60; return r ? `${m} min e ${r} s` : `${m} minuto${m > 1 ? 's' : ''}`; };
export const fmtDuration = (sec) => { const m = Math.floor(sec / 60); const s = sec % 60; return m >= 60 ? `${Math.floor(m / 60)}h${pad(m % 60)}` : `${pad(m)}:${pad(s)}`; };

// Converte texto numérico aceitando vírgula ("40,5" → 40.5); vazio vira null
export const toNum = (v) => { if (v === '' || v === null || v === undefined) return null; const n = Number(String(v).trim().replace(',', '.')); return Number.isFinite(n) ? n : null; };

// ---------------- Exercícios ----------------
export function getEx(id) {
  return EXERCISES[id] || getState().customExercises.find((e) => e.id === id) || null;
}
export const regionOf = (ex) => REGION_OF_GROUP[ex?.group] || 'Outros';

// Histórico de um exercício: [{date, sets:[{kg,reps}], top, topReps, rir, flag, sessionId}]
export function historyOf(exId) {
  const out = [];
  for (const s of getState().sessions) {
    for (const e of s.entries || []) {
      if (e.exId !== exId) continue;
      const done = (e.sets || []).filter((x) => x.done && (x.kg !== '' || x.reps !== ''));
      if (!done.length) continue;
      const kgs = done.map((x) => toNum(x.kg) || 0);
      const top = Math.max(...kgs);
      const topSet = done.find((x) => (toNum(x.kg) || 0) === top);
      // Força estimada (1RM de Epley) da melhor série: compara cargas mesmo quando as repetições mudam
      const e1rm = Math.max(...done.map((x) => { const kg = toNum(x.kg) || 0, r = Math.min(parseInt(x.reps, 10) || 0, 15); return r > 1 ? kg * (1 + r / 30) : kg; }));
      out.push({ date: s.date, sessionId: s.id, dayId: s.dayId, reps: e.reps || null, plannedSets: e.plannedSets || null, sets: done, top, topReps: Number(topSet?.reps) || 0, e1rm, rir: e.rir, flag: e.flag, note: e.note });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
// Texto de uma série: "40×10", ou só "12 reps"/"30 s" quando não há carga (peso corporal, prancha)
export function fmtSet(set, ex) {
  const kg = toNum(set.kg);
  const timed = parseReps(ex?.reps || '').timed;
  return kg ? `${fmtNum(kg)}×${set.reps}${timed ? 's' : ''}` : `${set.reps}${timed ? ' s' : ' reps'}`;
}
export const lastOf = (exId) => { const h = historyOf(exId); return h[h.length - 1] || null; };
// Última vez deste exercício para comparar com a prescrição de hoje: primeiro no mesmo treino (A, B…),
// depois com a mesma faixa de repetições, e só então qualquer registro. Assim, o mesmo exercício em dois
// dias com doses diferentes (ex.: 6–10 num dia e 10–12 no outro) não mistura as progressões.
export function lastFor(item, dayId) {
  const h = historyOf(item.exId); if (!h.length) return null;
  const sameDay = dayId ? h.filter((x) => x.dayId === dayId) : [];
  if (sameDay.length) return sameDay[sameDay.length - 1];
  const want = parseReps(item.reps);
  const sameRange = h.filter((x) => x.reps && parseReps(x.reps).max === want.max && parseReps(x.reps).min === want.min);
  return (sameRange.length ? sameRange : h)[(sameRange.length ? sameRange : h).length - 1];
}

function increment(ex, kg = 0) {
  const lower = regionOf(ex) === 'Inferiores';
  switch (ex?.equipment) {
    case 'Barra': return lower ? 5 : 2.5;
    case 'Halteres': return kg < 10 ? 1 : 2; // halteres leves: +2 kg seria um salto grande (6 → 8 kg = +33%)
    case 'Máquina': return lower ? 5 : 2.5;
    case 'Polia': return 2.5;
    default: return 0;
  }
}

// Sugestão de progressão (nunca altera a carga sozinha)
export function progression(item, dayId) {
  const ex = getEx(item.exId);
  const last = lastFor(item, dayId);
  const range = parseReps(item.reps);
  if (!last) return { kind: 'first', text: 'Primeira vez: escolha uma carga que deixe 1 a 2 repetições sobrando no fim de cada série.' };
  if (last.flag) {
    const why = { dor: 'você marcou dor', tecnica: 'você marcou execução ruim', recuperacao: 'você marcou recuperação ruim' }[last.flag] || 'houve um alerta';
    return { kind: 'keep', kg: last.top, text: `Manter ${fmtNum(last.top)} kg: na última vez ${why}.` };
  }
  if (range.timed) {
    const goal = range.max || 0;
    const allDone = last.sets.length >= item.sets && last.sets.every((s) => (parseInt(s.reps, 10) || 0) >= goal);
    return allDone ? { kind: 'up', text: `Segurou ${goal || 'o tempo'}${goal ? ' s' : ''} em todas as séries: pode aumentar 5 a 10 segundos.` } : { kind: 'keep', text: `Mantenha: chegue a ${goal ? goal + ' s' : 'todo o tempo'} em todas as ${item.sets} séries antes de aumentar.` };
  }
  const target = range.max || 0;
  const doneEnough = last.sets.length >= item.sets;
  if (!last.top) {
    const allTopBw = last.sets.every((s) => (parseInt(s.reps, 10) || 0) >= target);
    return doneEnough && allTopBw && target
      ? { kind: 'up', text: `Bateu ${target} repetições em todas as séries. Deixe mais difícil: segure um peso, use um elástico mais forte ou desça mais devagar.` }
      : { kind: 'keep', text: `Mantenha: ${!doneEnough ? `complete as ${item.sets} séries` : `chegue a ${target} repetições em todas as séries`} antes de dificultar.` };
  }
  const allTop = last.sets.every((s) => (parseInt(s.reps, 10) || 0) >= target);
  const rir = last.rir === undefined || last.rir === null || last.rir === '' ? null : Number(last.rir);
  if (rir === 0) return { kind: 'keep', kg: last.top, text: `Manter ${fmtNum(last.top)} kg: a última foi até a falha (RIR 0). Priorize técnica e recuperação.` };
  // Séries mais leves que a maior carga: primeiro igualar todas, depois subir
  const lighter = last.sets.filter((s) => (toNum(s.kg) || 0) < last.top).length;
  if (doneEnough && allTop && target && lighter) return { kind: 'keep', kg: last.top, text: `Antes de subir: faça todas as séries com ${fmtNum(last.top)} kg (${lighter} ${lighter > 1 ? 'foram mais leves' : 'foi mais leve'}).` };
  if (doneEnough && allTop && target) {
    const inc = increment(ex, last.top);
    if (!inc || !last.top) return { kind: 'up', text: `Bateu ${target} repetições em todas as séries: aumente as repetições ou a dificuldade.` };
    return { kind: 'up', kg: last.top + inc, text: `Bateu ${target} repetições em todas as séries${rir === null ? '' : ` com RIR ${rir}`}. Sugestão: ${fmtNum(last.top + inc)} kg (ou o peso disponível mais próximo).` };
  }
  const missing = !doneEnough ? `faltou completar ${item.sets} séries` : `ainda não chegou a ${target} repetições em todas as séries`;
  return { kind: 'keep', kg: last.top, text: `Manter ${fmtNum(last.top)} kg: ${missing}.` };
}

// Linhas pré-preenchidas de um exercício no treino de hoje
// Já vem com a carga de hoje (a recomendada pela progressão); a pessoa pode mudar.
export function prefillSets(item, dayId) {
  const last = lastFor(item, dayId);
  const range = parseReps(item.reps);
  const n = Number(item.sets) || 3;
  const target = range.timed ? (range.max || '') : (range.max || '');
  const rec = last ? progression(item, dayId).kg : null;
  return Array.from({ length: n }, (_, i) => {
    const ls = last?.sets?.[i] || last?.sets?.[last.sets.length - 1];
    return { kg: rec ? String(rec) : ls ? ls.kg : '', reps: target === '' ? (ls?.reps ?? '') : target, done: false };
  });
}

// Resumo de carga para a ficha e a biblioteca (sem sair da tela)
export function loadSummary(exId) {
  const h = historyOf(exId); if (!h.length) return null;
  const last = h[h.length - 1];
  const best = Math.max(...h.map((x) => x.top || 0));
  const item = (getState().program?.days || []).flatMap((d) => d.exercises.map((e) => ({ ...e, _day: d.id }))).find((e) => e.exId === exId);
  const pr = item ? progression(item, item._day) : null;
  return { last, best, next: pr?.kg || null, nextKind: pr?.kind || null, nextText: pr?.text || '' };
}

// ---------------- Registro de mudanças ----------------
export function logChange(what, from = '', to = '') {
  upsert('change', { id: uid(), at: new Date().toISOString(), what, from: String(from ?? ''), to: String(to ?? '') }, { silent: true });
}

// ---------------- Agenda ----------------
export function dayForDate(dateISO) {
  const { program } = getState();
  if (!program) return null;
  const wd = parseISO(dateISO).getDay();
  const v = program.schedule?.[wd];
  if (!v || v === 'rest') return { type: 'rest' };
  if (v === 'cardio') return { type: 'cardio' };
  const day = program.days.find((d) => d.id === v);
  return day ? { type: 'gym', day } : { type: 'rest' };
}

// ---------------- Estatísticas ----------------
export function activityByDate() {
  const map = {};
  const { sessions, cardio } = getState();
  for (const s of sessions) (map[s.date] ||= { gym: [], cardio: [] }).gym.push(s);
  for (const c of cardio) (map[c.date] ||= { gym: [], cardio: [] }).cardio.push(c);
  return map;
}

export function monthStats(year, month) {
  const map = activityByDate();
  const prefix = `${year}-${pad(month + 1)}`;
  let active = 0, gym = 0, cardio = 0, minutes = 0;
  for (const [d, v] of Object.entries(map)) {
    if (!d.startsWith(prefix)) continue;
    active++; gym += v.gym.length; cardio += v.cardio.length;
    minutes += v.cardio.reduce((t, c) => t + (Number(c.minutes) || 0), 0);
  }
  return { active, gym, cardio, minutes };
}

export function weeklyGoal() { return Number(getState().profile?.weeklyGoal) || Object.values(getState().program?.schedule || {}).filter((v) => v !== 'rest' && v !== 'cardio').length || 3; }

export function weeksSeries(n = 8) {
  const map = activityByDate();
  const start = weekStart(todayISO());
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const ws = addDays(start, -7 * i);
    let gymDays = 0, cardioOnly = 0;
    for (let k = 0; k < 7; k++) {
      const v = map[addDays(ws, k)];
      if (!v) continue;
      if (v.gym.length) gymDays++; else if (v.cardio.length) cardioOnly++;
    }
    out.push({ ws, gymDays, cardioOnly });
  }
  return out;
}

export function weekStreak() {
  const goal = weeklyGoal();
  const weeks = weeksSeries(104);
  let streak = 0;
  for (let i = weeks.length - 1; i >= 0; i--) {
    const met = weeks[i].gymDays >= goal;
    if (i === weeks.length - 1 && !met) continue; // semana atual ainda em andamento
    if (met) streak++; else break;
  }
  return streak;
}

function allExerciseIds() {
  const ids = new Set();
  for (const s of getState().sessions) for (const e of s.entries || []) ids.add(e.exId);
  return [...ids];
}

export function loadChanges() {
  const up = [], still = [];
  for (const id of allExerciseIds()) {
    const h = historyOf(id).filter((x) => x.top > 0);
    if (h.length < 2) continue;
    const first = h[0].top, last = h[h.length - 1].top;
    if (last > first) up.push({ id, first, last, pct: ((last - first) / first) * 100, since: h[0].date });
    let same = 1;
    for (let i = h.length - 2; i >= 0 && h[i].top === last; i--) same++;
    if (same >= 3) still.push({ id, kg: last, count: same });
  }
  up.sort((a, b) => b.pct - a.pct);
  still.sort((a, b) => b.count - a.count);
  return { up, still };
}

// Força por região: média da variação % da força estimada (atual vs primeira vez) e série semanal
export function strengthByRegion(weeks = 8) {
  const regions = { Inferiores: [], Superiores: [], Core: [] };
  const hist = {};
  for (const id of allExerciseIds()) {
    const ex = getEx(id); const reg = regionOf(ex);
    const h = historyOf(id).filter((x) => x.e1rm > 0);
    if (!h.length || !regions[reg]) continue;
    hist[id] = { reg, h };
    if (h.length >= 2) regions[reg].push(((h[h.length - 1].e1rm - h[0].e1rm) / h[0].e1rm) * 100);
  }
  const summary = Object.fromEntries(Object.entries(regions).map(([r, arr]) => [r, arr.length ? { pct: arr.reduce((a, b) => a + b, 0) / arr.length, n: arr.length } : null]));
  const start = weekStart(todayISO());
  const series = {};
  for (const r of Object.keys(regions)) series[r] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const end = addDays(addDays(start, -7 * i), 6);
    for (const r of Object.keys(regions)) {
      const vals = [];
      for (const { reg, h } of Object.values(hist)) {
        if (reg !== r) continue;
        const upto = h.filter((x) => x.date <= end);
        if (!upto.length) continue;
        vals.push(((upto[upto.length - 1].e1rm - h[0].e1rm) / h[0].e1rm) * 100);
      }
      series[r].push({ ws: addDays(start, -7 * i), y: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null });
    }
  }
  return { summary, series };
}

// ---------------- Composição corporal ----------------
export const FOLDS = [
  ['triceps', 'Tricipital'], ['subscapular', 'Subescapular'], ['midaxillary', 'Axilar média'], ['chest', 'Peitoral'],
  ['abdominal', 'Abdominal'], ['suprailiac', 'Supra-ilíaca'], ['thigh', 'Coxa'],
];
export function pollock7(sex, age, folds) {
  const vals = FOLDS.map(([k]) => toNum(folds?.[k]));
  // Pollock 7 tem fórmula diferente para homens e mulheres: sem sexo informado ou idade, não estima
  if (vals.some((v) => !v || Number.isNaN(v)) || !age || !['M', 'F'].includes(sex)) return null;
  const S = vals.reduce((a, b) => a + b, 0);
  const bd = sex === 'M'
    ? 1.112 - 0.00043499 * S + 0.00000055 * S * S - 0.00028826 * age
    : 1.097 - 0.00046971 * S + 0.00000056 * S * S - 0.00012828 * age;
  return Math.round((495 / bd - 450) * 100) / 100;
}
// Confere altura, peso e nascimento; aceita altura em metros ("1,56" vira 156). Devolve { erro } ou valores limpos.
export function checkBody({ height, weight, birthDate }) {
  let h = toNum(height); const w = toNum(weight);
  if (h && h < 3) h = Math.round(h * 100);
  if (height && (!h || h < 100 || h > 230)) return { error: 'Confira a altura: use centímetros, por exemplo 160.' };
  if (weight && (!w || w < 25 || w > 300)) return { error: 'Confira o peso em kg, por exemplo 60 ou 60,5.' };
  if (birthDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return { error: 'Data de nascimento inválida.' };
    if (birthDate > todayISO()) return { error: 'Data de nascimento inválida: essa data ainda não chegou.' };
    const a = ageFrom({ birthDate });
    if (a === null || a < 10) return { error: 'Data de nascimento inválida: confira o ano (idade mínima de 10 anos).' };
    if (a > 100) return { error: 'Data de nascimento inválida: confira o ano.' };
  }
  return { height: h ? String(h) : '', weight: w ? String(w) : '' };
}
// Confere uma medição: faixas plausíveis para pegar vírgula esquecida (ex.: 188 em vez de 18,8)
export function checkMeasure({ weight, bf, circ = {}, folds = {} }) {
  if (weight && (weight < 25 || weight > 300)) return 'Confira o peso em kg, por exemplo 60 ou 60,5.';
  if (bf && (bf < 3 || bf > 60)) return 'Confira o % de gordura (entre 3 e 60).';
  if (Object.values(circ).some((v) => v < 10 || v > 250)) return 'Confira as circunferências: use centímetros, por exemplo 73,5.';
  if (Object.values(folds).some((v) => v < 1 || v > 80)) return 'Confira as dobras: use milímetros, por exemplo 18,8.';
  return '';
}
export function ageFrom(profile) {
  if (profile?.birthDate) { const b = parseISO(profile.birthDate); const n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; }
  return Number(profile?.age) || null;
}

// ---------------- Relatório de evolução ----------------
// Usa só os registros. Uma sessão ruim não é estagnação: classificação exige 3+ sessões do exercício no período.
const GROUP_OF = (id) => getEx(id)?.group || 'Outros';
function slope(ys) { const n = ys.length; if (n < 2) return 0; const xm = (n - 1) / 2, ym = ys.reduce((a, b) => a + b, 0) / n; let num = 0, den = 0; ys.forEach((y, x) => { num += (x - xm) * (y - ym); den += (x - xm) ** 2; }); return den ? num / den : 0; }
export function trainingReport(weeks = 8, today = todayISO()) {
  const st = getState();
  const from = addDays(weekStart(today), -7 * (weeks - 1));
  const sessions = st.sessions.filter((s) => s.date >= from && s.date <= today);
  const goal = weeklyGoal();
  // Frequência por semana
  const perWeek = []; for (let i = weeks - 1; i >= 0; i--) { const ws = addDays(weekStart(today), -7 * i); perWeek.push({ ws, n: new Set(sessions.filter((s) => s.date >= ws && s.date <= addDays(ws, 6)).map((s) => s.date)).size }); }
  const done = perWeek.slice(0, -1); // semana atual ainda em andamento
  const avg = done.length ? done.reduce((t, w) => t + w.n, 0) / done.length : 0;
  const metWeeks = done.filter((w) => w.n >= goal).length;
  const half = Math.floor(done.length / 2);
  const freqTrend = half ? (done.slice(half).reduce((t, w) => t + w.n, 0) / (done.length - half)) - (done.slice(0, half).reduce((t, w) => t + w.n, 0) / half) : 0;
  const missingRecent = done.slice(-2).every((w) => w.n === 0) && goal > 0 && st.sessions.length > 0;
  // Volume (séries feitas) por grupo
  const vol = {}; let sets = 0, tonnage = 0;
  for (const s of sessions) for (const e of s.entries || []) { const d = (e.sets || []).filter((x) => x.done); if (!d.length) continue; const g = GROUP_OF(e.exId); vol[g] = (vol[g] || 0) + d.length; sets += d.length; tonnage += d.reduce((t, x) => t + (toNum(x.kg) || 0) * (parseInt(x.reps, 10) || 0), 0); }
  const volume = Object.entries(vol).sort((a, b) => b[1] - a[1]).map(([g, n]) => ({ group: g, sets: n, perWeek: n / weeks, pct: sets ? (n / sets) * 100 : 0 }));
  // Exercícios: tendência por exercício (força estimada, ou repetições/tempo quando não há carga)
  const ex = [];
  const ids = [...new Set(sessions.flatMap((s) => (s.entries || []).map((e) => e.exId)))];
  for (const id of ids) {
    const h = historyOf(id).filter((x) => x.date >= from && x.date <= today);
    if (h.length < 3) { if (h.length) ex.push({ id, status: 'poucos', n: h.length }); continue; }
    const noKg = h.every((x) => !x.top);
    const val = h.map((x) => (noKg ? Math.max(...x.sets.map((s) => parseInt(s.reps, 10) || 0)) : x.e1rm));
    const first = val[0], last = val[val.length - 1];
    const pct = first ? ((last - first) / first) * 100 : 0;
    // dificuldade: em 3 das últimas 4 sessões, faltou série ou repetições abaixo da faixa prescrita
    const miss = h.slice(-4).filter((x) => { const r = parseReps(x.reps || getEx(id)?.reps || ''); const lowReps = r.min && x.sets.some((s) => (parseInt(s.reps, 10) || 0) < r.min); return lowReps || (x.plannedSets && x.sets.length < x.plannedSets) || x.flag; }).length;
    const sl = slope(val);
    let status = 'mantendo';
    if (miss >= 3) status = 'dificuldade';
    else if (pct >= 2.5 && sl > 0) status = 'progredindo';
    else if (pct <= -5) status = 'caindo';
    ex.push({ id, status, n: h.length, pct, first, last, unit: noKg ? 'reps' : 'kg', miss, flag: h.slice(-4).filter((x) => x.flag).map((x) => x.flag) });
  }
  // Recordes no período (maior força estimada já registrada)
  const records = ids.filter((id) => { const all = historyOf(id).filter((x) => x.e1rm > 0); if (all.length < 2) return false; const best = Math.max(...all.map((x) => x.e1rm)); return all.some((x) => x.date >= from && x.e1rm === best) && all[0].e1rm < best; }).length;
  // Alterações no treino (substituições, séries, exercícios)
  const changes = st.changes.filter((c) => (c.at || '').slice(0, 10) >= from);
  const subs = changes.filter((c) => /Substitui/.test(c.what));
  // Corpo: primeira e última medição do período (com ressalvas)
  const ms = st.measures.filter((m) => m.date >= from && m.date <= today);
  const body = ms.length >= 2 ? { from: ms[0], to: ms[ms.length - 1] } : null;
  // Recomendações (só com dados suficientes e sempre com o motivo)
  const recs = [];
  const enough = sessions.length >= 4;
  const hard = ex.filter((x) => x.status === 'dificuldade');
  const flat = ex.filter((x) => x.status === 'mantendo' && x.n >= 4);
  const falling = ex.filter((x) => x.status === 'caindo');
  if (missingRecent) recs.push({ t: 'Você não registrou treinos nas últimas duas semanas.', why: 'Se a rotina mudou, vale ajustar os dias ou o tempo por treino no Perfil para o plano caber na sua semana.' });
  else if (enough && done.length >= 4 && avg < goal * 0.6) recs.push({ t: `Frequência abaixo da meta: média de ${fmtNum(avg)} treino(s) por semana para uma meta de ${goal}.`, why: 'Um plano com menos dias, mas que você consiga cumprir, costuma render mais do que um plano maior feito pela metade.' });
  if (hard.length) recs.push({ t: `Dificuldade recorrente em ${hard.length} exercício(s): ${hard.slice(0, 3).map((x) => getEx(x.id)?.name).join(', ')}.`, why: 'Em 3 das últimas 4 sessões faltaram séries ou repetições, ou você marcou dor, execução ruim ou recuperação ruim. Considere reduzir um pouco a carga, revisar a técnica ou trocar por uma variação.' });
  if (falling.length) recs.push({ t: `Desempenho caiu em ${falling.slice(0, 3).map((x) => getEx(x.id)?.name).join(', ')}.`, why: 'Queda de 5% ou mais na força estimada ao longo de várias sessões pode indicar cansaço acumulado, sono ou alimentação abaixo do necessário. Uma semana mais leve pode ajudar.' });
  if (flat.length >= 3) recs.push({ t: `${flat.length} exercícios estão estáveis há 4 ou mais sessões.`, why: 'Manter é normal por algumas semanas. Se continuar, vale revisar a progressão (subir repetições antes da carga) ou fazer uma reavaliação do plano.' });
  return { weeks, from, sessions: sessions.length, enough, perWeek, avg, goal, metWeeks, weeksDone: done.length, freqTrend, missingRecent, volume, sets, tonnage, ex, records, changes, subs, body, recs };
}
// Texto do relatório: só afirma o que os registros mostram
export function reportSummary(r) {
  if (!r.sessions) return 'Ainda não há treinos registrados neste período.';
  if (!r.enough) return `Há ${r.sessions} treino(s) registrado(s) nas últimas ${r.weeks} semanas. Com pelo menos 4 treinos o relatório consegue mostrar tendências com mais segurança.`;
  const prog = r.ex.filter((x) => x.status === 'progredindo'), hard = r.ex.filter((x) => x.status === 'dificuldade'), keep = r.ex.filter((x) => x.status === 'mantendo');
  const lower = prog.filter((x) => ['Glúteos', 'Quadríceps', 'Posteriores', 'Adutores', 'Panturrilhas'].includes(getEx(x.id)?.group)).length;
  const parts = [`Nas últimas ${r.weeks} semanas você registrou ${r.sessions} treinos (média de ${fmtNum(r.avg)} por semana; meta de ${r.goal}).`];
  if (prog.length) parts.push(`O desempenho aumentou em ${prog.length} exercício(s)${lower ? `, ${lower} deles de membros inferiores` : ''}.`);
  if (r.freqTrend > 0.4) parts.push('Sua frequência melhorou na segunda metade do período.');
  else if (r.freqTrend < -0.4) parts.push('Sua frequência caiu na segunda metade do período.');
  if (keep.length) parts.push(`${keep.length} exercício(s) estão estáveis.`);
  if (hard.length) parts.push(`${hard.length} exercício(s) mostram dificuldade recorrente; vale revisar a progressão e a recuperação.`);
  parts.push('Aumento de carga indica ganho de força e desempenho; sozinho, não comprova ganho de massa muscular.');
  return parts.join(' ');
}

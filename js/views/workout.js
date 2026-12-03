// Treino do dia: registro série por série, cronômetros, edição e modo foco
import { esc, icon, openSheet, toast, confirmSheet, framesHTML, chipGroup, bindChips, medicalBannerHTML } from '../ui.js';
import { stretchFor } from '../data/stretch.js';
import { drawFigure } from '../figures.js';
import { getState, saveDraft, upsert, remove } from '../store.js';
import { getEx, historyOf, todayISO, dayForDate, prefillSets, progression, lastOf, lastFor, fmtShort, fmtNum, fmtDuration, fmtDate, toNum, fmtSet, pastOrToday, fmtRest } from '../logic.js';
import { startRest, stopRest } from '../timer.js';
import { openExerciseSheet } from './exercise.js';
import { openLibraryPicker } from './library.js';
import * as P from '../program.js';
import { uid, medicalAlerts, triageFull, estimateMinutes } from '../data/templates.js';
import { parseReps } from '../data/exercises.js';

// Carga subiu entre os dois últimos treinos deste exercício?
function loadTrend(exId) {
  const h = historyOf(exId).filter((x) => x.top);
  if (h.length < 2) return null;
  const a = h[h.length - 2].top, b = h[h.length - 1].top;
  return b > a ? { from: a, to: b } : null;
}

const FLAGS = [['dor', 'Senti dor'], ['tecnica', 'Execução ruim'], ['recuperacao', 'Recuperação ruim']];
let sessionTick = null;

export function renderWorkout(root, { params = {}, go }) {
  const st = getState();
  if (!st.program?.days?.length) {
    root.innerHTML = `<div class="page"><div class="empty"><h2>Nenhum treino montado</h2><p class="muted">Crie um dia de treino para começar.</p><button class="btn primary" data-addday>${icon('plus', 18)} Criar treino</button></div></div>`;
    root.querySelector('[data-addday]').addEventListener('click', () => { P.addDay(); go('treino'); });
    return;
  }

  // Qual dia mostrar
  const draftActive = st.draft?.entries?.some((e) => e.sets?.some((x) => x.done) || e.clock?.acc || e.clock?.since);
  const todayPlan = dayForDate(todayISO());
  let dayId = params.dia || (draftActive ? st.draft.dayId : null) || (todayPlan?.type === 'gym' ? todayPlan.day.id : null) || st.draft?.dayId || st.program.days[0].id;
  if (!st.program.days.some((d) => d.id === dayId)) dayId = st.program.days[0].id;
  const day = () => getState().program.days.find((d) => d.id === dayId);

  // Rascunho: cria ou reconcilia com o plano atual
  function ensureDraft() {
    let d = getState().draft;
    if (!d || d.dayId !== dayId) d = { dayId, date: todayISO(), startedAt: null, notes: '', entries: [] };
    const progressed = d.entries.some((e) => e.sets?.some((x) => x.done));
    if (!progressed && d.date !== todayISO()) { d.date = todayISO(); d.startedAt = null; }
    const items = day().exercises;
    d.entries = items.map((it) => {
      const old = d.entries.find((e) => e.uid === it.uid);
      if (old && old.exId === it.exId) {
        // ajusta número de séries só se a pessoa não mudou a quantidade neste treino
        if (!old.userSets) while (old.sets.length < it.sets) old.sets.push({ ...prefillSets(it, dayId)[old.sets.length] });
        return old;
      }
      return { uid: it.uid, exId: it.exId, sets: prefillSets(it, dayId), rir: null, flag: '', note: '' };
    });
    saveDraft(d);
    return d;
  }
  let draft = ensureDraft();
  const entryOf = (u) => draft.entries.find((e) => e.uid === u);
  const itemOf = (u) => day().exercises.find((x) => x.uid === u);
  const persist = () => saveDraft(draft);
  const hasProgress = () => draft.entries.some((e) => e.sets.some((s) => s.done));

  // ---------------- Cronômetro por exercício ----------------
  const clockSec = (e) => { const c = e?.clock; if (!c) return 0; return Math.floor((c.acc || 0) + (c.since ? (Date.now() - c.since) / 1000 : 0)); };
  function clockHTML(entry) {
    const c = entry.clock || {};
    const t = fmtDuration(clockSec(entry));
    const state = c.done ? 'done' : c.since ? 'run' : c.acc ? 'pause' : 'idle';
    const btns = {
      idle: `<button class="btn small primary" data-clk="start">${icon('play', 16)} Iniciar</button>`,
      run: `<button class="btn small ghost" data-clk="pause">${icon('pause', 16)} Pausar</button><button class="btn small primary" data-clk="stop">${icon('check', 16)} Encerrar</button>`,
      pause: `<button class="btn small primary" data-clk="start">${icon('play', 16)} Continuar</button><button class="btn small ghost" data-clk="stop">${icon('check', 16)} Encerrar</button>`,
      done: `<button class="link-btn small" data-clk="reopen">Continuar contando</button><button class="link-btn small" data-clk="reset">Zerar</button>`,
    }[state];
    return `<div class="ex-clock ${state}"><span class="ex-clock-t">${icon('timer', 18)} <b data-exclock="${entry.uid}">${t}</b><small>${{ idle: 'tempo do exercício', run: 'contando…', pause: 'pausado', done: 'concluído' }[state]}</small></span><span class="row gap">${btns}</span></div>`;
  }
  function clockAction(entry, act) {
    const c = entry.clock || (entry.clock = { acc: 0, since: null, done: false });
    if (act === 'start') { c.since = Date.now(); c.done = false; if (!draft.startedAt) draft.startedAt = Date.now(); }
    if (act === 'pause' && c.since) { c.acc += (Date.now() - c.since) / 1000; c.since = null; }
    if (act === 'stop') { if (c.since) { c.acc += (Date.now() - c.since) / 1000; c.since = null; } c.done = true; toast(`${getEx(entry.exId)?.name}: ${fmtDuration(Math.floor(c.acc))}`); }
    if (act === 'reopen') { c.done = false; c.since = Date.now(); }
    if (act === 'reset') { entry.clock = { acc: 0, since: null, done: false }; }
    persist();
  }

  // ---------------- Render ----------------
  function counts() {
    const total = draft.entries.reduce((t, e) => t + e.sets.length, 0);
    const done = draft.entries.reduce((t, e) => t + e.sets.filter((s) => s.done).length, 0);
    return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  function headerHTML() {
    const c = counts();
    const prog = getState().program;
    return `<div class="wk-days" role="tablist">${prog.days.map((d, i) => `<button role="tab" class="wk-day ${d.id === dayId ? 'on' : ''}" data-day="${d.id}" aria-selected="${d.id === dayId}"><span>${String.fromCharCode(65 + i)}</span><small>${esc(d.name)}</small></button>`).join('')}</div>
      <div class="wk-bar">
        <button class="wk-date" data-date>${icon('calendar', 16)} ${draft.date === todayISO() ? 'Hoje' : fmtShort(draft.date)}</button>
        <span class="wk-clock" id="wk-clock" title="Tempo total do treino">${icon('clock', 16)} <span class="wk-clock-l">Treino</span> <b>${draft.startedAt ? fmtDuration(Math.floor((Date.now() - draft.startedAt) / 1000)) : '00:00'}</b></span>
        <span class="grow"></span>
        <button class="icon-btn" data-focus aria-label="Modo foco">${icon('focus')}</button>
        <button class="icon-btn" data-daymenu aria-label="Opções do treino">${icon('more')}</button>
      </div>
      <div class="wk-progress"><div class="bar"><i style="width:${c.pct}%"></i></div><span class="small"><b>${c.done}/${c.total}</b> séries · ${c.pct}%</span></div>`;
  }

  function lastLine(item) {
    const last = lastFor(item, dayId);
    const pr = progression(item, dayId);
    const trend = loadTrend(item.exId);
    const timed = parseReps(item.reps).timed;
    const lastTxt = last ? (last.top ? `${fmtNum(last.top)} kg × ${esc(last.topReps)}` : `${esc(last.sets.map((x) => x.reps).join(' / '))} ${timed ? 's' : 'reps'}`) : '';
    const today = pr.kg ? `<div class="ex-today ${pr.kind}">${pr.kind === 'up' ? icon('up', 16) : icon('target', 16)}<span>Carga de hoje: <b>${fmtNum(pr.kg)} kg</b>${pr.kind === 'up' && last?.top ? ` <em>(+${fmtNum(pr.kg - last.top)} kg)</em>` : ''}</span></div>` : '';
    return `<div class="ex-last">${last ? `<span class="pill dark">Última: ${lastTxt} · ${fmtShort(last.date)}</span>` : '<span class="pill">Primeira vez</span>'}${trend ? `<span class="pill up">${icon('up', 13)} Subiu de ${fmtNum(trend.from)} para ${fmtNum(trend.to)} kg</span>` : ''}</div>
      ${today}
      <div class="ex-sug ${pr.kind}">${pr.kind === 'up' ? icon('up', 15) : icon('info', 15)}<span>${esc(pr.text)}</span>${pr.kg && pendingDiffer(item.uid, pr.kg) ? `<button class="link-btn" data-usekg="${item.uid}" data-kg="${pr.kg}">Usar ${fmtNum(pr.kg)} kg</button>` : ''}</div>`;
  }
  // As séries ainda não feitas estão com outra carga?
  function pendingDiffer(u, kg) { const en = entryOf(u); return !!en && en.sets.some((s) => !s.done && toNum(s.kg) !== Number(kg)); }

  function setsHTML(item, entry, big = false) {
    const timed = parseReps(item.reps).timed;
    return `<div class="sets ${big ? 'big' : ''}"><div class="sets-head"><span>Série</span><span>Carga (kg)</span><span>${timed ? 'Segundos' : 'Reps'}</span><span></span></div>
      ${entry.sets.map((s, i) => `<div class="set-row ${s.done ? 'done' : ''}" data-set="${i}">
        <span class="set-n">${i + 1}</span>
        <input class="set-in" inputmode="decimal" type="text" data-f="kg" value="${esc(s.kg)}" aria-label="Carga da série ${i + 1}" placeholder="kg">
        <input class="set-in" inputmode="numeric" type="text" data-f="reps" value="${esc(s.reps)}" aria-label="Repetições da série ${i + 1}" placeholder="reps">
        <button class="set-check" data-check="${i}" aria-label="Série ${i + 1} feita" aria-pressed="${s.done}">${icon('check', 20)}</button></div>`).join('')}
      <div class="row gap"><button class="link-btn small" data-addset>${icon('plus', 14)} Série</button>${entry.sets.length > 1 ? `<button class="link-btn small" data-delset>− Série</button>` : ''}</div></div>`;
  }

  function effortHTML(entry) {
    return `<div class="effort"><div class="effort-row"><button class="rir-help" data-rirhelp aria-label="O que é esforço (RIR)?"><b>Quantas reps sobraram?</b><small>Na última série · Esforço (RIR) ${icon('info', 14)}</small></button>
      <div class="mini-chips">${['0', '1', '2', '3'].map((v) => `<button class="mchip ${String(entry.rir) === v ? 'on' : ''}" data-rir="${v}">${v === '3' ? '3+' : v}</button>`).join('')}</div></div>
      <div class="mini-chips wrap">${FLAGS.map(([k, l]) => `<button class="mchip flag ${entry.flag === k ? 'on' : ''}" data-flag="${k}">${l}</button>`).join('')}</div>
      <input class="note-in" data-note placeholder="Observação (opcional)" value="${esc(entry.note)}"></div>`;
  }

  function cardHTML(item, idx) {
    const ex = getEx(item.exId); const entry = entryOf(item.uid);
    if (!ex || !entry) return '';
    const allDone = entry.sets.length && entry.sets.every((s) => s.done);
    return `<article class="ex-card ${allDone ? 'complete' : ''}" data-uid="${item.uid}" id="c-${item.uid}">
      <header class="ex-head"><span class="ex-idx">${idx + 1}</span>
        <button class="ex-title" data-sheet><b>${esc(ex.name)}</b><small>${esc(ex.group)} · ${esc(ex.equipment)}${item.exId !== item.origExId ? ' · <span class="swapped">trocado</span>' : ''}</small></button>
        <button class="icon-btn" data-menu aria-label="Opções do exercício">${icon('more')}</button></header>
      <div class="ex-rx small muted">Meta: ${item.sets} × ${esc(item.reps)}${item.note ? ` · <b>${esc(item.note)}</b>` : ''}</div>
      <div class="rest-ideal">${icon('clock', 14)} Descanso ideal entre séries: <b>${fmtRest(item.rest)}</b></div>
      ${lastLine(item)}
      ${clockHTML(entry)}
      ${setsHTML(item, entry)}
      ${effortHTML(entry)}
    </article>`;
  }

  function draw() {
    const d = day();
    root.innerHTML = `<div class="page wk">
      <div class="wk-sticky">${headerHTML()}</div>
      ${hasProgress() && draft.date !== todayISO() ? `<div class="notice">${icon('info', 16)} Este treino de <b>${fmtShort(draft.date)}</b> ainda não foi salvo. Toque em <b>Salvar treino</b> no fim da página para guardar no histórico.</div>` : ''}
      ${medicalBannerHTML(triageFull(getState().profile || {}), { compact: true })}
      <div class="wk-title"><h1 class="h1">${esc(d.name)}</h1>${d.focus ? `<p class="muted small">${esc(d.focus)}</p>` : ''}</div>
      ${warmHTML(d)}
      <div id="wk-cards">${d.exercises.length ? d.exercises.map(cardHTML).join('') : `<div class="empty"><p class="muted">Este treino ainda não tem exercícios.</p></div>`}</div>
      <button class="btn ghost block" data-addex>${icon('plus', 18)} Adicionar exercício</button>
      <label class="field"><span>Anotações do treino</span><textarea id="wk-notes" rows="2" placeholder="Como foi o treino hoje?">${esc(draft.notes || '')}</textarea></label>
      <button class="btn primary block big" data-save>${icon('check', 20)} Salvar treino</button>
      <button class="link-btn center-block" data-history>${icon('history', 16)} Histórico de treinos</button>
    </div>`;
    startClock();
  }

  // 1 · Alongamento (tempo escolhido no cadastro) — separado da musculação
  function warmHTML(d) {
    if (!d.exercises.length) return '';
    const prof = getState().profile || {};
    const w = stretchFor(d, prof);
    const done = new Set(draft.warm || []);
    const allDone = done.size >= w.items.length;
    const musc = estimateMinutes(d.exercises);
    return `<p class="session-split" aria-label="Tempo da sessão">${icon('clock', 14)} Hoje: <b>alongamento ~${w.estimate} min</b> + <b>musculação ~${musc} min</b> · total ~${w.estimate + musc} min</p>
      <details class="card warm" ${hasProgress() || allDone ? '' : 'open'}><summary><div><h3 class="h3"><span class="step-n">1</span> Alongamento</h3><span class="warm-sub">Antes da musculação · ${w.estimate} min (você escolheu ${w.minutes}) · ${done.size}/${w.items.length} feitos</span></div>${icon('chevronR', 18, 'muted')}</summary>
      ${w.items.length ? '' : '<p class="small">Hoje não há alongamento indicado para você antes deste treino (veja o motivo abaixo). Faça a primeira série de cada exercício bem leve.</p>'}
      <ol>${w.items.map((it, i) => `<li class="${done.has(i) ? 'done' : ''}"><button class="wchk" data-warm="${i}" aria-label="Marcar ${esc(it.name)} como feito" aria-pressed="${done.has(i)}">${icon('check', 16)}</button>
        <div class="wtxt">${it.img || it.fig ? `<button class="wpic" data-zoomst="${i}" aria-label="Ampliar imagem: ${esc(it.name)}">${it.img ? `<img src="${it.img}" alt="${esc(it.name)}" loading="lazy" onerror="this.parentElement.remove()">` : drawFigure(it.fig)}<span class="zoom-ic" aria-hidden="true">${icon('search', 14)}</span></button>` : ''}
        <span class="wname">${esc(it.name)}</span> <span class="wdose">· ${esc(it.dose)}</span><small class="wmus">${esc(it.muscle)}</small><small class="whow">${esc(it.how)}</small></div></li>`).join('')}</ol>
      ${w.notes.map((n) => `<p class="wnotes">${icon('info', 13)} ${esc(n)}</p>`).join('')}</details>
      <div class="musc-head"><h3 class="h3"><span class="step-n">2</span> Musculação · ~${musc} min</h3><p class="small muted">Comece o primeiro exercício com 1 série leve (cerca de metade da carga) para ensaiar o movimento.</p></div>`;
  }

  function refreshCard(u) {
    const it = itemOf(u); if (!it) return;
    const idx = day().exercises.indexOf(it);
    const el = root.querySelector(`#c-${u}`);
    if (el) el.outerHTML = cardHTML(it, idx);
    refreshHeader();
  }
  function refreshHeader() {
    const h = root.querySelector('.wk-sticky'); if (h) h.innerHTML = headerHTML();
  }
  function startClock() {
    clearInterval(sessionTick);
    sessionTick = setInterval(() => {
      const el = document.getElementById('wk-clock');
      if (!el) { clearInterval(sessionTick); return; }
      if (draft.startedAt) el.querySelector('b').textContent = fmtDuration(Math.floor((Date.now() - draft.startedAt) / 1000));
      document.querySelectorAll('[data-exclock]').forEach((b) => { const en = entryOf(b.dataset.exclock); if (en?.clock?.since) b.textContent = fmtDuration(clockSec(en)); });
    }, 1000);
  }

  // ---------------- Ações de série (compartilhadas com o modo foco) ----------------
  function toggleSet(u, i) {
    const e = entryOf(u); const it = itemOf(u); const s = e.sets[i];
    s.done = !s.done;
    if (s.done) {
      if (!draft.startedAt) draft.startedAt = Date.now();
      if (getState().settings?.autoRest !== false) startRest(it.rest, `${getEx(it.exId)?.name} · série ${i + 1} de ${e.sets.length}`);
      if (navigator.vibrate && getState().settings?.vibrate !== false) navigator.vibrate(30);
    }
    persist();
  }

  function handleEntryEvent(e, rerender) {
    const card = e.target.closest('[data-uid]'); if (!card) return false;
    const u = card.dataset.uid; const entry = entryOf(u);
    const chk = e.target.closest('[data-check]');
    if (chk) { toggleSet(u, Number(chk.dataset.check)); rerender(u); return true; }
    const rir = e.target.closest('[data-rir]');
    if (rir) { entry.rir = String(entry.rir) === rir.dataset.rir ? null : rir.dataset.rir; persist(); rerender(u); return true; }
    const fl = e.target.closest('[data-flag]');
    if (fl) { entry.flag = entry.flag === fl.dataset.flag ? '' : fl.dataset.flag; persist(); rerender(u); return true; }
    if (e.target.closest('[data-addset]')) { const last = entry.sets[entry.sets.length - 1] || { kg: '', reps: '' }; entry.sets.push({ kg: last.kg, reps: last.reps, done: false }); entry.userSets = true; persist(); rerender(u); return true; }
    if (e.target.closest('[data-delset]')) { entry.sets.pop(); entry.userSets = true; persist(); rerender(u); return true; }
    if (e.target.closest('[data-rirhelp]')) { rirHelp(); return true; }
    const ck = e.target.closest('[data-clk]');
    if (ck) { clockAction(entry, ck.dataset.clk); rerender(u); return true; }
    const uk = e.target.closest('[data-usekg]');
    if (uk) { entry.sets.forEach((s) => { if (!s.done) s.kg = uk.dataset.kg; }); persist(); rerender(u); toast(`Carga ajustada para ${fmtNum(uk.dataset.kg)} kg nas séries pendentes.`); return true; }
    return false;
  }
  function handleInput(e) {
    const card = e.target.closest('[data-uid]'); if (!card) return;
    const entry = entryOf(card.dataset.uid);
    const row = e.target.closest('[data-set]');
    if (row && e.target.dataset.f) { entry.sets[Number(row.dataset.set)][e.target.dataset.f] = e.target.value; persist(); }
    if (e.target.matches('[data-note]')) { entry.note = e.target.value; persist(); }
  }

  function rirHelp() {
    openSheet(`<div class="stack"><p>RIR quer dizer <b>repetições na reserva</b>: quantas repetições você <b>ainda conseguiria fazer</b> com boa postura quando parou a série.</p>
      <div class="rir-table">
        <div><b>0</b><span>Não dava para fazer mais nenhuma. Foi até a falha.</span></div>
        <div><b>1</b><span>Dava para fazer só mais 1. Bem pesado.</span></div>
        <div><b>2</b><span>Dava para fazer mais 2. Pesado, mas com controle. É a faixa ideal na maioria das séries.</span></div>
        <div><b>3+</b><span>Sobraram 3 ou mais. Ficou leve, dá para subir a carga ou as repetições.</span></div>
      </div>
      <div class="tip">${icon('info', 16)} <span><b>Exemplo:</b> a meta era 12 repetições. Você fez 12 e sentiu que conseguiria fazer mais 2 → marque <b>2</b>.</span></div>
      <div class="tip">${icon('check', 16)} <span><b>Quando marcar:</b> uma vez por exercício, ao terminar a <b>última série</b> (é a mais cansativa e a que mostra se a carga está certa). Não precisa marcar em cada série.</span></div>
      <p class="small muted">É opcional, mas ajuda o app: ele só sugere aumentar a carga quando você completa as repetições sem ir até a falha (RIR 0).</p></div>`, { title: 'O que é esforço (RIR)?' });
  }

  // ---------------- Menus ----------------
  function exerciseMenu(u) {
    const it = itemOf(u); const ex = getEx(it.exId);
    const idx = day().exercises.indexOf(it);
    const s = openSheet(`<div class="menu">
      <button data-a="sheet">${icon('info')} Ver ficha e execução</button>
      <button data-a="swap">${icon('swap')} Substituir exercício</button>
      <button data-a="rx">${icon('edit')} Editar séries, repetições e descanso</button>
      ${idx > 0 ? `<button data-a="up">${icon('up')} Mover para cima</button>` : ''}
      ${idx < day().exercises.length - 1 ? `<button data-a="down">${icon('down')} Mover para baixo</button>` : ''}
      ${it.exId !== it.origExId ? `<button data-a="restore">${icon('refresh')} Voltar para ${esc(getEx(it.origExId)?.name)}</button>` : ''}
      <button data-a="del" class="danger">${icon('trash')} Remover do treino</button></div>`, { title: ex.name });
    s.el.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      s.close();
      if (a === 'sheet') openExerciseSheet(it.exId, { onSwap: (id) => doSwap(u, id), addToDay: false });
      if (a === 'swap') openExerciseSheet(it.exId, { onSwap: (id) => doSwap(u, id), swapFrom: it.exId, addToDay: false });
      if (a === 'rx') editRx(u);
      if (a === 'up' || a === 'down') { P.moveExercise(dayId, u, a === 'up' ? -1 : 1); reload(); }
      if (a === 'restore') { P.restoreOriginal(dayId, u); reload(); toast('Exercício original restaurado.'); }
      if (a === 'del') { if (await confirmSheet(`Remover ${ex.name} deste treino?`, { ok: 'Remover', danger: true })) { P.removeExercise(dayId, u); reload(); } }
    });
  }
  function doSwap(u, newId) { P.swapExercise(dayId, u, newId); reload(); }

  function editRx(u) {
    const it = itemOf(u);
    const s = openSheet(`<div class="stack">
      <div class="stepper-field"><span>Séries</span><div class="stepper"><button data-st="-1">−</button><b id="rx-sets">${it.sets}</b><button data-st="1">+</button></div></div>
      <label class="field"><span>Repetições (faixa)</span><input id="rx-reps" value="${esc(it.reps)}" placeholder="8–12"></label>
      <div class="field"><span>Descanso</span>${chipGroup('rest', [30, 45, 60, 75, 90, 120, 150, 180, 240].map((v) => [String(v), v < 60 ? `${v}s` : `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`]), String(it.rest))}</div>
      <label class="field"><span>Observação no treino</span><input id="rx-note" value="${esc(it.note || '')}" placeholder="Ex.: bi-set com o próximo"></label>
      <button class="btn primary block" data-ok>Salvar</button></div>`, { title: getEx(it.exId).name });
    bindChips(s.el);
    let sets = it.sets;
    s.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-st]');
      if (b) { sets = Math.max(1, Math.min(10, sets + Number(b.dataset.st))); s.el.querySelector('#rx-sets').textContent = sets; }
      if (e.target.closest('[data-ok]')) {
        const repsTxt = s.el.querySelector('#rx-reps').value.trim();
        if (repsTxt && !/\d/.test(repsTxt)) { toast('Use números nas repetições, ex.: 8–12, 15 ou 30s.'); return; }
        const rest = s.el.querySelector('[data-chips="rest"] .chip.on')?.dataset.value || it.rest;
        P.editPrescription(dayId, u, { sets, reps: s.el.querySelector('#rx-reps').value.trim() || it.reps, rest: Number(rest), note: s.el.querySelector('#rx-note').value.trim() });
        const en = entryOf(u);
        if (en) { while (en.sets.length < sets) en.sets.push({ ...(en.sets[en.sets.length - 1] || { kg: '', reps: '' }), done: false }); while (en.sets.length > sets && !en.sets[en.sets.length - 1].done) en.sets.pop(); persist(); }
        s.close(); reload(); toast('Prescrição atualizada.');
      }
    });
  }

  function dayMenu() {
    const d = day();
    const s = openSheet(`<div class="stack">
      <label class="field"><span>Nome do treino</span><input id="dm-name" value="${esc(d.name)}"></label>
      <label class="field"><span>Foco / descrição</span><input id="dm-focus" value="${esc(d.focus || '')}"></label>
      <button class="btn primary" data-a="save">Salvar nome</button>
      <div class="menu">
        <button data-a="add">${icon('plus')} Adicionar exercício</button>
        <button data-a="newday">${icon('plus')} Criar novo dia de treino</button>
        <button data-a="restore">${icon('refresh')} Restaurar este treino ao original</button>
        <button data-a="clear">${icon('x')} Desmarcar todas as séries de hoje</button>
        <button data-a="delday" class="danger">${icon('trash')} Excluir este dia de treino</button>
      </div></div>`, { title: 'Opções do treino' });
    s.el.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'save') { P.editDay(dayId, { name: s.el.querySelector('#dm-name').value.trim() || d.name, focus: s.el.querySelector('#dm-focus').value.trim() }); s.close(); reload(); toast('Treino atualizado.'); }
      if (a === 'add') { s.close(); addEx(); }
      if (a === 'newday') { s.close(); const id = P.addDay(); dayId = id; reload(); toast('Novo dia criado. Adicione exercícios.'); }
      if (a === 'restore') { s.close(); if (await confirmSheet('Voltar este treino para a versão original do plano? Seu histórico de cargas não é apagado.', { ok: 'Restaurar' })) { if (P.restoreDay(dayId)) { reload(); toast('Treino restaurado.'); } else toast('Este dia não existe no plano original.'); } }
      if (a === 'clear') { s.close(); draft.entries.forEach((en) => en.sets.forEach((x) => { x.done = false; })); draft.startedAt = null; persist(); stopRest(); draw(); }
      if (a === 'delday') { s.close(); if (getState().program.days.length <= 1) return toast('O plano precisa ter pelo menos um dia.'); if (await confirmSheet(`Excluir o treino "${d.name}"?`, { ok: 'Excluir', danger: true })) { P.deleteDay(dayId); saveDraft(null); go('treino'); } }
    });
  }

  function addEx() { openLibraryPicker({ onPick: (id) => { P.addExercise(dayId, id); reload(); toast(`${getEx(id).name} adicionado.`); } }); }

  function pickDate() {
    const s = openSheet(`<label class="field"><span>Data do treino</span><input type="date" id="pd" value="${draft.date}" max="${todayISO()}"></label>
      <p class="small muted">Use para registrar um treino que você esqueceu de anotar.</p><button class="btn primary block" data-ok>Confirmar</button>`, { title: 'Data do treino' });
    s.el.querySelector('[data-ok]').addEventListener('click', () => { const raw = s.el.querySelector('#pd').value; const v = raw && pastOrToday(raw); if (raw && v !== raw) toast('Não dá para registrar treino em data futura.'); if (v) { draft.date = v; persist(); refreshHeader(); } s.close(); });
  }

  async function switchDay(newId) {
    if (newId === dayId) return;
    if (hasProgress() && !(await confirmSheet('Você tem séries marcadas neste treino. Trocar de treino descarta o que não foi salvo.', { ok: 'Trocar mesmo assim', cancel: 'Continuar aqui' }))) return;
    dayId = newId; saveDraft(null); stopRest(); draft = ensureDraft(); draw();
  }

  async function save() {
    const c = counts();
    if (!c.done) return toast('Marque pelo menos uma série feita antes de salvar.');
    if (c.done < c.total && !(await confirmSheet(`Ainda faltam ${c.total - c.done} séries. Salvar o treino assim mesmo?`, { ok: 'Salvar', cancel: 'Voltar' }))) return;
    draft.notes = root.querySelector('#wk-notes')?.value || draft.notes;
    const d = day();
    const session = { id: uid(), date: draft.date, dayId, dayName: d.name, startedAt: draft.startedAt, durationSec: draft.startedAt && draft.date === todayISO() ? Math.round((Date.now() - draft.startedAt) / 1000) : null,
      notes: draft.notes, entries: draft.entries.map(({ clock, ...e }) => ({ ...e, reps: itemOf(e.uid)?.reps || null, plannedSets: itemOf(e.uid)?.sets || null, timeSec: clockSec({ clock }) || null, sets: e.sets.map((s) => ({ kg: toNum(s.kg) ?? '', reps: s.reps, done: !!s.done })) })), createdAt: new Date().toISOString() };
    upsert('session', session, { silent: true });
    saveDraft(null); stopRest();
    showSummary(session);
    draft = ensureDraft(); draw();
  }

  function showSummary(session) {
    const done = session.entries.filter((e) => e.sets.some((s) => s.done));
    const sets = done.reduce((t, e) => t + e.sets.filter((s) => s.done).length, 0);
    const vol = done.reduce((t, e) => t + e.sets.filter((s) => s.done).reduce((a, s) => a + (toNum(s.kg) || 0) * (parseInt(s.reps, 10) || 0), 0), 0);
    openSheet(`<div class="summary"><div class="big-check">${icon('check', 38)}</div><h2>Treino salvo!</h2><p class="muted">${esc(session.dayName)} · ${fmtDate(session.date)}</p>
      <div class="stats3"><div><b>${done.length}</b><span>exercícios</span></div><div><b>${sets}</b><span>séries</span></div><div><b>${session.durationSec ? fmtDuration(session.durationSec) : '—'}</b><span>duração</span></div></div>
      <p class="small muted">Volume total: ${fmtNum(vol, 0)} kg (carga × repetições).</p>
      ${done.some((e) => e.timeSec) ? `<div class="hist left">${done.filter((e) => e.timeSec).map((e) => `<div class="hist-row"><span>${esc(getEx(e.exId)?.name || '')}</span><b>${fmtDuration(e.timeSec)}</b></div>`).join('')}</div>` : ''}</div>`, { title: '' });
  }

  function historySheet() {
    const list = getState().sessions.slice().reverse();
    const s = openSheet(list.length ? `<div class="hist-list">${list.map((x) => `<div class="hist-item"><div class="row between"><b>${esc(x.dayName)}</b><span class="small muted">${fmtShort(x.date)}</span></div>
      <div class="small">${(x.entries || []).filter((e) => e.sets.some((s) => s.done)).map((e) => `${esc(getEx(e.exId)?.name || e.exId)}: ${e.sets.filter((s) => s.done).map((s) => esc(fmtSet(s, getEx(e.exId)))).join(', ')}${e.timeSec ? ` <span class="muted">· ${fmtDuration(e.timeSec)}</span>` : ''}`).join('<br>')}</div>
      ${x.notes ? `<p class="small muted">${esc(x.notes)}</p>` : ''}<button class="link-btn small danger" data-del="${x.id}">${icon('trash', 14)} Excluir registro</button></div>`).join('')}</div>`
      : '<p class="muted">Nenhum treino salvo ainda.</p>', { full: true, title: 'Histórico de treinos' });
    s.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-del]'); if (!b) return;
      if (await confirmSheet('Excluir este treino do histórico? Os gráficos serão recalculados.', { ok: 'Excluir', danger: true })) { remove('session', b.dataset.del); s.close(); historySheet(); }
    });
  }

  // ---------------- Modo foco ----------------
  function focusMode(startUid) {
    let i = Math.max(0, day().exercises.findIndex((x) => x.uid === startUid));
    if (startUid === undefined) { const k = day().exercises.findIndex((it) => entryOf(it.uid)?.sets.some((s) => !s.done)); i = k >= 0 ? k : 0; }
    const s = openSheet('', { full: true, title: 'Modo foco', onClose: () => draw() });
    s.el.parentElement.classList.add('focus-sheet');
    const paint = () => {
      const items = day().exercises; const it = items[i]; if (!it) return s.close();
      const ex = getEx(it.exId); const entry = entryOf(it.uid); const c = counts();
      s.el.innerHTML = `<div class="focus" data-uid="${it.uid}">
        <div class="focus-top"><span class="small muted">Exercício ${i + 1} de ${items.length}</span><div class="bar"><i style="width:${c.pct}%"></i></div></div>
        <h2 class="focus-name">${esc(ex.name)}</h2><p class="small muted">Meta: ${it.sets} × ${esc(it.reps)}${it.note ? ' · ' + esc(it.note) : ''}</p><div class="rest-ideal">${icon('clock', 14)} Descanso ideal entre séries: <b>${fmtRest(it.rest)}</b></div>
        ${framesHTML(ex, { compact: true })}
        ${lastLine(it)}
        ${clockHTML(entry)}
        ${setsHTML(it, entry, true)}
        ${effortHTML(entry)}
        <div class="focus-nav"><button class="btn ghost" data-prev ${i === 0 ? 'disabled' : ''}>${icon('chevronL', 18)} Anterior</button><button class="btn ghost small" data-info>${icon('info', 16)} Ficha</button>
        ${i < items.length - 1 ? `<button class="btn primary" data-next>Próximo ${icon('chevronR', 18)}</button>` : `<button class="btn primary" data-finish>Concluir ${icon('check', 18)}</button>`}</div></div>`;
    };
    s.el.addEventListener('click', (e) => {
      if (handleEntryEvent(e, () => { paint(); })) {
        const it = day().exercises[i]; const en = entryOf(it.uid);
        if (en.sets.every((x) => x.done) && e.target.closest('[data-check]') && i < day().exercises.length - 1) toast('Exercício concluído! Toque em Próximo.');
        return;
      }
      if (e.target.closest('[data-prev]')) { i = Math.max(0, i - 1); paint(); s.el.scrollTo(0, 0); }
      if (e.target.closest('[data-next]')) { i = Math.min(day().exercises.length - 1, i + 1); paint(); s.el.scrollTo(0, 0); }
      if (e.target.closest('[data-info]')) openExerciseSheet(day().exercises[i].exId, { addToDay: false });
      if (e.target.closest('[data-finish]')) { s.close(); setTimeout(() => root.querySelector('[data-save]')?.scrollIntoView({ behavior: 'smooth' }), 250); }
    });
    s.el.addEventListener('input', handleInput);
    paint();
  }

  function reload() { draft = ensureDraft(); draw(); }

  // Alongamento: imagem ampliada com a explicação
  function zoomStretch(i) {
    const it = stretchFor(day(), getState().profile || {}).items[i]; if (!it) return;
    openSheet(`<div class="zoom-view"><div class="zoom-pic">${it.img ? `<img src="${it.img}" alt="${esc(it.name)}">` : drawFigure(it.fig)}</div>
      <p class="wdose">${esc(it.dose)} · <span class="muted">${esc(it.muscle)}</span></p><p>${esc(it.how)}</p></div>`, { title: it.name });
  }

  // ---------------- Eventos ----------------
  root.addEventListener('click', (e) => {
    if (handleEntryEvent(e, refreshCard)) return;
    const zb = e.target.closest('[data-zoomst]');
    if (zb) { zoomStretch(Number(zb.dataset.zoomst)); return; }
    const wb = e.target.closest('[data-warm]');
    if (wb) {
      const i = Number(wb.dataset.warm); const set = new Set(draft.warm || []);
      set.has(i) ? set.delete(i) : set.add(i); draft.warm = [...set]; persist();
      wb.closest('li').classList.toggle('done', set.has(i));
      const sub = root.querySelector('.warm .warm-sub'); if (sub) sub.textContent = sub.textContent.replace(/\d+\/(\d+) feitos/, `${set.size}/$1 feitos`);
      return;
    }
    const dayBtn = e.target.closest('[data-day]'); if (dayBtn) return switchDay(dayBtn.dataset.day);
    if (e.target.closest('[data-date]')) return pickDate();
    if (e.target.closest('[data-focus]')) return focusMode();
    if (e.target.closest('[data-daymenu]')) return dayMenu();
    const card = e.target.closest('[data-uid]');
    if (card && e.target.closest('[data-menu]')) return exerciseMenu(card.dataset.uid);
    if (card && e.target.closest('[data-sheet]')) { const it = itemOf(card.dataset.uid); return openExerciseSheet(it.exId, { onSwap: (id) => doSwap(it.uid, id), addToDay: false }); }
    if (e.target.closest('[data-addex]')) return addEx();
    if (e.target.closest('[data-save]')) return save();
    if (e.target.closest('[data-history]')) return historySheet();
  });
  root.addEventListener('input', (e) => { handleInput(e); if (e.target.id === 'wk-notes') { draft.notes = e.target.value; persist(); } });

  draw();
  if (params.editar) dayMenu();
  if (params.escolher) {
    const s = openSheet(`<div class="day-list">${getState().program.days.map((d, i) => `<button class="day-item" data-pick="${d.id}"><span class="day-letter">${String.fromCharCode(65 + i)}</span><span class="grow"><b>${esc(d.name)}</b><small>${d.exercises.length} exercícios${d.focus ? ' · ' + esc(d.focus) : ''}</small></span></button>`).join('')}</div>`, { title: 'Qual treino você vai fazer?' });
    s.el.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b) { s.close(); switchDay(b.dataset.pick); } });
  }
}

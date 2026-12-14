// Ficha completa do exercício: guia visual, execução, histórico e substituições
import { esc, icon, openSheet, framesHTML, photoCredit, toast, chipGroup, bindChips, readChips } from '../ui.js';
import { getEx, historyOf, fmtShort, fmtNum, fmtSet, fmtRest, loadSummary } from '../logic.js';
import { SUB_TYPES, EXERCISE_LIST, parseReps } from '../data/exercises.js';
import { getState, setSingle } from '../store.js';
import { lineChart, CHART_COLORS } from '../charts.js';
import { addExercise } from '../program.js';

export function openExerciseSheet(exId, opts = {}) {
  const ex = getEx(exId);
  if (!ex) return toast('Exercício não encontrado.');
  const notes = getState().exNotes?.[exId] || {};
  const searchURL = `https://www.youtube.com/results?search_query=${encodeURIComponent(ex.name + ' como fazer execução correta')}`;
  // Aceita só links http(s); "youtu.be/xyz" vira "https://youtu.be/xyz"
  const cleanURL = (v) => { v = (v || '').trim(); if (!v) return ''; if (!/^https?:\/\//i.test(v)) v = 'https://' + v.replace(/^\/+/, ''); try { const u = new URL(v); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null; } catch { return null; } };
  const video = cleanURL(notes.video) || searchURL;
  const h = historyOf(exId);
  let subs = (ex.subs || []).filter((s) => getEx(s.id));
  if (!subs.length) {
    // exercício criado pela pessoa: sugere outros do mesmo grupo
    subs = EXERCISE_LIST.filter((x) => x.group === ex.group && x.id !== ex.id).slice(0, 4).map((x) => ({ id: x.id, t: 'var', r: `Mesmo grupo muscular (${ex.group}); confira se a função é parecida.` }));
  }
  const grouped = ['eq', 'var', 'comp'].map((t) => [t, subs.filter((s) => s.t === t)]).filter(([, l]) => l.length);
  const prog = getState().program;

  const html = `<div class="exsheet">
    ${opts.swapFrom ? `<div class="notice">${icon('swap', 16)} Trocando <b>${esc(getEx(opts.swapFrom)?.name)}</b>. Veja as alternativas abaixo.</div>` : ''}
    <div class="tags"><button class="tag fav-btn ${(getState().settings?.favorites || []).includes(exId) ? 'on' : ''}" data-fav aria-pressed="${(getState().settings?.favorites || []).includes(exId)}">${(getState().settings?.favorites || []).includes(exId) ? '★ Favorito' : '☆ Favoritar'}</button><span class="tag wine">${esc(ex.group)}</span><span class="tag">${esc(ex.equipment)}</span><span class="tag">${esc(ex.pattern)}</span><span class="tag">${esc(ex.level)}</span>${ex.custom ? '<span class="tag">Criado por você</span>' : ''}</div>
    ${(() => { const L = loadSummary(exId); if (!L || !L.best) return '';
      return `<div class="load-box"><div><span class="muted small">Última carga</span><b>${fmtNum(L.last.top)} kg × ${esc(L.last.topReps)}</b><small class="muted">${fmtShort(L.last.date)}</small></div>
        <div><span class="muted small">Melhor carga</span><b>${fmtNum(L.best)} kg</b></div>
        ${L.next ? `<div class="${L.nextKind === 'up' ? 'up' : ''}"><span class="muted small">Próximo treino</span><b>${L.nextKind === 'up' ? icon('up', 14) : ''}${fmtNum(L.next)} kg</b></div>` : ''}</div>`; })()}
    ${framesHTML(ex)}
    ${photoCredit(ex)}
    <p class="lead">${esc(ex.objective || '')}</p>
    <div class="info-grid">
      <div><span class="muted small">Músculo principal</span><b>${esc(ex.primary || '')}</b></div>
      <div><span class="muted small">Auxiliares</span><b>${esc(ex.secondary || '—')}</b></div>
      <div><span class="muted small">Sugestão</span><b>${ex.sets || '—'} × ${esc(ex.reps || '—')}</b></div>
      <div><span class="muted small">Descanso ideal entre séries</span><b>${fmtRest(ex.rest)}</b></div>
    </div>
    ${ex.steps?.length ? `<h3 class="h3">Como fazer</h3><ol class="steps">${ex.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${ex.tip ? `<div class="tip">${icon('info', 16)} <span><b>Dica:</b> ${esc(ex.tip)}</span></div>` : ''}
    ${ex.errors?.length ? `<div class="alert-box"><b>${icon('x', 16)} Erros comuns</b><ul>${ex.errors.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
    <div class="card soft"><div class="row between"><b>${icon('video', 16)} Vídeo de referência</b><a class="link-btn" data-video-link href="${esc(video)}" target="_blank" rel="noopener">Abrir</a></div>
      <label class="field"><span>Seu vídeo (link do YouTube, Instagram ou outro)</span><input id="ex-video" type="url" inputmode="url" autocapitalize="off" autocorrect="off" placeholder="Cole um link para substituir a busca no YouTube" value="${esc(notes.video || '')}"></label>
      <label class="field"><span>Suas anotações sobre este exercício</span><textarea id="ex-note" rows="2" placeholder="Ex.: banco na altura 4, pegada fechada">${esc(notes.note || '')}</textarea></label>
      <p class="small muted" data-notes-status>${notes.video ? 'Abrir leva ao seu vídeo.' : 'Sem link seu: Abrir faz uma busca no YouTube.'} Salva sozinho ao sair do campo.</p></div>
    <h3 class="h3">Seu histórico</h3>
    ${h.length ? `${(() => { const noKg = h.every((x) => !x.top); const timed = parseReps(ex.reps || '').timed;
        return lineChart([{ name: noKg ? (timed ? 'Melhor tempo' : 'Melhor série') : 'Carga máxima', color: CHART_COLORS.wine, points: h.slice(-12).map((x) => ({ label: x.date.slice(8, 10) + '/' + x.date.slice(5, 7), y: noKg ? Math.max(...x.sets.map((s) => parseInt(s.reps, 10) || 0)) : x.top })) }], { unit: noKg ? (timed ? ' s' : ' reps') : ' kg' }); })()}
      <div class="hist">${h.slice(-6).reverse().map((x) => `<div class="hist-row"><span>${fmtShort(x.date)}</span><span>${x.sets.map((s) => esc(fmtSet(s, ex))).join(' · ')}</span>${x.rir !== undefined && x.rir !== null && x.rir !== '' ? `<span class="muted">RIR ${esc(x.rir)}</span>` : ''}</div>`).join('')}</div>`
      : '<p class="muted small">Você ainda não registrou este exercício.</p>'}
    ${grouped.length ? `<h3 class="h3">Alternativas</h3>
      <p class="small muted">${Object.values(SUB_TYPES).map((t) => `<b>${t.label}:</b> ${t.hint.toLowerCase()}`).join(' · ')}</p>
      ${grouped.map(([t, list]) => `<div class="sub-group"><div class="sub-type ${t}">${SUB_TYPES[t].label}</div>${list.map((s) => {
        const alt = getEx(s.id);
        return `<div class="sub-card"><div class="row between gap"><div><b>${esc(alt.name)}</b><div class="small muted">${esc(alt.primary)} · ${esc(alt.equipment)} · ${alt.sets}×${esc(alt.reps)}</div></div></div>
          <p class="small">${esc(s.r)}</p>${framesHTML(alt, { compact: true })}
          <div class="row gap end">${opts.onSwap ? `<button class="btn small ${t === 'comp' ? 'ghost' : 'primary'}" data-swap="${s.id}">${icon('swap', 16)} Trocar por este</button>` : ''}<button class="btn small ghost" data-open="${s.id}">Ver ficha</button></div></div>`;
      }).join('')}</div>`).join('')}` : ''}
    ${opts.onSwap ? `<button class="btn ghost block" data-swapany>${icon('search', 16)} Trocar por qualquer exercício da biblioteca</button>` : ''}
    ${opts.addToDay !== false && prog ? `<div class="card soft"><b>Adicionar a um treino</b>${chipGroup('addday', prog.days.map((d, i) => [d.id, `${String.fromCharCode(65 + i)} · ${d.name}`]), null)}<button class="btn small primary" data-add>Adicionar</button></div>` : ''}
  </div>`;

  const sheet = openSheet(html, { full: true, title: ex.name });
  bindChips(sheet.el);
  // Vídeo e anotações salvam sozinhos ao sair do campo
  const saveNotes = () => {
    const raw = sheet.el.querySelector('#ex-video').value.trim();
    const url = cleanURL(raw);
    if (raw && !url) return toast('Esse link não parece válido. Copie o endereço completo do vídeo.');
    const note = sheet.el.querySelector('#ex-note').value.trim();
    const old = getState().exNotes?.[exId] || {};
    if ((old.video || '') === (url || '') && (old.note || '') === note) return;
    const all = { ...(getState().exNotes || {}) };
    if (url || note) all[exId] = { video: url || '', note }; else delete all[exId];
    setSingle('exNotes', all);
    sheet.el.querySelector('[data-video-link]').href = url || searchURL;
    sheet.el.querySelector('[data-notes-status]').textContent = (url ? 'Abrir leva ao seu vídeo.' : 'Sem link seu: Abrir faz uma busca no YouTube.') + ' Salvo.';
    toast('Salvo.');
  };
  sheet.el.querySelector('#ex-video').addEventListener('change', saveNotes);
  sheet.el.querySelector('#ex-note').addEventListener('change', saveNotes);
  sheet.el.addEventListener('click', (e) => {
    if (e.target.closest('[data-swapany]')) {
      import('./library.js').then(({ openLibraryPicker }) => openLibraryPicker({ title: 'Trocar por…', onPick: (id) => { opts.onSwap(id); sheet.close(); toast(`Trocado por ${getEx(id).name}`); } }));
      return;
    }
    const sw = e.target.closest('[data-swap]');
    if (sw) {
      const id = sw.dataset.swap;
      const go = () => { opts.onSwap(id); sheet.close(); toast(`Trocado por ${getEx(id).name}`); };
      const s = subs.find((x) => x.id === id);
      if (s?.t === 'comp') {
        import('../ui.js').then(({ confirmSheet }) => confirmSheet('Este é um exercício complementar: trabalha a mesma região, mas com outra função. Trocar mesmo assim?', { ok: 'Trocar' }).then((ok) => ok && go()));
      } else go();
      return;
    }
    const fv = e.target.closest('[data-fav]');
    if (fv) {
      const set = new Set(getState().settings?.favorites || []);
      const on = !set.has(exId); on ? set.add(exId) : set.delete(exId);
      setSingle('settings', { ...getState().settings, favorites: [...set] });
      fv.classList.toggle('on', on); fv.setAttribute('aria-pressed', on); fv.textContent = on ? '★ Favorito' : '☆ Favoritar';
      toast(on ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.');
      return;
    }
    const op = e.target.closest('[data-open]');
    if (op) return openExerciseSheet(op.dataset.open, { onSwap: opts.onSwap ? (id) => { opts.onSwap(id); sheet.close(); } : null, addToDay: opts.addToDay });
    if (e.target.closest('[data-add]')) {
      const dayId = readChips(sheet.el, 'addday');
      if (!dayId) return toast('Escolha o treino.');
      addExercise(dayId, exId);
      toast(`Adicionado ao treino ${prog.days.find((d) => d.id === dayId)?.name}.`);
      opts.onAdded && opts.onAdded(dayId);
    }
  });
  return sheet;
}

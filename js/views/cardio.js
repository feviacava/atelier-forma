// Cardio: registro rápido, meta semanal e histórico
import { esc, icon, chipGroup, bindChips, readChips, toast, confirmSheet, openSheet, medicalBannerHTML } from '../ui.js';
import { getState, upsert, remove, setSingle } from '../store.js';
import { todayISO, fmtShort, weekStart, addDays, ageFrom, toNum, pastOrToday } from '../logic.js';
import { cardioSuggestion, cardioFields, intensityGuide } from '../data/cardio-guide.js';
import { CARDIO_MODALITIES, cardioFor, uid, analyzeProfile, medicalAlerts, triageFull } from '../data/templates.js';

const INTENSITY = [['leve', 'Leve'], ['moderada', 'Moderada'], ['intensa', 'Intensa']];

export function renderCardio(root) {
  const draw = () => {
    const st = getState();
    const custom = st.settings?.cardioCustom || [];
    const mods = [...CARDIO_MODALITIES, ...custom];
    const lastMod = st.cardio[st.cardio.length - 1]?.modality || '';
    const ws = weekStart(todayISO());
    const week = st.cardio.filter((c) => c.date >= ws && c.date <= addDays(ws, 6));
    const goal = Number(st.profile?.cardioGoal) || 0;
    const mins = week.reduce((t, c) => t + (Number(c.minutes) || 0), 0);
    const sug = st.profile ? cardioFor(st.profile) : null;
    root.innerHTML = `<div class="page">
      <h1 class="h1">Cardio</h1>
      <section class="card">
        <div class="row between"><h3 class="h3">Esta semana</h3><span class="small muted">${mins} min</span></div>
        <div class="meter"><div class="row between small"><span>Sessões</span><b>${week.length}${goal ? '/' + goal : ''}</b></div><div class="bar rose"><i style="width:${goal ? Math.min(100, (week.length / goal) * 100) : 0}%"></i></div></div>
        ${sug ? `<p class="small muted">${icon('info', 14)} ${esc(sug.text)}</p>` : ''}
      </section>
      <section class="card stack">
        <h3 class="h3">Registrar cardio</h3>
        <div class="field"><span>Modalidade</span>${chipGroup('mod', mods.map((m) => [m, m]), lastMod)}<button class="link-btn small" data-newmod>${icon('plus', 14)} Outra modalidade</button></div>
        <div id="c-sug"></div>
        <div class="grid2">
          <label class="field"><span>Duração (min)</span><input id="c-min" type="number" inputmode="numeric" min="1" placeholder="30" value="${esc(st.cardio[st.cardio.length - 1]?.minutes || '')}"></label>
          <label class="field"><span>Data</span><input id="c-date" type="date" value="${todayISO()}" max="${todayISO()}"></label>
        </div>
        <div class="field"><span>Intensidade</span>${chipGroup('int', INTENSITY, st.profile ? analyzeProfile(st.profile).cardioSug : 'moderada')}<div id="c-int-help"></div></div>
        <div class="grid2" id="c-extra"><label class="field" id="c-km-f"><span>Distância (km, opcional)</span><input id="c-km" type="text" inputmode="decimal" placeholder="3,5"></label>
        <label class="field"><span id="c-speed-l">Velocidade ou nível (opcional)</span><input id="c-speed" placeholder="Ex.: 6 km/h, nível 8"></label></div>
        <label class="field"><span>Observação (opcional)</span><input id="c-notes" placeholder="Como foi?"></label>
        <p class="form-error" role="alert"></p>
        <button class="btn primary block" data-save>${icon('check', 18)} Salvar cardio</button>
      </section>
      <section class="card"><h3 class="h3">Histórico</h3>
        ${st.cardio.length ? `<div class="hist">${st.cardio.slice().reverse().slice(0, 40).map((c) => `<div class="hist-row"><span><b>${esc(c.modality)}</b><br><small class="muted">${fmtShort(c.date)} · ${esc(INTENSITY.find((x) => x[0] === c.intensity)?.[1] || '')}${c.km ? ' · ' + esc(String(c.km).replace('.', ',')) + ' km' : ''}${c.speed ? ' · ' + esc(c.speed) : ''}${c.notes ? ' · ' + esc(c.notes) : ''}</small></span><span>${esc(c.minutes)} min</span><button class="icon-btn" data-del="${c.id}" aria-label="Excluir">${icon('trash', 16)}</button></div>`).join('')}</div>` : '<p class="muted small">Nenhum cardio registrado ainda.</p>'}
      </section></div>`;
  };
  // Explica leve, moderada e intensa na modalidade escolhida; destaca a marcada
  function showIntensity() {
    const box = root.querySelector('#c-int-help'); if (!box) return;
    const mod = readChips(root, 'mod'); const sel = readChips(root, 'int');
    const p = getState().profile;
    const rows = intensityGuide(mod, p ? ageFrom(p) : null, p);
    box.innerHTML = `<div class="int-guide">${mod ? `<p class="small muted">Como é cada intensidade ${esc(/^(Caminhada|Corrida|Esteira|Escada|Bicicleta)/.test(mod) ? 'na ' + mod.toLowerCase() : /^(Elíptico|Remo)$/.test(mod) ? 'no ' + mod.toLowerCase() : mod === 'Pular corda' ? 'ao pular corda' : 'em ' + mod)}:</p>` : '<p class="small muted">Como é cada intensidade (escolha a modalidade para ver os detalhes):</p>'}
      ${rows.map((r) => `<div class="int-row ${r.key === sel ? 'on' : ''} ${r.blocked ? 'blocked' : ''}"><b>${esc(INTENSITY.find((x) => x[0] === r.key)[1])}</b><div>${r.blocked ? '<em class="int-block">Não recomendado para você agora</em>' : ''}<span>${esc(r.how)}</span><small>${esc(r.talk)}${r.hr ? ` · <span class="nowrap">${r.hr[0]}–${r.hr[1]} bpm</span>` : ''}</small></div></div>`).join('')}
      <p class="small muted">Na dúvida, vale o teste da fala: ele funciona mesmo sem relógio.</p></div>`;
  }
  function showSuggestion() {
    fitFields(); showIntensity();
    const box = root.querySelector('#c-sug'); if (!box) return;
    const mod = readChips(root, 'mod');
    const p = getState().profile;
    if (!mod || !p) { box.innerHTML = '<p class="small muted">Escolha a modalidade para ver a sugestão de tempo e ritmo para você.</p>'; return; }
    const tri = triageFull(p);
    if (tri.blocked) { box.innerHTML = `${medicalBannerHTML(tri, { compact: true })}<p class="small muted">As sugestões de tempo, ritmo e intensidade aparecem depois que você confirmar a liberação profissional (Perfil → Gerar nova sugestão de treino).</p>`; return; }
    const g = cardioSuggestion(mod, p, ageFrom(p));
    box.innerHTML = `<div class="card soft cardio-sug"><div class="eyebrow">Sugestão para você</div>
      <div class="sug-grid"><div><span class="muted small">Tempo</span><b>${g.range[0]}–${g.range[1]} min</b></div><div><span class="muted small">Intensidade</span><b>${esc(g.intensityLabel)}</b></div>${g.hr ? `<div><span class="muted small">Batimentos</span><b>${g.hr[0]}–${g.hr[1]} bpm</b></div>` : ''}</div>
      ${medicalBannerHTML(triageFull(p), { compact: true })}
      ${g.warn ? `<div class="notice">${icon('info', 16)} ${esc(g.warn)}</div>` : ''}
      <p class="small"><b>Ritmo:</b> ${esc(g.pace)}</p>
      <p class="small"><b>Como saber se está certo:</b> ${esc(g.feel)}</p>
      ${g.tip ? `<p class="small muted">${icon('info', 14)} ${esc(g.tip)}</p>` : ''}
      <p class="small muted">Baseado nos seus objetivos e na sua experiência. Pode fazer mais ou menos tempo: o importante é a regularidade. Se sentir dor no peito, tontura ou falta de ar fora do normal, pare.</p>
      <button class="btn small primary" data-usesug="${g.minutes}" data-int="${g.intensity}">Usar ${g.minutes} min e intensidade ${g.intensity}</button></div>`;
  }
  // Mostra só os campos que fazem sentido na modalidade escolhida
  function fitFields() {
    const f = cardioFields(readChips(root, 'mod'));
    const kmF = root.querySelector('#c-km-f'); if (!kmF) return;
    kmF.hidden = !f.km; if (!f.km) root.querySelector('#c-km').value = '';
    root.querySelector('#c-extra').classList.toggle('one', !f.km);
    root.querySelector('#c-speed-l').textContent = f.speed;
    root.querySelector('#c-speed').placeholder = f.ph;
  }
  bindChips(root, (name) => { if (name === 'mod') showSuggestion(); if (name === 'int') showIntensity(); });
  root.addEventListener('click', async (e) => {
    const us = e.target.closest('[data-usesug]');
    if (us) { root.querySelector('#c-min').value = us.dataset.usesug; root.querySelectorAll('[data-chips="int"] .chip').forEach((c) => c.classList.toggle('on', c.dataset.value === (us.dataset.int || 'moderada'))); showIntensity(); toast('Sugestão aplicada. Ajuste se quiser.'); return; }
    if (e.target.closest('[data-save]')) {
      const modality = readChips(root, 'mod');
      const minutes = Number(root.querySelector('#c-min').value);
      const err = root.querySelector('.form-error');
      if (!modality) { err.textContent = 'Escolha a modalidade.'; return; }
      if (!minutes || minutes < 1 || minutes > 600) { err.textContent = 'Informe a duração em minutos (1 a 600).'; return; }
      const km = cardioFields(modality).km ? toNum(root.querySelector('#c-km').value) : null;
      const speed = root.querySelector('#c-speed').value.trim();
      upsert('cardio', { id: uid(), date: pastOrToday(root.querySelector('#c-date').value), modality, minutes, km, speed, intensity: readChips(root, 'int'), notes: root.querySelector('#c-notes').value.trim(), createdAt: new Date().toISOString() }, { silent: true });
      toast('Cardio registrado.');
      draw(); showSuggestion();
    }
    const d = e.target.closest('[data-del]');
    if (d && (await confirmSheet('Excluir este registro de cardio?', { ok: 'Excluir', danger: true }))) { remove('cardio', d.dataset.del); draw(); showSuggestion(); }
    if (e.target.closest('[data-newmod]')) {
      const s = openSheet('<label class="field"><span>Nome da modalidade</span><input id="nm" placeholder="Ex.: Spinning"></label><button class="btn primary block" data-ok>Adicionar</button>', { title: 'Nova modalidade' });
      s.el.querySelector('[data-ok]').addEventListener('click', () => {
        const v = s.el.querySelector('#nm').value.trim(); if (!v) return;
        const settings = { ...getState().settings, cardioCustom: [...(getState().settings?.cardioCustom || []), v] };
        setSingle('settings', settings, { silent: true }); s.close(); draw(); showSuggestion();
      });
    }
  });
  draw(); showSuggestion();
}

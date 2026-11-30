// Evolução: calendário, números do mês, força, frequência, cargas e medidas
import { esc, icon, openSheet, toast, confirmSheet, chipGroup } from '../ui.js';
import { getState, upsert, remove } from '../store.js';
import { activityByDate, monthStats, weekStreak, weeksSeries, weeklyGoal, strengthByRegion, loadChanges, historyOf, getEx, todayISO, parseISO, isoDate, MONTHS, fmtShort, fmtNum, fmtDate, FOLDS, pollock7, ageFrom, toNum, fmtSet, pastOrToday, checkMeasure, trainingReport, reportSummary } from '../logic.js';
import { lineChart, stackedBars, CHART_COLORS } from '../charts.js';
import { uid } from '../data/templates.js';
import { renderPhotos } from './photos.js';

const CIRC = [['waist', 'Cintura'], ['abd', 'Abdômen'], ['hip', 'Quadril'], ['chest', 'Tórax'], ['thighR', 'Coxa D'], ['thighL', 'Coxa E'], ['armR', 'Braço D'], ['armL', 'Braço E'], ['calfR', 'Panturrilha D'], ['calfL', 'Panturrilha E']];

export function renderEvolution(root) {
  const now = new Date();
  let ym = { y: now.getFullYear(), m: now.getMonth() };
  let exSel = null;
  let measureKey = 'weight';

  function calendarHTML() {
    const map = activityByDate();
    const first = new Date(ym.y, ym.m, 1);
    const offset = (first.getDay() + 6) % 7;
    const daysIn = new Date(ym.y, ym.m + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push('<span class="cal-cell empty"></span>');
    for (let d = 1; d <= daysIn; d++) {
      const iso = isoDate(new Date(ym.y, ym.m, d));
      const a = map[iso];
      const dots = a ? `${a.gym.length ? '<i class="dot gym"></i>' : ''}${a.cardio.length ? '<i class="dot cardio"></i>' : ''}` : '';
      cells.push(`<button class="cal-cell ${iso === todayISO() ? 'today' : ''} ${a ? 'has' : ''}" data-day="${iso}" ${a ? '' : 'tabindex="-1"'}><span>${d}</span><span class="dots">${dots}</span></button>`);
    }
    const s = monthStats(ym.y, ym.m);
    return `<section class="card">
      <div class="row between"><button class="icon-btn" data-mon="-1" aria-label="Mês anterior">${icon('chevronL')}</button><h3 class="h3 cap">${MONTHS[ym.m]} ${ym.y}</h3><button class="icon-btn" data-mon="1" aria-label="Próximo mês">${icon('chevronR')}</button></div>
      <div class="cal"><span class="cal-wd">S</span><span class="cal-wd">T</span><span class="cal-wd">Q</span><span class="cal-wd">Q</span><span class="cal-wd">S</span><span class="cal-wd">S</span><span class="cal-wd">D</span>${cells.join('')}</div>
      <div class="legend"><span><i class="dot gym"></i>Musculação</span><span><i class="dot cardio"></i>Cardio</span></div>
      <div class="stats3"><div><b>${s.active}</b><span>dias ativos</span></div><div><b>${s.gym}</b><span>treinos</span></div><div><b>${weekStreak()}</b><span>semanas seguidas na meta</span></div></div>
      <p class="small muted center">${s.cardio} ${s.cardio === 1 ? 'sessão' : 'sessões'} de cardio · ${s.minutes} min no mês</p>
    </section>`;
  }

  function strengthHTML() {
    const { summary, series } = strengthByRegion(8);
    const regs = Object.entries(summary).filter(([, v]) => v);
    if (!regs.length) return `<section class="card"><h3 class="h3">Força por grupo</h3><p class="muted small">Registre o mesmo exercício em pelo menos dois treinos para ver a evolução da força.</p></section>`;
    const colors = { Inferiores: CHART_COLORS.wine, Superiores: CHART_COLORS.dark, Core: CHART_COLORS.stone };
    return `<section class="card"><h3 class="h3">Força por grupo</h3><p class="small muted">Força estimada (carga e repetições da melhor série) comparada com a primeira vez que você fez cada exercício, em média por região. Assim, 42 kg × 10 conta como mais forte que 40 kg × 10, e 40 kg × 12 também.</p>
      <div class="kpis">${regs.map(([r, v]) => `<div class="kpi ${v.pct >= 0 ? 'up' : 'down'}"><b>${v.pct >= 0 ? '+' : ''}${fmtNum(v.pct, 0)}%</b><span>${r} · ${v.n} exerc.</span></div>`).join('')}</div>
      ${lineChart(regs.map(([r]) => ({ name: r, color: colors[r], points: series[r].map((p) => ({ label: p.ws.slice(8, 10) + '/' + p.ws.slice(5, 7), y: p.y })) })), { pct: true })}</section>`;
  }

  function freqHTML() {
    const w = weeksSeries(8);
    return `<section class="card"><h3 class="h3">Dias de treino por semana</h3>
      ${stackedBars(w.map((x) => ({ label: x.ws.slice(8, 10) + '/' + x.ws.slice(5, 7), a: x.gymDays, b: x.cardioOnly })), { goal: weeklyGoal() })}</section>`;
  }

  function changesHTML() {
    const { up, still } = loadChanges();
    if (!up.length && !still.length) return '';
    return `<section class="card"><div class="grid2 tight">
      <div><h3 class="h3">Subiram</h3>${up.length ? up.slice(0, 8).map((x) => `<div class="mv"><b>${esc(getEx(x.id)?.name || x.id)}</b><span class="up">+${fmtNum(x.pct, 0)}% · ${fmtNum(x.first)} → ${fmtNum(x.last)} kg</span></div>`).join('') : '<p class="small muted">Nada ainda.</p>'}</div>
      <div><h3 class="h3">Parados</h3>${still.length ? still.slice(0, 8).map((x) => `<div class="mv"><b>${esc(getEx(x.id)?.name || x.id)}</b><span class="muted">${fmtNum(x.kg)} kg há ${x.count} treinos</span></div>`).join('') : '<p class="small muted">Nenhum exercício parado.</p>'}</div>
    </div></section>`;
  }

  function exerciseChartHTML() {
    const ids = [...new Set(getState().sessions.flatMap((s) => (s.entries || []).filter((e) => e.sets.some((x) => x.done)).map((e) => e.exId)))];
    if (!ids.length) return '';
    if (!exSel || !ids.includes(exSel)) exSel = ids[0];
    const h = historyOf(exSel);
    const pts = h.slice(-16);
    return `<section class="card"><h3 class="h3">Cargas e repetições</h3>
      <label class="field"><span>Exercício</span><select id="ex-sel">${ids.map((id) => `<option value="${id}" ${id === exSel ? 'selected' : ''}>${esc(getEx(id)?.name || id)}</option>`).join('')}</select></label>
      ${h.length ? `<p class="small"><b>${fmtNum(h[h.length - 1].top)} kg</b> × ${h[h.length - 1].topReps} reps na última vez · ${h.length} treinos desde ${fmtShort(h[0].date)}</p>
      <div class="small muted">Carga máxima (kg)</div>${lineChart([{ name: 'Carga', color: CHART_COLORS.wine, points: pts.map((x) => ({ label: x.date.slice(8, 10) + '/' + x.date.slice(5, 7), y: x.top })) }], { unit: ' kg' })}
      <div class="small muted">Repetições na carga máxima</div>${lineChart([{ name: 'Reps', color: CHART_COLORS.dark, points: pts.map((x) => ({ label: x.date.slice(8, 10) + '/' + x.date.slice(5, 7), y: x.topReps })) }], { height: 130 })}` : ''}
    </section>`;
  }

  function measuresHTML() {
    const ms = getState().measures;
    const keys = [['weight', 'Peso', 'kg'], ['bf', '% gordura', '%'], ...CIRC.map(([k, l]) => [k, l, 'cm'])];
    const val = (m, k) => (k === 'weight' || k === 'bf' ? m[k] : m.circ?.[k]);
    const avail = keys.filter(([k]) => ms.some((m) => val(m, k)));
    if (avail.length && !avail.some(([k]) => k === measureKey)) measureKey = avail[0][0];
    const pts = ms.filter((m) => val(m, measureKey));
    const last = ms[ms.length - 1], first = ms[0];
    const sym = last?.circ?.thighR && last?.circ?.thighL ? `<div class="sym"><div class="row between small"><span>Coxa D</span><b>${fmtNum(last.circ.thighR)} cm</b></div><div class="bar"><i style="width:${(last.circ.thighR / Math.max(last.circ.thighR, last.circ.thighL)) * 100}%"></i></div>
      <div class="row between small"><span>Coxa E</span><b>${fmtNum(last.circ.thighL)} cm</b></div><div class="bar rose"><i style="width:${(last.circ.thighL / Math.max(last.circ.thighR, last.circ.thighL)) * 100}%"></i></div>
      <p class="small muted">Diferença: ${fmtNum(Math.abs(last.circ.thighR - last.circ.thighL))} cm. Para comparar com confiança, meça sempre no mesmo ponto, com a mesma fita e, se possível, com a mesma pessoa.</p></div>` : '';
    return `<section class="card"><div class="row between"><h3 class="h3">Medidas corporais</h3><button class="btn small primary" data-newm>${icon('plus', 16)} Nova medição</button></div>
      ${ms.length ? `<div class="chips scroll">${avail.map(([k, l]) => `<button class="chip ${k === measureKey ? 'on' : ''}" data-mk="${k}">${l}</button>`).join('')}</div>
        ${lineChart([{ name: '', color: CHART_COLORS.wine, points: pts.map((m) => ({ label: m.date.slice(8, 10) + '/' + m.date.slice(5, 7), y: Number(val(m, measureKey)) })) }], { unit: ' ' + (keys.find((k) => k[0] === measureKey)?.[2] || '') })}
        ${first !== last ? `<p class="small muted">Desde ${fmtDate(first.date)}: ${keys.filter(([k]) => val(first, k) && val(last, k)).slice(0, 5).map(([k, l, u]) => `${l} ${val(last, k) - val(first, k) >= 0 ? '+' : ''}${fmtNum(val(last, k) - val(first, k))} ${u}`).join(' · ')}</p>` : ''}
        ${sym}
        <details class="details"><summary>Todas as medições (${ms.length})</summary><div class="table-wrap"><table class="table"><thead><tr><th>Data</th><th>Peso</th><th>% G</th>${CIRC.map(([, l]) => `<th>${l}</th>`).join('')}<th></th></tr></thead><tbody>
          ${ms.slice().reverse().map((m) => `<tr><td>${fmtDate(m.date)}</td><td>${fmtNum(m.weight)}</td><td>${fmtNum(m.bf, 2)}</td>${CIRC.map(([k]) => `<td>${fmtNum(m.circ?.[k])}</td>`).join('')}<td><button class="icon-btn" data-delm="${m.id}" aria-label="Excluir">${icon('trash', 15)}</button></td></tr>`).join('')}</tbody></table></div></details>`
        : '<p class="muted small">Nenhuma medição ainda. Registre peso, medidas e, se tiver, as dobras cutâneas.</p>'}
      <p class="small muted">A balança sozinha não mostra a recomposição: acompanhe medidas, fotos e cargas juntas.</p></section>`;
  }

  // Relatório do período (4, 8 ou 12 semanas), baseado só nos registros
  let repWeeks = 8;
  function reportHTML() {
    const r = trainingReport(repWeeks);
    const st = { progredindo: ['Progredindo', 'up'], mantendo: ['Estável', ''], dificuldade: ['Dificuldade recorrente', 'warn'], caindo: ['Caiu', 'warn'] };
    const exList = (k) => r.ex.filter((x) => x.status === k).sort((a, b) => (b.pct || 0) - (a.pct || 0));
    const row = (x) => `<div class="mv"><b>${esc(getEx(x.id)?.name || x.id)}</b><span class="${st[x.status]?.[1] || 'muted'}">${x.unit === 'kg' ? `força estimada ${fmtNum(x.first, 0)} → ${fmtNum(x.last, 0)} kg` : `${fmtNum(x.first, 0)} → ${fmtNum(x.last, 0)} reps`} (${x.pct >= 0 ? '+' : ''}${fmtNum(x.pct, 0)}%) · ${x.n} sessões${x.status === 'dificuldade' ? ' · faltaram séries/reps ou houve alerta' : ''}</span></div>`;
    const maxV = Math.max(1, ...r.volume.map((v) => v.perWeek));
    const b = r.body;
    const delta = (k, lab, unit, get) => { const a = get(b.from), z = get(b.to); return a && z ? `<div class="mv"><b>${lab}</b><span class="muted">${fmtNum(a)} → ${fmtNum(z)} ${unit} (${z - a >= 0 ? '+' : ''}${fmtNum(z - a)})</span></div>` : ''; };
    return `<section class="card report"><div class="row between wrap gap"><h3 class="h3">Relatório de evolução</h3>${chipGroup('repw', [['4', '4 sem.'], ['8', '8 sem.'], ['12', '12 sem.']], String(repWeeks))}</div>
      <p class="small">${esc(reportSummary(r))}</p>
      ${r.sessions ? `<div class="kpis"><div class="kpi"><b>${r.sessions}</b><span>treinos</span></div><div class="kpi"><b>${fmtNum(r.avg)}</b><span>por semana (meta ${r.goal})</span></div><div class="kpi"><b>${r.metWeeks}/${r.weeksDone}</b><span>semanas na meta</span></div><div class="kpi"><b>${fmtNum(r.sets / r.weeks, 0)}</b><span>séries por semana</span></div>${r.records ? `<div class="kpi"><b>${r.records}</b><span>recordes de força</span></div>` : ''}</div>` : ''}
      ${r.recs.length ? `<h4 class="h4">O que vale revisar</h4>${r.recs.map((x) => `<div class="notice">${icon('info', 16)} <span><b>${esc(x.t)}</b><br><small>${esc(x.why)}</small></span></div>`).join('')}` : ''}
      ${r.ex.some((x) => x.status !== 'poucos') ? `<details class="details" open><summary>Exercícios (${r.ex.filter((x) => x.status !== 'poucos').length} com 3+ sessões)</summary>
        ${['progredindo', 'dificuldade', 'caindo', 'mantendo'].filter((k) => exList(k).length).map((k) => `<h4 class="h4">${st[k][0]}</h4>${exList(k).slice(0, 8).map(row).join('')}`).join('')}
        ${r.ex.some((x) => x.status === 'poucos') ? `<p class="small muted">${r.ex.filter((x) => x.status === 'poucos').length} exercício(s) com menos de 3 sessões no período ainda não entram na análise.</p>` : ''}</details>` : ''}
      ${r.volume.length ? `<details class="details"><summary>Volume por grupo muscular (séries por semana)</summary>${r.volume.map((v) => `<div class="meter"><div class="row between small"><span>${esc(v.group)}</span><b>${fmtNum(v.perWeek)} · ${fmtNum(v.pct, 0)}%</b></div><div class="bar"><i style="width:${(v.perWeek / maxV) * 100}%"></i></div></div>`).join('')}
        <p class="small muted">Séries concluídas por semana, em média, no período. Ajuda a ver se algum grupo está recebendo muito mais ou muito menos atenção.</p></details>` : ''}
      ${r.changes.length ? `<details class="details"><summary>Alterações no treino (${r.changes.length}${r.subs.length ? `, ${r.subs.length} substituições` : ''})</summary>${r.changes.slice(-10).reverse().map((c) => `<div class="mv"><b>${esc(c.what)}</b><span class="muted">${esc(c.from || '—')} → ${esc(c.to || '—')}</span></div>`).join('')}</details>` : ''}
      ${b ? `<details class="details"><summary>Corpo no período (${fmtDate(b.from.date)} → ${fmtDate(b.to.date)})</summary>
        ${delta('w', 'Peso', 'kg', (m) => m.weight)}${delta('bf', '% de gordura', '%', (m) => m.bf)}${CIRC.map(([k, l]) => delta(k, l, 'cm', (m) => m.circ?.[k])).join('')}
        <p class="small muted">Peso pode variar 1–2 kg de um dia para o outro por água e alimentação, e mudança de peso não mostra se foi músculo ou gordura. Uma medida isolada não confirma perda de gordura: compare medidas, fotos e cargas ao longo de semanas, sempre nas mesmas condições.</p></details>` : ''}
    </section>`;
  }

  function draw() {
    root.innerHTML = `<div class="page"><h1 class="h1">Evolução</h1>${calendarHTML()}${reportHTML()}${strengthHTML()}${freqHTML()}${changesHTML()}${exerciseChartHTML()}${measuresHTML()}<div id="photos-host"></div></div>`;
    renderPhotos(root.querySelector('#photos-host'));
  }

  function dayDetail(iso) {
    const a = activityByDate()[iso]; if (!a) return;
    openSheet(`${a.gym.map((s) => `<div class="card"><b>${icon('dumbbell', 16)} ${esc(s.dayName)}</b>${s.durationSec ? `<span class="small muted"> · ${Math.round(s.durationSec / 60)} min</span>` : ''}
      <div class="small">${(s.entries || []).filter((e) => e.sets.some((x) => x.done)).map((e) => `${esc(getEx(e.exId)?.name || '')}: ${e.sets.filter((x) => x.done).map((x) => esc(fmtSet(x, getEx(e.exId)))).join(', ')}`).join('<br>')}</div></div>`).join('')}
      ${a.cardio.map((c) => `<div class="card"><b>${icon('heart', 16)} ${esc(c.modality)}</b> <span class="small muted">· ${esc(c.minutes)} min · ${esc(c.intensity || '')}</span></div>`).join('')}`, { title: fmtDate(iso) });
  }

  function newMeasure() {
    const p = getState().profile || {};
    const last = getState().measures[getState().measures.length - 1];
    const s = openSheet(`<form id="mf" class="stack">
      <div class="grid2"><label class="field"><span>Data</span><input name="date" type="date" value="${todayISO()}" max="${todayISO()}"></label><label class="field"><span>Peso (kg)</span><input name="weight" type="text" inputmode="decimal" placeholder="${esc(last?.weight || '')}"></label></div>
      <div class="grid2">${CIRC.map(([k, l]) => `<label class="field"><span>${l} (cm)</span><input name="c_${k}" type="text" inputmode="decimal" placeholder="${esc(last?.circ?.[k] || '')}"></label>`).join('')}</div>
      <details class="details"><summary>Dobras cutâneas (Pollock 7)</summary><div class="grid2">${FOLDS.map(([k, l]) => `<label class="field"><span>${l} (mm)</span><input name="f_${k}" type="text" inputmode="decimal"></label>`).join('')}</div><p class="small muted">Com as 7 dobras preenchidas, o % de gordura é calculado automaticamente.</p></details>
      <label class="field"><span>% de gordura (se já tiver)</span><input name="bf" type="text" inputmode="decimal"></label>
      <label class="field"><span>Observações</span><input name="notes" placeholder="Ex.: calça mais folgada na cintura"></label>
      <p class="small muted">Todos os campos são opcionais.</p>
      <button class="btn primary block" type="submit">Salvar medição</button></form>`, { full: true, title: 'Nova medição' });
    s.el.querySelector('#mf').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const num = (k) => toNum(fd.get(k));
      const circ = {}; CIRC.forEach(([k]) => { const v = num('c_' + k); if (v) circ[k] = v; });
      const folds = {}; FOLDS.forEach(([k]) => { const v = num('f_' + k); if (v) folds[k] = v; });
      let bf = num('bf');
      if (!bf && Object.keys(folds).length === 7) bf = pollock7(p.sex, ageFrom(p), folds);
      const m = { id: uid(), date: pastOrToday(fd.get('date')), weight: num('weight'), bf, circ, folds: Object.keys(folds).length ? folds : null, notes: (fd.get('notes') || '').trim(), createdAt: new Date().toISOString() };
      if (!m.weight && !bf && !Object.keys(circ).length && !m.folds) { toast('Preencha pelo menos uma medida.'); return; }
      const bad = checkMeasure({ weight: m.weight, bf: num('bf'), circ, folds }); if (bad) { toast(bad); return; }
      upsert('measure', m, { silent: true });
      const nf = Object.keys(folds).length;
      const why = num('bf') || bf ? '' : nf && nf < 7 ? ` Para estimar a gordura, preencha as 7 dobras (faltaram ${7 - nf}).` : nf === 7 ? ' Para estimar a gordura, informe sexo e data de nascimento no seu perfil.' : '';
      s.close(); toast((bf && !num('bf') ? `Medição salva. Gordura estimada: ${fmtNum(bf, 2)}%` : 'Medição salva.') + why); draw();
    });
  }

  root.addEventListener('click', async (e) => {
    const rw = e.target.closest('[data-chips="repw"] .chip');
    if (rw) { repWeeks = Number(rw.dataset.value); draw(); return; }
    const mon = e.target.closest('[data-mon]'); if (mon) { ym.m += Number(mon.dataset.mon); if (ym.m < 0) { ym.m = 11; ym.y--; } if (ym.m > 11) { ym.m = 0; ym.y++; } return draw(); }
    const d = e.target.closest('[data-day]'); if (d) return dayDetail(d.dataset.day);
    if (e.target.closest('[data-newm]')) return newMeasure();
    const mk = e.target.closest('[data-mk]'); if (mk) { measureKey = mk.dataset.mk; return draw(); }
    const dm = e.target.closest('[data-delm]');
    if (dm && (await confirmSheet('Excluir esta medição?', { ok: 'Excluir', danger: true }))) { remove('measure', dm.dataset.delm); draw(); }
  });
  root.addEventListener('change', (e) => { if (e.target.id === 'ex-sel') { exSel = e.target.value; draw(); } });
  draw();
}

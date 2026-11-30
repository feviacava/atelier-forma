// Cadastro inicial: dados, objetivo, rotina, foco, medidas e sugestão de treino
import { esc, logo, chipGroup, readChips, bindChips, toast, icon, liveBirthCheck, medicalBannerHTML } from '../ui.js';
import { stretchFor } from '../data/stretch.js';
import { estimateMinutes } from '../data/templates.js';
import { GOALS, LEVEL_OPTIONS, FOCUS_OPTIONS, EQUIP_OPTIONS, LIMIT_OPTIONS, LIMIT_GROUPS, SPLIT_STYLES, suggestProgram, programFromTemplate, GLUTE_4D, explainProgram, cardioFor, effectiveGoal, goalsOf, uid, limitsOf, limitsFromText, analyzeProfile, medicalAlerts, triageFull, triage } from '../data/templates.js';
import { setSingle, upsert, getUser } from '../store.js';
import { getEx, todayISO, logChange, FOLDS, pollock7, toNum, checkBody, ageFrom, checkMeasure } from '../logic.js';

export function renderOnboarding(root, { onDone, editProfile = null }) {
  const p = editProfile ? { ...editProfile } : { name: getUser()?.name || '', sex: 'F', goals: [], level: 'iniciante', days: 3, sessionMin: 60, stretchMin: 10, equipment: 'academia', split: 'grupos', focus: [] };
  if (!p.goals?.length) p.goals = goalsOf(p);
  const m = { circ: {}, folds: {} };
  let step = 0;
  let program = null;
  let altIndex = 0;
  const STEPS = ['Sobre você', 'Objetivos', 'Rotina', 'Divisão do treino', 'Foco', 'Medidas', 'Seu treino'];

  const head = () => `<div class="ob-head">${logo(34)}<div><div class="ob-step">Passo ${step + 1} de ${STEPS.length}</div><h1>${STEPS[step]}</h1></div></div>
    <div class="ob-progress"><i style="width:${((step + 1) / STEPS.length) * 100}%"></i></div>`;

  const nav = (next = 'Continuar', skip = false) => `<div class="ob-nav">${step > 0 ? `<button class="btn ghost" data-back>${icon('chevronL', 18)} Voltar</button>` : '<span></span>'}
    <div class="row gap">${skip ? '<button class="btn ghost" data-skip>Pular</button>' : ''}<button class="btn primary" data-next>${next}</button></div></div>`;

  const understood = (t) => { const ks = limitsFromText(t || ''); return ks.length ? `${icon('check', 14)} Entendi do seu texto: <b>${ks.map((k) => esc(LIMIT_OPTIONS[k].toLowerCase())).join(', ')}</b>. Isso será levado em conta no plano.` : ''; };
  // Dores, mobilidade e saúde em três grupos de botões (lidos juntos como "limits")
  const limitChips = (sel) => Object.entries(LIMIT_GROUPS).map(([g, opts]) => `<small class="chip-group-label">${esc(g)}</small>${chipGroup('limits_' + g.slice(0, 3), Object.entries(opts), sel, { multi: true })}`).join('');
  const readLimits = (r) => Object.keys(LIMIT_GROUPS).flatMap((g) => readChips(r, 'limits_' + g.slice(0, 3)) || []);
  const views = [
    () => `<p class="lead">Esses dados ajudam a sugerir o treino e a acompanhar a sua evolução. Só você vê.</p>
      <label class="field"><span>Nome</span><input id="ob-name" value="${esc(p.name)}" autocomplete="given-name" placeholder="Seu nome"></label>
      <div class="field"><span>Sexo</span>${chipGroup('sex', [['F', 'Feminino'], ['M', 'Masculino'], ['X', 'Prefiro não dizer']], p.sex)}</div>
      <div class="stack">
        <label class="field"><span>Data de nascimento</span><input id="ob-birth" data-birth type="date" max="${todayISO()}" value="${esc(p.birthDate || '')}"></label>
        <label class="field"><span>Altura (cm)</span><input id="ob-height" type="text" inputmode="decimal" value="${esc(p.height || '')}" placeholder="160"></label>
        <label class="field"><span>Peso (kg)</span><input id="ob-weight" type="text" inputmode="decimal" value="${esc(p.weight || '')}" placeholder="60"></label>
      </div>`,
    () => `<div class="field"><span>Quais são os seus objetivos? Pode marcar mais de um.</span><div class="option-list" data-chips="goal" data-multi="1">${Object.entries(GOALS).map(([k, g]) => `<button type="button" class="chip option ${p.goals.includes(k) ? 'on' : ''}" data-value="${k}"><span class="opt-row"><span class="opt-check">${icon('check', 16)}</span><span><b>${esc(g.label)}</b><small>${esc(g.hint)}</small></span></span></button>`).join('')}</div></div>
      <div class="field"><span>Experiência com musculação</span><div class="option-list" data-chips="level" data-multi="0">${Object.entries(LEVEL_OPTIONS).map(([k, g]) => `<button type="button" class="chip option ${p.level === k ? 'on' : ''}" data-value="${k}"><b>${esc(g.label)}</b><small>${esc(g.hint)}</small></button>`).join('')}</div></div>`,
    () => `<div class="field"><span>Quantos dias por semana você consegue treinar musculação?</span>${chipGroup('days', [2, 3, 4, 5, 6].map((d) => [String(d), `${d} dias`]), String(p.days))}</div>
      <div class="field"><span>Quanto tempo você tem para a musculação?</span>${chipGroup('sessionMin', [30, 45, 60, 75, 90].map((d) => [String(d), `${d} min`]), String(p.sessionMin))}<small class="muted">Só a musculação. O alongamento tem tempo próprio e não diminui o treino.</small></div>
      <div class="field"><span>Quanto tempo quer dedicar ao alongamento antes da musculação?</span>${chipGroup('stretchMin', [5, 10, 15].map((d) => [String(d), `${d} min`]), String(p.stretchMin || 10))}</div>
      <div class="field"><span>Onde você treina?</span>${chipGroup('equipment', Object.entries(EQUIP_OPTIONS).map(([k, v]) => [k, v.label]), p.equipment)}</div>`,
    () => `<p class="lead">Como você prefere organizar os treinos da semana?</p>
      <div class="option-list" data-chips="split" data-multi="0">${Object.entries(SPLIT_STYLES).map(([k, v]) => `<button type="button" class="chip option ${p.split === k ? 'on' : ''}" data-value="${k}"><b>${esc(v.label)}</b><small>${esc(v.hint)}</small></button>`).join('')}</div>
      <p class="small muted">${icon('info', 14)} Com ${p.days} dias, "um foco por dia" divide as regiões entre os dias para cada músculo descansar antes de treinar de novo.</p>`,
    () => `<p class="lead">Quer dar prioridade a alguma região? Pode escolher mais de uma ou nenhuma.</p>
      <div class="field">${chipGroup('focus', FOCUS_OPTIONS.map((f) => [f, f]), p.focus, { multi: true })}</div>
      <div class="field"><span>Tem alguma dor, limitação ou condição de saúde? (opcional)</span>${limitChips(p.limits || [])}<small class="muted">O plano tira o que força essa região e ajusta cargas e cardio. Pode também escrever no campo abaixo.</small></div>
      <label class="field"><span>Algo que devemos saber? (opcional)</span><textarea id="ob-notes" rows="3" placeholder="Ex.: tenho problema no joelho, hérnia de disco, pressão alta, não gosto de esteira inclinada…">${esc(p.notes || '')}</textarea></label>
      <p class="small ob-understood" id="ob-understood">${understood(p.notes)}</p>`,
    () => `<p class="lead">Opcional. Se tiver uma avaliação física, registre agora como ponto de partida. Dá para fazer depois em Evolução.</p>
      <div class="grid2">${[['waist', 'Cintura'], ['abd', 'Abdômen'], ['hip', 'Quadril'], ['chest', 'Tórax'], ['thighR', 'Coxa direita'], ['thighL', 'Coxa esquerda'], ['armR', 'Braço direito'], ['armL', 'Braço esquerdo'], ['calfR', 'Panturrilha direita'], ['calfL', 'Panturrilha esquerda']].map(([k, l]) => `<label class="field"><span>${l} (cm)</span><input data-circ="${k}" type="text" inputmode="decimal" value="${esc(m.circ[k] || '')}"></label>`).join('')}</div>
      <details class="details"><summary>Dobras cutâneas (Pollock 7) — calcula o % de gordura</summary>
        <div class="grid2">${FOLDS.map(([k, l]) => `<label class="field"><span>${l} (mm)</span><input data-fold="${k}" type="text" inputmode="decimal" value="${esc(m.folds[k] || '')}"></label>`).join('')}</div>
      </details>
      <label class="field"><span>Ou % de gordura já calculado</span><input id="ob-bf" type="text" inputmode="decimal" value="${esc(m.bf || '')}"></label>`,
    () => {
      const tri = triageFull(p);
      if (tri.blocked) {
        program = null;
        return `${medicalBannerHTML(tri)}
        <div class="card soft stack"><h3 class="h3">Liberação profissional</h3>
          <p class="small">Se você já passou por avaliação e foi liberado(a) para treinar, confirme abaixo. O plano será montado com os ajustes de segurança e com as orientações que você anotar.</p>
          <label class="check-row"><input type="checkbox" id="ob-clear"> <span>Fui avaliado(a) por um médico e estou liberado(a) para fazer musculação e cardio.</span></label>
          <label class="field"><span>Orientações que recebi (opcional)</span><textarea id="ob-clear-notes" rows="3" placeholder="Ex.: evitar cargas altas, manter batimentos abaixo de 130, não deitar de barriga para cima…"></textarea></label>
          <button class="btn primary block" data-clear>Confirmar liberação e ver o plano</button></div>
        <p class="small muted">Ainda não tem liberação? Você pode montar seus treinos manualmente em "Montar do zero" (sem sugestão automática) e voltar aqui depois, em Perfil → Gerar nova sugestão de treino.</p>
        <div class="ob-nav"><button class="btn ghost" data-back>${icon('chevronL', 18)} Voltar</button><div class="row gap wrap end"><button class="btn ghost" data-empty>Montar do zero</button></div></div>`;
      }
      const alts = alternatives();
      program = alts[altIndex % alts.length].make();
      const cardio = cardioFor(p);
      return `${medicalBannerHTML(triageFull(p))}<div class="card soft"><div class="row between"><div><div class="eyebrow">Sugestão para você</div><h2 class="h2">${esc(program.name)}</h2></div><button class="btn small ghost" data-alt>${icon('refresh', 16)} Outro modelo</button></div>
        <p class="muted small">${esc(altIndex % alts.length === 0 ? explainProgram(program, p) : alts[altIndex % alts.length].why)}</p></div>
        ${program.days.map((d, i) => `<div class="card day-preview"><div class="row between"><b>${String.fromCharCode(65 + i)} · ${esc(d.name)}</b><span class="muted small">${d.exercises.length} exercícios</span></div>
          ${(() => { const st = stretchFor(d, p); return `<p class="small warm-prev">${icon('flame', 14)} Alongamento ~${st.estimate} min · Musculação ~${estimateMinutes(d.exercises)} min</p>`; })()}
          <ol class="ex-mini">${d.exercises.map((e) => `<li>${esc(getEx(e.exId)?.name)} <span class="muted">${e.sets}×${esc(e.reps)}</span></li>`).join('')}</ol></div>`).join('')}
        <div class="card soft"><b>${icon('heart', 16)} Cardio</b><p class="small muted">${esc(cardio.text)}</p></div>
        <p class="small muted">Tudo pode ser editado depois: trocar exercícios, séries, repetições, dias e ordem.</p>
        <div class="ob-nav"><button class="btn ghost" data-back>${icon('chevronL', 18)} Voltar</button><div class="row gap wrap end"><button class="btn ghost" data-empty>Montar do zero</button><button class="btn primary" data-finish>Usar este treino</button></div></div>`;
    },
  ];

  function alternatives() {
    const list = [{ make: () => suggestProgram(p), why: '' }];
    for (const [k, v] of Object.entries(SPLIT_STYLES)) {
      if (k === p.split || k === 'auto') continue;
      list.push({ make: () => suggestProgram({ ...p, split: k }), why: `Opção "${v.label.toLowerCase()}": ${v.hint.charAt(0).toLowerCase() + v.hint.slice(1)}.` });
    }
    const A = analyzeProfile(p);
    if (Number(p.days) === 4 && !A.limits.length && !(A.age !== null && (A.age < 18 || A.age >= 50))) {
      list.push({ make: () => programFromTemplate(GLUTE_4D, p), why: 'Modelo com glúteos 3 vezes por semana, costas e core 2 vezes, ideal para recomposição com foco em glúteos e pernas.' });
      list.push({ make: () => suggestProgram({ ...p, focus: (p.focus || []).filter((f) => f !== 'Glúteos') }), why: 'Superiores e inferiores alternados, com volume equilibrado entre as regiões.' });
    }
    if (Number(p.days) === 3) list.push({ make: () => suggestProgram({ ...p, level: 'iniciante' }), why: 'Corpo inteiro 3 vezes por semana: cada músculo é treinado com frequência e o treino é mais curto.' });
    if (Number(p.days) >= 4) list.push({ make: () => suggestProgram({ ...p, days: 3 }), why: 'Opção com 3 dias, para semanas mais corridas.' });
    return list;
  }

  function collect() {
    const r = root;
    if (step === 0) {
      p.name = r.querySelector('#ob-name').value.trim();
      p.sex = readChips(r, 'sex');
      p.birthDate = r.querySelector('#ob-birth').value;
      p.height = r.querySelector('#ob-height').value;
      p.weight = r.querySelector('#ob-weight').value;
    }
    if (step === 1) { p.goals = readChips(r, 'goal'); p.goal = effectiveGoal(p.goals); p.level = readChips(r, 'level'); }
    if (step === 2) { p.days = Number(readChips(r, 'days')); p.sessionMin = Number(readChips(r, 'sessionMin')); p.stretchMin = Number(readChips(r, 'stretchMin')) || 10; p.equipment = readChips(r, 'equipment'); }
    if (step === 3) { p.split = readChips(r, 'split') || 'auto'; }
    if (step === 4) { p.focus = readChips(r, 'focus'); p.limits = readLimits(r); p.notes = r.querySelector('#ob-notes').value.trim(); }
    if (step === 5) {
      r.querySelectorAll('[data-circ]').forEach((i) => { m.circ[i.dataset.circ] = i.value; });
      r.querySelectorAll('[data-fold]').forEach((i) => { m.folds[i.dataset.fold] = i.value; });
      m.bf = r.querySelector('#ob-bf').value;
    }
  }

  function validate() {
    if (step === 0 && !p.name) return 'Digite o seu nome.';
    if (step === 5) { const nums = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, toNum(v)]).filter(([, v]) => v)); const bad = checkMeasure({ bf: toNum(m.bf), circ: nums(m.circ), folds: nums(m.folds) }); if (bad) return bad; }
    if (step === 0) { const c = checkBody(p); if (c.error) return c.error; p.height = c.height; p.weight = c.weight; }
    if (step === 1 && (!p.goals.length || !p.level)) return 'Escolha pelo menos um objetivo e a sua experiência.';
    return '';
  }

  function finish(empty = false) {
    const now = new Date().toISOString();
    const profile = { ...p, weeklyGoal: Number(p.days), cardioGoal: cardioFor(p).perWeek, createdAt: p.createdAt || now, updatedAt: now };
    let prog = program;
    if (empty) {
      const days = Array.from({ length: Number(p.days) }, (_, i) => ({ id: uid(), name: `Treino ${String.fromCharCode(65 + i)}`, focus: '', exercises: [] }));
      const sched = { 0: 'rest', 1: 'rest', 2: 'rest', 3: 'rest', 4: 'rest', 5: 'rest', 6: 'rest' };
      ({ 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] })[p.days].forEach((wd, i) => { sched[wd] = days[i].id; });
      prog = { name: 'Meu treino', days, schedule: sched, createdAt: now };
    }
    setSingle('profile', profile, { silent: true });
    if (!editProfile || prog) {
      setSingle('program', prog, { silent: true });
      setSingle('programOriginal', JSON.parse(JSON.stringify(prog)), { silent: true });
      logChange('Plano de treino criado', '', prog.name);
    }
    const hasCirc = Object.values(m.circ).some((v) => v);
    const hasFolds = Object.values(m.folds).some((v) => v);
    if (!editProfile && (hasCirc || hasFolds || m.bf || p.weight)) {
      const age = ageFrom(p);
      const bf = toNum(m.bf) ? toNum(m.bf) : (hasFolds ? pollock7(p.sex, age, m.folds) : null);
      upsert('measure', { id: uid(), date: todayISO(), weight: toNum(p.weight), bf, circ: clean(m.circ), folds: hasFolds ? clean(m.folds) : null, notes: 'Avaliação inicial', createdAt: now }, { silent: true });
    }
    toast('Tudo pronto! Bom treino.');
    onDone();
  }

  function draw(err = '') {
    const last = step === STEPS.length - 1;
    root.innerHTML = `<div class="onboarding">${head()}<div class="ob-body">${views[step]()}${err ? `<p class="form-error" role="alert">${esc(err)}</p>` : ''}</div>${last ? '' : nav(step === STEPS.length - 2 ? 'Ver sugestão' : 'Continuar', step === 5)}</div>`;
    window.scrollTo(0, 0);
  }

  bindChips(root);
  liveBirthCheck(root, checkBody);
  root.addEventListener('input', (e) => { if (e.target.id === 'ob-notes') { const el = root.querySelector('#ob-understood'); if (el) el.innerHTML = understood(e.target.value); } });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-next]')) { collect(); const v = validate(); if (v) return draw(v); step++; altIndex = 0; draw(); }
    else if (e.target.closest('[data-skip]')) { step++; draw(); }
    else if (e.target.closest('[data-back]')) { if (step < STEPS.length - 1) collect(); step--; draw(); }
    else if (e.target.closest('[data-alt]')) { altIndex++; draw(); }
    else if (e.target.closest('[data-clear]')) {
      if (!root.querySelector('#ob-clear').checked) { toast('Marque a confirmação de liberação para continuar.'); return; }
      p.clearance = { ok: true, at: todayISO(), notes: root.querySelector('#ob-clear-notes').value.trim(), reasons: triage(p).items.filter((x) => x.level === 'pausar').map((x) => x.label) };
      draw();
    }
    else if (e.target.closest('[data-finish]')) finish(false);
    else if (e.target.closest('[data-empty]')) finish(true);
  });
  draw();
}

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null).map(([k, v]) => [k, toNum(v)]).filter(([, v]) => v !== null));

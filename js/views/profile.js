// Perfil: dados, agenda semanal, preferências, backup, histórico de mudanças
import { esc, icon, openSheet, toast, confirmSheet, chipGroup, bindChips, readChips, downloadFile, closeAllSheets, liveBirthCheck, canInstall, promptInstall, isStandalone, medicalBannerHTML } from '../ui.js';
import { getState, setSingle, isCloud, getUser, signOut, exportBackup, importBackup, pendingCount, wipeLocal, wipeAccountData, deleteAccount } from '../store.js';
import { readErrors, clearErrors, diagnosticText } from '../errors.js';
import { APP_VERSION } from '../config.js';
import { WEEKDAYS, logChange, fmtDate, todayISO, checkBody } from '../logic.js';
import { GOALS, LEVEL_OPTIONS, FOCUS_OPTIONS, EQUIP_OPTIONS, LIMIT_OPTIONS, LIMIT_GROUPS, SPLIT_STYLES, DAY_MODELS, dayFromModel, suggestProgram, goalsOf, goalsLabel, effectiveGoal, medicalAlerts, triageFull, triage } from '../data/templates.js';
import { setSchedule, restoreWholeProgram, addDayFrom } from '../program.js';
import { unlockAudio, startRest } from '../timer.js';

export function openProfile({ refresh }) {
  const s = openSheet('', { full: true, title: 'Perfil e ajustes' });
  const draw = () => {
    const st = getState(); const p = st.profile || {}; const prog = st.program;
    const set = st.settings || {};
    const opts = [['rest', 'Descanso'], ['cardio', 'Cardio'], ...prog.days.map((d, i) => [d.id, `${String.fromCharCode(65 + i)} · ${d.name}`])];
    const pend = pendingCount();
    s.el.innerHTML = `<div class="stack">
      <div class="profile-head"><span class="avatar">${esc((p.name || '?').slice(0, 1).toUpperCase())}</span><div><b>${esc(p.name || '')}</b><div class="small muted">${isCloud() ? esc(getUser()?.email || '') : 'Modo local: dados salvos só neste aparelho'}</div>
        ${isCloud() ? `<div class="small ${pend ? 'warn' : 'ok'}">${pend ? `${pend} alteração(ões) aguardando conexão` : 'Tudo sincronizado'}</div>` : ''}</div></div>

      <section class="card"><div class="row between"><h3 class="h3">Meus dados e objetivos</h3><button class="btn small ghost" data-edit>${icon('edit', 16)} Editar</button></div>
        <div class="info-grid"><div><span class="muted small">Objetivos</span><b>${esc(goalsLabel(p) || '—')}</b></div><div><span class="muted small">Divisão</span><b>${esc(SPLIT_STYLES[p.split || 'auto']?.label)}</b></div><div><span class="muted small">Experiência</span><b>${esc(LEVEL_OPTIONS[p.level]?.label || '—')}</b></div>
        <div><span class="muted small">Meta semanal</span><b>${p.weeklyGoal || '—'} treinos · ${p.cardioGoal ?? '—'} cardios</b></div><div><span class="muted small">Tempo por treino</span><b>Alongamento ${p.stretchMin || 10} min · Musculação ${p.sessionMin || 60} min</b></div><div><span class="muted small">Altura</span><b>${p.height ? p.height + ' cm' : '—'}</b></div></div>
        ${p.focus?.length ? `<p class="small">Foco: ${esc(p.focus.join(', '))}</p>` : ''}${p.limits?.length ? `<p class="small">Limitações: ${esc(p.limits.map((k) => LIMIT_OPTIONS[k]).join(', '))}</p>` : ''}${p.notes ? `<p class="small muted">${esc(p.notes)}</p>` : ''}</section>
      ${medicalBannerHTML(triageFull(p))}

      <section class="card"><h3 class="h3">Semana de treinos</h3><p class="small muted">Defina o que você faz em cada dia. O app abre no treino do dia, mas você sempre pode escolher outro.</p>
        ${[1, 2, 3, 4, 5, 6, 0].map((wd) => `<label class="sched-row"><span>${WEEKDAYS[wd]}</span><select data-wd="${wd}">${opts.map(([v, l]) => `<option value="${v}" ${prog.schedule?.[wd] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}
          <optgroup label="Criar um treino novo para este dia">${Object.entries(DAY_MODELS).map(([k, l]) => `<option value="model:${k}">Modelo: ${esc(l)}</option>`).join('')}<option value="blank">Em branco (eu monto)</option></optgroup></select></label>`).join('')}
        <p class="small muted">Escolher um modelo ou "em branco" cria um treino novo no seu plano. Depois é só abrir a aba Treino e trocar, adicionar ou remover exercícios.</p></section>

      <section class="card"><h3 class="h3">Plano de treino</h3><p class="small muted">${esc(prog.name || '')}</p><div class="menu">
        <button data-a="regen">${icon('refresh')} Gerar nova sugestão de treino</button>
        <button data-a="restoreall">${icon('history')} Restaurar o plano original</button></div></section>

      <section class="card"><h3 class="h3">Cronômetro de descanso</h3>
        <label class="toggle"><input type="checkbox" data-set="autoRest" ${set.autoRest !== false ? 'checked' : ''}><span>Iniciar sozinho ao marcar uma série</span></label>
        <label class="toggle"><input type="checkbox" data-set="sound" ${set.sound !== false ? 'checked' : ''}><span>Som no fim do descanso</span></label>
        <label class="toggle"><input type="checkbox" data-set="vibrate" ${set.vibrate !== false ? 'checked' : ''}><span>Vibrar no fim do descanso</span></label>
        <p class="small muted">O aviso toca 3 bipes de contagem e um alarme no fim. No iPhone, a vibração funciona a partir do iOS 18, com o app aberto pelo Safari ou instalado na tela de início; dentro da prévia do Claude ela pode não funcionar.</p>
        <button class="btn small ghost" data-a="test">${icon('sound', 16)} Testar aviso (5 s)</button></section>

      <section class="card"><h3 class="h3">Backup</h3><p class="small muted">Baixe uma cópia de treinos, cardio, medidas, plano, favoritos e ajustes, ou restaure de um arquivo. As fotos não entram no arquivo: ${isCloud() ? 'elas ficam guardadas na sua conta' : 'elas ficam só neste aparelho'}.</p>
        ${isCloud() ? '<p class="small">Com login, tudo fica salvo na sua conta: ao trocar de celular, reinstalar ou limpar o navegador, é só entrar de novo com o mesmo e-mail.</p>' : '<p class="small warn"><b>Modo local:</b> limpar o navegador ou trocar de celular apaga os dados deste aparelho. Baixe o backup com frequência.</p>'}
        <div class="row gap wrap"><button class="btn small ghost" data-a="export">${icon('download', 16)} Exportar (JSON)</button><label class="btn small ghost">${icon('upload', 16)} Importar<input type="file" accept="application/json,.json" hidden data-import></label></div></section>

      <section class="card"><h3 class="h3">Histórico de mudanças</h3>
        ${st.changes.length ? `<div class="hist">${st.changes.slice().reverse().slice(0, 60).map((c) => `<div class="hist-row col"><span class="small muted">${fmtDate(c.at.slice(0, 10))}</span><span><b>${esc(c.what)}</b>${c.from || c.to ? `<br><small>${esc(c.from || '—')} → ${esc(c.to || '—')}</small>` : ''}</span></div>`).join('')}</div>` : '<p class="small muted">Nenhuma mudança registrada.</p>'}</section>

      ${isStandalone() ? '' : `<section class="card"><h3 class="h3">Instalar como aplicativo</h3>
        ${canInstall() ? `<button class="btn primary block" data-a="install">${icon('download', 18)} Instalar o Atelier Forma</button>` : ''}
        <p class="small"><b>iPhone:</b> no Safari, toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</p>
        <p class="small"><b>Android:</b> no Chrome, toque nos <b>três pontinhos (⋮)</b> e depois em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>
        <p class="small muted">O Atelier Forma abre em tela cheia, como um aplicativo, e funciona sem internet na academia.</p></section>`}

      <section class="card"><h3 class="h3">Diagnóstico</h3><p class="small muted">Se algo der errado, copie este relatório técnico e envie para quem cuida do app. Ele não contém seus treinos, medidas, nome ou e-mail.</p>
        <p class="small">${readErrors().length ? `${readErrors().length} registro(s) técnico(s) guardado(s) neste aparelho.` : 'Nenhuma falha registrada.'} Versão ${APP_VERSION}.</p>
        <div class="row gap"><button class="btn small ghost" data-a="diag">Copiar relatório técnico</button>${readErrors().length ? '<button class="btn small ghost" data-a="diagclear">Limpar registros</button>' : ''}</div></section>
      ${isCloud() ? `<button class="btn ghost block" data-a="logout">${icon('logout', 18)} Sair da conta</button><button class="btn ghost block danger" data-a="wipecloud">${icon('trash', 18)} Apagar todos os meus dados</button><button class="btn ghost block danger" data-a="delaccount">${icon('trash', 18)} Excluir minha conta</button>` : `<button class="btn ghost block danger" data-a="wipe">${icon('trash', 18)} Apagar dados deste aparelho</button>`}
      <p class="small muted center">Atelier Forma ${APP_VERSION}</p></div>`;
  };

  s.el.addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-wd]');
    if (sel) {
      const wd = Number(sel.dataset.wd), v = sel.value;
      if (v === 'blank' || v.startsWith('model:')) {
        const day = v === 'blank' ? null : dayFromModel(v.slice(6), getState().profile || {});
        addDayFrom(day, wd);
        toast(v === 'blank' ? 'Treino em branco criado. Abra a aba Treino para adicionar exercícios.' : 'Treino criado a partir do modelo. Você pode editar na aba Treino.');
      } else { setSchedule(wd, v); toast('Semana atualizada.'); }
      refresh();
    }
    const tg = e.target.closest('[data-set]');
    if (tg) { setSingle('settings', { ...getState().settings, [tg.dataset.set]: tg.checked }, { silent: true }); }
    if (e.target.matches('[data-import]')) {
      const f = e.target.files[0]; if (!f) return;
      try { const json = JSON.parse(await f.text()); if (await confirmSheet('Importar este backup? Os itens do arquivo serão somados/atualizados nos seus dados atuais.', { ok: 'Importar' })) { await importBackup(json); toast('Backup importado.'); draw(); refresh(); } }
      catch (err) { toast(err.message || 'Arquivo inválido.'); }
    }
  });
  s.el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-edit]')) return editProfile(() => { draw(); refresh(); });
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'test') { unlockAudio(); startRest(5, 'Teste do aviso'); }
    if (a === 'diag') { const t = diagnosticText(); try { await navigator.clipboard.writeText(t); toast('Relatório técnico copiado.'); } catch { openSheet(`<textarea class="diag" rows="10" readonly>${esc(t)}</textarea>`, { title: 'Relatório técnico' }); } return; }
    if (a === 'diagclear') { clearErrors(); draw(); return; }
    if (a === 'install') { if (await promptInstall()) toast('Instalado! Procure o ícone na tela inicial.'); draw(); return; }
    if (a === 'export') { downloadFile(`atelier-forma-backup-${todayISO()}.json`, JSON.stringify(exportBackup(), null, 2)); toast('Backup baixado.'); }
    if (a === 'restoreall') { if (await confirmSheet('Voltar o plano inteiro para a versão original? O histórico de treinos e cargas continua salvo.', { ok: 'Restaurar' })) { if (restoreWholeProgram()) { toast('Plano restaurado.'); draw(); refresh(); } } }
    if (a === 'regen') {
      // Triagem: condição que pede avaliação antes da prescrição → só gera com liberação confirmada
      if (triageFull(getState().profile).blocked) {
        const ok = await new Promise((resolve) => {
          const sh = openSheet(`${medicalBannerHTML(triageFull(getState().profile))}
            <label class="check-row"><input type="checkbox" id="pf-clear"> <span>Fui avaliado(a) por um médico e estou liberado(a) para fazer musculação e cardio.</span></label>
            <label class="field"><span>Orientações que recebi (opcional)</span><textarea id="pf-clear-notes" rows="3"></textarea></label>
            <button class="btn primary block" data-ok>Confirmar liberação</button>`, { title: 'Liberação profissional', onClose: () => resolve(false) });
          sh.el.querySelector('[data-ok]').addEventListener('click', () => {
            if (!sh.el.querySelector('#pf-clear').checked) return toast('Marque a confirmação para continuar.');
            setSingle('profile', { ...getState().profile, clearance: { ok: true, at: todayISO(), notes: sh.el.querySelector('#pf-clear-notes').value.trim(), reasons: triage(getState().profile).items.filter((x) => x.level === 'pausar').map((x) => x.label) } });
            resolve(true); sh.close();
          });
        });
        if (!ok) return;
      }
      const prog = suggestProgram({ ...getState().profile, days: getState().profile.weeklyGoal || getState().profile.days });
      if (await confirmSheet(`Trocar o plano atual por uma nova sugestão ("${prog.name}", ${prog.days.length} dias)? Seu histórico continua salvo.`, { ok: 'Trocar plano' })) {
        logChange('Novo plano gerado', getState().program?.name, prog.name);
        setSingle('program', prog); setSingle('programOriginal', JSON.parse(JSON.stringify(prog)), { silent: true }); setSingle('draft', null, { silent: true });
        toast('Novo plano criado.'); draw(); refresh();
      }
    }
    if (a === 'logout') { if (await confirmSheet('Sair da sua conta neste aparelho?', { ok: 'Sair' })) { closeAllSheets(); await signOut(); } }
    if (a === 'wipecloud') {
      if (!(await confirmSheet('Apagar TODOS os seus dados da conta (treinos, cardio, medidas, fotos e plano) em todos os aparelhos? Isso não pode ser desfeito. Baixe um backup antes, se quiser guardar.', { ok: 'Apagar tudo', danger: true }))) return;
      if (!(await confirmSheet('Tem certeza? Esta é a última confirmação.', { ok: 'Sim, apagar', danger: true }))) return;
      try { closeAllSheets(); await wipeAccountData(); toast('Dados da conta apagados. Vamos começar de novo.'); } catch (err) { toast(err.message || 'Não foi possível apagar agora.'); }
      return;
    }
    if (a === 'delaccount') {
      if (!(await confirmSheet('Excluir sua conta? Isso apaga o login, os treinos, as medidas, as fotos e o plano, em todos os aparelhos. Não pode ser desfeito. Baixe um backup antes, se quiser guardar.', { ok: 'Excluir conta', danger: true }))) return;
      if (!(await confirmSheet('Tem certeza? Esta é a última confirmação.', { ok: 'Sim, excluir', danger: true }))) return;
      try { closeAllSheets(); const r = await deleteAccount(); toast(r.full ? 'Conta excluída. Seus dados foram apagados.' : 'Seus dados e fotos foram apagados. O login só será removido quando a função de exclusão estiver instalada no servidor (veja o README).'); }
      catch (err) { toast(err.message || 'Não foi possível excluir agora.'); }
      return;
    }
    if (a === 'wipe') { if (await confirmSheet('Apagar todos os dados salvos neste aparelho? Faça um backup antes, se quiser guardar.', { ok: 'Apagar tudo', danger: true })) { closeAllSheets(); wipeLocal(); toast('Dados apagados. Vamos começar de novo.'); } }
  });
  draw();
}

function editProfile(done) {
  const p = { ...getState().profile };
  const s = openSheet(`<form id="pf" class="stack">
    <label class="field"><span>Nome</span><input name="name" value="${esc(p.name || '')}"></label>
    <div class="field"><span>Sexo</span>${chipGroup('sex', [['F', 'Feminino'], ['M', 'Masculino'], ['X', 'Prefiro não dizer']], p.sex)}</div>
    <label class="field"><span>Data de nascimento</span><input name="birthDate" data-birth type="date" max="${todayISO()}" value="${esc(p.birthDate || '')}"></label><label class="field"><span>Altura (cm)</span><input name="height" type="text" inputmode="decimal" value="${esc(p.height || '')}"></label>
    <div class="field"><span>Objetivos (pode marcar mais de um)</span>${chipGroup('goal', Object.entries(GOALS).map(([k, v]) => [k, v.label]), goalsOf(p), { multi: true })}</div>
    <div class="field"><span>Divisão do treino</span>${chipGroup('split', Object.entries(SPLIT_STYLES).map(([k, v]) => [k, v.label]), p.split || 'auto')}</div>
    <p class="small muted">Mudou objetivos, foco, limitações, divisão ou dias? Depois de salvar, use "Gerar nova sugestão de treino" para o plano acompanhar.</p>
    <div class="field"><span>Experiência</span>${chipGroup('level', Object.entries(LEVEL_OPTIONS).map(([k, v]) => [k, v.label]), p.level)}</div>
    <div class="field"><span>Foco</span>${chipGroup('focus', FOCUS_OPTIONS.map((f) => [f, f]), p.focus || [], { multi: true })}</div>
    <div class="field"><span>Dor, limitação ou condição de saúde</span>${Object.entries(LIMIT_GROUPS).map(([g, opts]) => `<small class="chip-group-label">${esc(g)}</small>${chipGroup('limits_' + g.slice(0, 3), Object.entries(opts), p.limits || [], { multi: true })}`).join('')}</div>
    <div class="field"><span>Onde treina</span>${chipGroup('equipment', Object.entries(EQUIP_OPTIONS).map(([k, v]) => [k, v.label]), p.equipment)}</div>
    <div class="grid2"><label class="field"><span>Meta de treinos por semana</span><input name="weeklyGoal" type="number" inputmode="numeric" min="1" max="7" value="${esc(p.weeklyGoal || 3)}"></label><label class="field"><span>Meta de cardio por semana</span><input name="cardioGoal" type="number" inputmode="numeric" min="0" max="14" value="${esc(p.cardioGoal ?? 2)}"></label></div>
    <div class="field"><span>Tempo para a musculação</span>${chipGroup('sessionMin', [30, 45, 60, 75, 90].map((d) => [String(d), `${d} min`]), String(p.sessionMin || 60))}</div>
    <div class="field"><span>Tempo de alongamento antes do treino</span>${chipGroup('stretchMin', [5, 10, 15].map((d) => [String(d), `${d} min`]), String(p.stretchMin || 10))}</div>
    <label class="field"><span>Observações</span><textarea name="notes" rows="2">${esc(p.notes || '')}</textarea></label>
    <button class="btn primary block" type="submit">Salvar</button></form>`, { full: true, title: 'Meus dados' });
  bindChips(s.el);
  liveBirthCheck(s.el, checkBody);
  s.el.querySelector('#pf').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const np = { ...p, name: fd.get('name').trim() || p.name, sex: readChips(s.el, 'sex'), birthDate: fd.get('birthDate'), height: fd.get('height'), goals: readChips(s.el, 'goal'), split: readChips(s.el, 'split') || 'auto', level: readChips(s.el, 'level'), focus: readChips(s.el, 'focus'), limits: Object.keys(LIMIT_GROUPS).flatMap((g) => readChips(s.el, 'limits_' + g.slice(0, 3)) || []), equipment: readChips(s.el, 'equipment'), weeklyGoal: Number(fd.get('weeklyGoal')) || 3, cardioGoal: Number(fd.get('cardioGoal')) || 0, sessionMin: Number(readChips(s.el, 'sessionMin')) || p.sessionMin || 60, stretchMin: Number(readChips(s.el, 'stretchMin')) || 10, notes: fd.get('notes').trim(), updatedAt: new Date().toISOString() };
    if (!np.goals.length) { toast('Escolha pelo menos um objetivo.'); return; }
    const cb = checkBody(np); if (cb.error) { toast(cb.error); return; } np.height = cb.height;
    np.goal = effectiveGoal(np.goals);
    if (goalsLabel(np) !== goalsLabel(p)) logChange('Objetivos', goalsLabel(p), goalsLabel(np));
    if ((np.split || 'auto') !== (p.split || 'auto')) logChange('Divisão do treino', SPLIT_STYLES[p.split || 'auto']?.label, SPLIT_STYLES[np.split]?.label);
    if (np.sessionMin !== p.sessionMin) logChange('Tempo de musculação', `${p.sessionMin || 60} min`, `${np.sessionMin} min`);
    if (np.stretchMin !== (p.stretchMin || 10)) logChange('Tempo de alongamento', `${p.stretchMin || 10} min`, `${np.stretchMin} min`);
    if (np.weeklyGoal !== p.weeklyGoal) logChange('Meta semanal de treinos', p.weeklyGoal, np.weeklyGoal);
    setSingle('profile', np);
    s.close(); toast('Dados salvos.'); done();
  });
}

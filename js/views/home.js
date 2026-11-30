// Início: treino de hoje, semana, atalhos
import { esc, icon } from '../ui.js';
import { getState } from '../store.js';
import { todayISO, dayForDate, weekStart, addDays, parseISO, activityByDate, weeklyGoal, getEx, fmtShort, weekStreak, fmtDuration } from '../logic.js';
import { goalsLabel, estimateMinutes } from '../data/templates.js';
import { stretchFor } from '../data/stretch.js';

export function renderHome(root, { go }) {
  const st = getState();
  const today = todayISO();
  const plan = dayForDate(today);
  const map = activityByDate();
  const ws = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const gymThisWeek = days.filter((d) => map[d]?.gym?.length).length;
  const cardioThisWeek = days.reduce((t, d) => t + (map[d]?.cardio?.length || 0), 0);
  const goal = weeklyGoal();
  const cardioGoal = Number(st.profile?.cardioGoal) || 0;
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const draft = st.draft;
  const lastSession = st.sessions[st.sessions.length - 1];
  const doneToday = map[today];
  const LETTER = (id) => String.fromCharCode(65 + st.program.days.findIndex((d) => d.id === id));

  let todayCard;
  if (draft && draft.entries?.some((e) => e.sets.some((s) => s.done))) {
    const day = st.program.days.find((d) => d.id === draft.dayId);
    const total = draft.entries.reduce((t, e) => t + e.sets.length, 0), done = draft.entries.reduce((t, e) => t + e.sets.filter((s) => s.done).length, 0);
    todayCard = `<div class="hero"><div class="eyebrow light">Treino em andamento</div><h2>${esc(day?.name || 'Treino')}</h2>
      <div class="hero-progress"><i style="width:${Math.round((done / Math.max(total, 1)) * 100)}%"></i></div><p class="light small">${done} de ${total} séries feitas</p>
      <button class="btn light" data-go="treino">Continuar treino ${icon('chevronR', 18)}</button></div>`;
  } else if (plan?.type === 'gym') {
    const d = plan.day;
    const stMin = stretchFor(d, st.profile || {}).estimate, muMin = estimateMinutes(d.exercises);
    todayCard = `<div class="hero"><div class="eyebrow light">Treino de hoje · ${LETTER(d.id)}</div><h2>${esc(d.name)}</h2><p class="light small">${esc(d.focus || '')}</p>
      <p class="light small">Alongamento ~${stMin} min + musculação ~${muMin} min</p>
      <div class="hero-ex">${d.exercises.slice(0, 6).map((e) => `<span>${esc(getEx(e.exId)?.name || '')}</span>`).join('')}${d.exercises.length > 6 ? `<span>+${d.exercises.length - 6}</span>` : ''}</div>
      <div class="row gap wrap"><button class="btn light" data-go="treino">${doneToday?.gym?.length ? 'Ver treino' : 'Começar treino'} ${icon('chevronR', 18)}</button><button class="btn outline-light" data-go="treino?escolher=1">Trocar de treino</button></div></div>`;
  } else if (plan?.type === 'cardio') {
    todayCard = `<div class="hero"><div class="eyebrow light">Hoje</div><h2>Dia de cardio</h2><p class="light small">Pelo seu plano semanal, hoje é dia de cardio. Se preferir, faça um treino de musculação.</p>
      <div class="row gap wrap"><button class="btn light" data-go="cardio">Registrar cardio ${icon('chevronR', 18)}</button><button class="btn outline-light" data-go="treino?escolher=1">Fazer musculação</button></div></div>`;
  } else {
    todayCard = `<div class="hero"><div class="eyebrow light">Hoje</div><h2>Dia de descanso</h2><p class="light small">A recuperação faz parte do treino. Se quiser treinar mesmo assim, escolha um dos treinos.</p>
      <div class="row gap wrap"><button class="btn light" data-go="treino?escolher=1">Escolher treino</button><button class="btn outline-light" data-go="cardio">Registrar cardio</button></div></div>`;
  }

  const WDL = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  root.innerHTML = `<div class="page">
    <div class="greet"><p class="muted">${hello},</p><h1>${esc(st.profile?.name || '')}</h1></div>
    ${todayCard}
    <section class="card">
      <div class="row between"><h3 class="h3">Esta semana</h3><span class="muted small">${weekStreak() ? `${icon('flame', 15)} ${weekStreak()} semana${weekStreak() > 1 ? 's' : ''} seguida${weekStreak() > 1 ? 's' : ''}` : ''}</span></div>
      <div class="week">${days.map((d, i) => {
        const a = map[d]; const pl = dayForDate(d);
        const mark = a?.gym?.length ? 'gym' : a?.cardio?.length ? 'cardio' : '';
        const planned = pl?.type === 'gym' ? LETTER(pl.day.id) : pl?.type === 'cardio' ? 'C' : '·';
        return `<div class="wd ${d === today ? 'today' : ''} ${mark}"><span class="wd-l">${WDL[i]}</span><span class="wd-d">${parseISO(d).getDate()}</span><span class="wd-p">${a?.gym?.length && a?.cardio?.length ? '<i class="dot gym"></i><i class="dot cardio"></i>' : mark ? `<i class="dot ${mark}"></i>` : esc(planned)}</span></div>`;
      }).join('')}</div>
      <div class="meters">
        <div class="meter"><div class="row between small"><span>Musculação</span><b>${gymThisWeek}/${goal}</b></div><div class="bar"><i style="width:${Math.min(100, (gymThisWeek / goal) * 100)}%"></i></div></div>
        ${cardioGoal ? `<div class="meter"><div class="row between small"><span>Cardio</span><b>${cardioThisWeek}/${cardioGoal}</b></div><div class="bar rose"><i style="width:${Math.min(100, (cardioThisWeek / cardioGoal) * 100)}%"></i></div></div>` : ''}
      </div>
    </section>
    <section class="card">
      <div class="row between"><h3 class="h3">Seus treinos</h3><button class="link-btn" data-go="treino?editar=1">Editar</button></div>
      <div class="day-list">${st.program.days.map((d, i) => `<button class="day-item" data-go="treino?dia=${d.id}"><span class="day-letter">${String.fromCharCode(65 + i)}</span><span class="grow"><b>${esc(d.name)}</b><small>${d.exercises.length} exercícios${d.focus ? ' · ' + esc(d.focus) : ''}</small></span>${icon('chevronR', 18, 'muted')}</button>`).join('')}</div>
    </section>
    ${lastSession ? `<section class="card"><h3 class="h3">Último treino</h3><p class="small"><b>${esc(lastSession.dayName)}</b> · ${fmtShort(lastSession.date)}${lastSession.durationSec ? ' · ' + fmtDuration(lastSession.durationSec) : ''}</p>
      <p class="small muted">${(lastSession.entries || []).filter((e) => e.sets.some((s) => s.done)).length} exercícios · ${(lastSession.entries || []).reduce((t, e) => t + e.sets.filter((s) => s.done).length, 0)} séries</p></section>` : ''}
    <section class="card soft small"><b>Objetivos:</b> ${esc(goalsLabel(st.profile))}${st.profile?.focus?.length ? ` · foco em ${esc(st.profile.focus.join(', ').toLowerCase())}` : ''}</section>
  </div>`;
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
}

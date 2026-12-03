// Biblioteca de exercícios: busca, filtros, ficha, criação de exercício próprio
import { loadSummary, fmtNum } from '../logic.js';
import { esc, icon, thumbHTML, openSheet, chipGroup, bindChips, readChips, toast } from '../ui.js';
import { EXERCISE_LIST, GROUPS, EQUIPMENTS, LEVELS, PATTERNS } from '../data/exercises.js';
import { getState, upsert } from '../store.js';
import { openExerciseSheet } from './exercise.js';
import { uid } from '../data/templates.js';
import { logChange } from '../logic.js';

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const allExercises = () => [...EXERCISE_LIST, ...getState().customExercises];
const favs = () => getState().settings?.favorites || [];

function listHTML(items, pick) {
  if (!items.length) return '<p class="muted center pad">Nenhum exercício encontrado com esses filtros.</p>';
  return items.map((ex) => `<button class="lib-item" data-ex="${ex.id}">${thumbHTML(ex)}<span class="grow"><b>${favs().includes(ex.id) ? '<span class="fav-mark" aria-label="Favorito">★</span> ' : ''}${esc(ex.name)}</b><small>${esc(ex.group)} · ${esc(ex.equipment)} · ${esc(ex.level || '')}</small>${(() => { const L = loadSummary(ex.id); return L?.last?.top ? `<small class="lib-load">Última: ${fmtNum(L.last.top)} kg${L.next && L.nextKind === 'up' ? ` · próxima: ${fmtNum(L.next)} kg ↑` : ''}</small>` : ''; })()}</span>${pick ? `<span class="btn small primary">${icon('plus', 16)}</span>` : icon('chevronR', 18, 'muted')}</button>`).join('');
}

function filterBlock(f) {
  return `<div class="search"><span>${icon('search', 18)}</span><input id="lib-q" type="search" placeholder="Buscar exercício ou músculo" value="${esc(f.q)}"></div>
    <div class="filters">${chipGroup('group', [['', 'Todos'], ['★', '★ Favoritos'], ...GROUPS.map((g) => [g, g])], f.group)}</div>
    <details class="details"><summary>Mais filtros</summary>
      <div class="field"><span>Equipamento</span>${chipGroup('equip', [['', 'Todos'], ...EQUIPMENTS.map((g) => [g, g])], f.equip)}</div>
      <div class="field"><span>Padrão de movimento</span>${chipGroup('pattern', [['', 'Todos'], ...PATTERNS.map((g) => [g, g])], f.pattern)}</div>
      <div class="field"><span>Nível</span>${chipGroup('level', [['', 'Todos'], ...LEVELS.map((g) => [g, g])], f.level)}</div>
    </details>`;
}

function applyFilter(f) {
  const q = norm(f.q);
  return allExercises().filter((ex) => (!q || norm(ex.name + ' ' + ex.primary + ' ' + ex.secondary + ' ' + ex.group).includes(q))
    && (!f.group || ex.group === f.group || (f.group === '★' && favs().includes(ex.id))) && (!f.equip || ex.equipment === f.equip) && (!f.pattern || ex.pattern === f.pattern) && (!f.level || ex.level === f.level));
}

function wireFilters(root, f, refresh) {
  bindChips(root, (name, val) => { f[{ group: 'group', equip: 'equip', pattern: 'pattern', level: 'level' }[name]] = val || ''; refresh(); });
  root.querySelector('#lib-q').addEventListener('input', (e) => { f.q = e.target.value; refresh(); });
}

export function renderLibrary(root) {
  const f = { q: '', group: '', equip: '', pattern: '', level: '' };
  root.innerHTML = `<div class="page"><div class="row between"><h1 class="h1">Biblioteca</h1><button class="btn small ghost" data-new>${icon('plus', 16)} Criar exercício</button></div>
    <p class="muted small">${allExercises().length} exercícios com guia visual, execução e alternativas.</p>
    ${filterBlock(f)}<div id="lib-list" class="lib-list"></div></div>`;
  const refresh = () => { root.querySelector('#lib-list').innerHTML = listHTML(applyFilter(f)); };
  wireFilters(root, f, refresh);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ex]'); if (b) openExerciseSheet(b.dataset.ex);
    if (e.target.closest('[data-new]')) openCreateExercise(() => refresh());
  });
  refresh();
}

// Seletor para adicionar exercício a um treino
export function openLibraryPicker({ onPick, title = 'Adicionar exercício' }) {
  const f = { q: '', group: '', equip: '', pattern: '', level: '' };
  const s = openSheet(`${filterBlock(f)}<div id="pick-list" class="lib-list"></div><button class="btn ghost block" data-new>${icon('plus', 16)} Criar exercício próprio</button>`, { full: true, title });
  const refresh = () => { s.el.querySelector('#pick-list').innerHTML = listHTML(applyFilter(f), true); };
  wireFilters(s.el, f, refresh);
  s.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ex]');
    if (b) { onPick(b.dataset.ex); s.close(); }
    if (e.target.closest('[data-new]')) openCreateExercise((id) => { onPick(id); s.close(); });
  });
  refresh();
}

export function openCreateExercise(onCreated) {
  const s = openSheet(`<form id="cx" class="stack">
    <label class="field"><span>Nome do exercício</span><input name="name" required placeholder="Ex.: Abdução no cross"></label>
    <div class="field"><span>Grupo muscular</span>${chipGroup('group', GROUPS.map((g) => [g, g]), 'Glúteos')}</div>
    <div class="field"><span>Equipamento</span>${chipGroup('equip', EQUIPMENTS.map((g) => [g, g]), 'Máquina')}</div>
    <div class="grid3"><label class="field"><span>Séries</span><input name="sets" type="number" inputmode="numeric" value="3"></label><label class="field"><span>Repetições</span><input name="reps" value="10–12"></label><label class="field"><span>Descanso (s)</span><input name="rest" type="number" inputmode="numeric" value="60"></label></div>
    <label class="field"><span>Músculo principal</span><input name="primary" placeholder="Ex.: Glúteo médio"></label>
    <label class="field"><span>Como fazer (uma etapa por linha)</span><textarea name="steps" rows="3"></textarea></label>
    <label class="field"><span>Link de vídeo (opcional)</span><input name="video" type="url" placeholder="https://"></label>
    <p class="small muted">Exercícios criados por você não têm desenho: aparece o aviso "imagem indisponível" e o link do vídeo.</p>
    <p class="form-error" role="alert"></p>
    <button class="btn primary block" type="submit">Criar exercício</button></form>`, { title: 'Novo exercício' });
  bindChips(s.el);
  s.el.querySelector('#cx').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = (fd.get('name') || '').trim();
    if (!name) { s.el.querySelector('.form-error').textContent = 'Digite o nome do exercício.'; return; }
    const group = readChips(s.el, 'group');
    const MAP = { 'Glúteos': ['glutes'], 'Quadríceps': ['quads'], 'Posteriores': ['hams'], 'Adutores': ['adductors'], 'Panturrilhas': ['calves'], 'Costas': ['lats', 'midback'], 'Peito': ['chest'], 'Ombros': ['sideDelt', 'frontDelt'], 'Bíceps': ['biceps'], 'Tríceps': ['triceps'], 'Abdômen': ['abs'] };
    const ex = { id: 'custom_' + uid(), custom: true, name, group, equipment: readChips(s.el, 'equip'), pattern: 'Personalizado', level: '—', mp: MAP[group] || [], ms: [],
      primary: (fd.get('primary') || '').trim() || group, secondary: '', objective: '', steps: String(fd.get('steps') || '').split('\n').map((x) => x.trim()).filter(Boolean), errors: [], tip: '',
      sets: Number(fd.get('sets')) || 3, reps: String(fd.get('reps') || '10–12'), rest: Number(fd.get('rest')) || 60, frames: [], subs: [] };
    upsert('custom', ex);
    const video = (fd.get('video') || '').trim();
    if (video) { const all = { ...(getState().exNotes || {}) }; all[ex.id] = { video, note: '' }; import('../store.js').then(({ setSingle }) => setSingle('exNotes', all)); }
    logChange('Exercício criado', '', name);
    toast('Exercício criado.');
    s.close();
    onCreated && onCreated(ex.id);
  });
}

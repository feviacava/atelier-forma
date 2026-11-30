// Atelier Forma — inicialização e navegação
import { initStore, loadData, getState, getUser, isCloud, onChange, flushQueue, consumeRecovery } from './store.js';
import { icon, logo, esc, closeAllSheets } from './ui.js';
import { renderAuth } from './views/auth.js';
import { renderOnboarding } from './views/onboarding.js';
import { renderHome } from './views/home.js';
import { renderWorkout } from './views/workout.js';
import { renderLibrary } from './views/library.js';
import { renderCardio } from './views/cardio.js';
import { renderEvolution } from './views/evolution.js';
import { openProfile } from './views/profile.js';
import { installErrorHandlers, logError } from './errors.js';
import { toast } from './ui.js';

const TABS = [
  ['inicio', 'Início', 'home', renderHome],
  ['treino', 'Treino', 'dumbbell', renderWorkout],
  ['biblioteca', 'Biblioteca', 'book', renderLibrary],
  ['cardio', 'Cardio', 'heart', renderCardio],
  ['evolucao', 'Evolução', 'chart', renderEvolution],
];

const app = document.getElementById('app');

// Rotas com hash simples (#treino); parâmetros ficam em memória
let pendingParams = {};
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const params = { ...Object.fromEntries(new URLSearchParams(query)), ...pendingParams };
  pendingParams = {};
  return { path: TABS.some((t) => t[0] === path) ? path : 'inicio', params };
}
const go = (r) => {
  const [path, query = ''] = r.split('?');
  pendingParams = Object.fromEntries(new URLSearchParams(query));
  if (location.hash === '#' + path) route(); else location.hash = '#' + path;
};

function shell() {
  app.innerHTML = `<header class="topbar"><div class="brand">${logo(34)}<div><div class="brand-name">ATELIER FORMA</div><div class="brand-sub" id="brand-sub"></div></div></div>
    <button class="avatar-btn" id="profile-btn" aria-label="Perfil e ajustes">${esc((getState().profile?.name || '?').slice(0, 1).toUpperCase())}</button></header>
    <main id="view" tabindex="-1"></main>
    <nav class="tabbar" aria-label="Navegação principal">${TABS.map(([k, l, ic]) => `<a href="#${k}" data-tab="${k}">${icon(ic, 22)}<span>${l}</span></a>`).join('')}</nav>`;
  document.getElementById('profile-btn').addEventListener('click', () => openProfile({ refresh: () => route({ keep: true }) }));
}

function route(opts) {
  if (!getState().profile || !getState().program) return;
  if (!document.getElementById('view')) shell();
  const { path, params } = parseHash();
  if (!opts?.keep) closeAllSheets();
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === path));
  const sub = document.getElementById('brand-sub');
  if (sub) sub.textContent = TABS.find((t) => t[0] === path)[1];
  const btn = document.getElementById('profile-btn');
  if (btn) btn.textContent = (getState().profile?.name || '?').slice(0, 1).toUpperCase();
  const host = document.createElement('div');
  host.className = 'view-host';
  document.getElementById('view').replaceChildren(host);
  window.scrollTo(0, 0);
  TABS.find((t) => t[0] === path)[3](host, { params, go });
}

installErrorHandlers(toast);

async function start() {
  app.innerHTML = `<div class="splash">${logo(64)}<p>Carregando…</p></div>`;
  const { user } = await initStore();
  onChange((why) => {
    if (why === 'auth') { closeAllSheets(); location.hash = ''; boot(); }
    if (why === 'recovery') showRecovery();
    if (why === 'storage-full') toast('O armazenamento do navegador está cheio. Baixe um backup no Perfil e, se possível, entre com login para salvar na nuvem.');
  });
  if (isCloud() && consumeRecovery()) return showRecovery();
  if (isCloud() && !user) return showAuth();
  boot();
}

function showRecovery() {
  consumeRecovery();
  const host = document.createElement('div');
  app.replaceChildren(host);
  renderAuth(host, { onDone: () => { history.replaceState(null, '', location.pathname + '#inicio'); boot(); }, recovery: true });
}

function showAuth() {
  const host = document.createElement('div');
  app.replaceChildren(host);
  renderAuth(host, { onDone: boot });
}

async function boot() {
  if (isCloud() && !getUser()) return showAuth();
  await loadData();
  if (!getState().profile || !getState().program) {
    const host = document.createElement('div');
    app.replaceChildren(host);
    renderOnboarding(host, { onDone: () => { app.innerHTML = ''; shell(); if (location.hash === '#inicio') route(); else location.hash = '#inicio'; } });
    return;
  }
  app.innerHTML = '';
  shell();
  route();
}

window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (!document.hidden) flushQueue(); });

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

start();
